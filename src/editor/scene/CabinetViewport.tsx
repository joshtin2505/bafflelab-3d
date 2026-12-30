import { Component, ComponentRef, ErrorInfo, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import { Layers, Magnet, Ruler } from 'lucide-react';
import * as THREE from 'three';
import { CabinetFace } from '../../domain/project/types';
import { worldToFaceUV } from '../../domain/geometry/coordinates';
import { CameraPreset, useProjectStore } from '../../store/useProjectStore';
import { CabinetPanelsMesh, ContextMenuDispatchFn, MM } from './CabinetPanelsMesh';
import { ComponentsMesh } from './ComponentsMesh';
import { DimensionGuides3D } from './DimensionGuides3D';

type OrbitControlsHandle = ComponentRef<typeof OrbitControls>;
const RIGHT_DRAG_THRESHOLD_PX = 6;

function intersectRayCabinetBox(
  ray: THREE.Ray,
  widthMm: number,
  heightMm: number,
  depthMm: number
): { face: CabinetFace; pointMm: { x: number; y: number; z: number } } | null {
  const hx = (widthMm / 2) * MM;
  const hy = (heightMm / 2) * MM;
  const hz = (depthMm / 2) * MM;

  const axes: {
    o: number;
    d: number;
    half: number;
    negFace: CabinetFace;
    posFace: CabinetFace;
  }[] = [
    { o: ray.origin.x, d: ray.direction.x, half: hx, negFace: 'left', posFace: 'right' },
    { o: ray.origin.y, d: ray.direction.y, half: hy, negFace: 'bottom', posFace: 'top' },
    { o: ray.origin.z, d: ray.direction.z, half: hz, negFace: 'back', posFace: 'front' },
  ];

  let tMin = -Infinity;
  let tMax = Infinity;
  let hitFace: CabinetFace | null = null;

  for (const ax of axes) {
    if (Math.abs(ax.d) < 1e-8) {
      if (ax.o < -ax.half || ax.o > ax.half) return null;
      continue;
    }
    const tNeg = (-ax.half - ax.o) / ax.d;
    const tPos = (ax.half - ax.o) / ax.d;
    const tNear = tNeg < tPos ? tNeg : tPos;
    const tFar = tNeg < tPos ? tPos : tNeg;
    const nearFace = tNeg < tPos ? ax.negFace : ax.posFace;

    if (tNear > tMin) {
      tMin = tNear;
      hitFace = nearFace;
    }
    if (tFar < tMax) {
      tMax = tFar;
    }
    if (tMin > tMax) return null;
  }

  if (!hitFace || tMax < 0 || tMin < 0) return null;

  return {
    face: hitFace,
    pointMm: {
      x: (ray.origin.x + ray.direction.x * tMin) / MM,
      y: (ray.origin.y + ray.direction.y * tMin) / MM,
      z: (ray.origin.z + ray.direction.z * tMin) / MM,
    },
  };
}

/**
 * In xray mode, panel meshes use noopRaycast so left-clicks pass straight through
 * to internal components. This listener catches right-clicks that did NOT hit a
 * component and routes them through the unified context-menu dispatcher.
 */
function XrayRightClickHandler({
  onDispatchContextMenu,
}: {
  onDispatchContextMenu: ContextMenuDispatchFn;
}) {
  const { camera, gl } = useThree();
  const viewMode = useProjectStore((s) => s.viewMode);
  const cabinet = useProjectStore((s) => s.project.cabinet);

  useEffect(() => {
    const dom = gl.domElement;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const handleContextMenu = (ev: MouseEvent) => {
      ev.preventDefault();

      if (viewMode !== 'xray') {
        onDispatchContextMenu(ev.timeStamp, ev.clientX, ev.clientY, null);
        return;
      }

      const rect = dom.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);

      const hit = intersectRayCabinetBox(
        raycaster.ray,
        cabinet.widthMm,
        cabinet.heightMm,
        cabinet.depthMm
      );
      if (!hit) {
        onDispatchContextMenu(ev.timeStamp, ev.clientX, ev.clientY, null);
        return;
      }

      const uv = worldToFaceUV(hit.face, hit.pointMm, cabinet);
      onDispatchContextMenu(ev.timeStamp, ev.clientX, ev.clientY, {
        kind: 'face',
        face: hit.face,
        uMm: Math.round(uv.uMm),
        vMm: Math.round(uv.vMm),
      });
    };

    dom.addEventListener('contextmenu', handleContextMenu);
    return () => {
      dom.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [gl, camera, viewMode, cabinet, onDispatchContextMenu]);

  return null;
}

const PRESET_DIRS: Record<CameraPreset, THREE.Vector3> = {
  iso: new THREE.Vector3(0.68, 0.36, 0.86).normalize(),
  front: new THREE.Vector3(0, 0.06, 1).normalize(),
  back: new THREE.Vector3(0, 0.06, -1).normalize(),
  side: new THREE.Vector3(1, 0.08, 0.02).normalize(),
  top: new THREE.Vector3(0, 1, 0.14).normalize(),
};

const CAMERA_BUTTONS: { preset: CameraPreset; label: string }[] = [
  { preset: 'iso', label: '3/4' },
  { preset: 'front', label: 'Frente' },
  { preset: 'back', label: 'Trasera' },
  { preset: 'side', label: 'Lateral' },
  { preset: 'top', label: 'Superior' },
];

class ViewportErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error en visor 3D WebGL:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#F3F2EE] p-6 text-center">
          <div className="max-w-md rounded-lg border border-[#DCDAD3] bg-white p-5 shadow-sm">
            <h3 className="font-display text-sm font-semibold text-[#181A1B]">
              No se pudo iniciar el visor 3D WebGL
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#5C6166]">
              Tu navegador o dispositivo no tiene aceleración WebGL disponible en este momento.
              Puedes seguir diseñando y exportando desde la vista de{' '}
              <strong className="text-[#181A1B]">Planos 2D</strong>.
            </p>
            {this.state.message && (
              <p className="font-mono-num mt-2 rounded bg-[#F3F2EE] px-2 py-1 text-[11px] text-[#C4511F]">
                {this.state.message}
              </p>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function CameraController({
  controlsRef,
  maxDimUnits,
  cameraRequest,
}: {
  controlsRef: React.RefObject<OrbitControlsHandle | null>;
  maxDimUnits: number;
  cameraRequest: { preset: CameraPreset; seq: number } | null;
}) {
  const { camera } = useThree();
  const targetPosRef = useRef<THREE.Vector3 | null>(null);
  const zeroTarget = useMemoZero();

  useEffect(() => {
    if (!cameraRequest) return;
    const dist = Math.max(5.6, maxDimUnits * 2.62);
    const dir = PRESET_DIRS[cameraRequest.preset];
    targetPosRef.current = dir.clone().multiplyScalar(dist);
  }, [cameraRequest, maxDimUnits]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const cancel = () => {
      targetPosRef.current = null;
    };
    controls.addEventListener('start', cancel);
    return () => {
      controls.removeEventListener('start', cancel);
    };
  }, [controlsRef]);

  useFrame((_, delta) => {
    const desired = targetPosRef.current;
    if (!desired) return;
    const alpha = Math.min(1, delta * 8);
    camera.position.lerp(desired, alpha);
    const controls = controlsRef.current;
    if (controls) {
      controls.target.lerp(zeroTarget, alpha);
      controls.update();
    }
    if (camera.position.distanceTo(desired) < 0.015) {
      camera.position.copy(desired);
      if (controls) {
        controls.target.copy(zeroTarget);
        controls.update();
      }
      targetPosRef.current = null;
    }
  });

  return null;
}

function useMemoZero(): THREE.Vector3 {
  const ref = useRef<THREE.Vector3 | null>(null);
  if (!ref.current) {
    ref.current = new THREE.Vector3(0, 0, 0);
  }
  return ref.current;
}

function SceneContents({
  collidingIds,
  isDragging,
  onDragActiveChange,
  onDispatchContextMenu,
}: {
  collidingIds: string[];
  isDragging: boolean;
  onDragActiveChange: (active: boolean) => void;
  onDispatchContextMenu: ContextMenuDispatchFn;
}) {
  const project = useProjectStore((s) => s.project);
  const viewMode = useProjectStore((s) => s.viewMode);
  const explodedAmount = useProjectStore((s) => s.explodedAmount);
  const showDimensions3D = useProjectStore((s) => s.showDimensions3D);
  const showDamping3D = useProjectStore((s) => s.showDamping3D);
  const cameraRequest = useProjectStore((s) => s.cameraRequest);

  const controlsRef = useRef<OrbitControlsHandle | null>(null);
  const maxDimUnits =
    Math.max(project.cabinet.widthMm, project.cabinet.heightMm, project.cabinet.depthMm) * MM;
  const floorY = -(project.cabinet.heightMm / 2) * MM - 0.05;

  return (
    <>
      <color attach="background" args={['#F3F2EE']} />

      {/* Balanced light studio lighting */}
      <hemisphereLight args={['#FFFFFF', '#E5E0D5', 0.92]} />
      <directionalLight
        position={[6, 9, 7]}
        intensity={1.35}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={1}
        shadow-camera-far={28}
      />
      <directionalLight position={[-6, 4, -5]} intensity={0.45} color="#EEF3F9" />
      <directionalLight position={[0, 4, -8]} intensity={0.32} color="#FFFDF7" />

      {/* Subtle studio ground plane & architectural grid */}
      <mesh
        position={[0, floorY - 0.001, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[40, 40]} />
        <shadowMaterial transparent opacity={0.14} color="#181A1B" />
      </mesh>
      <Grid
        position={[0, floorY, 0]}
        args={[24, 24]}
        cellSize={0.5}
        cellThickness={0.5}
        cellColor="#DCDAD3"
        sectionSize={2.5}
        sectionThickness={0.9}
        sectionColor="#C6C3B9"
        fadeDistance={20}
        fadeStrength={1.2}
        infiniteGrid
      />

      <CabinetPanelsMesh
        project={project}
        viewMode={viewMode}
        explodedAmount={explodedAmount}
        onDispatchContextMenu={onDispatchContextMenu}
      />

      <ComponentsMesh
        project={project}
        collidingIds={collidingIds}
        viewMode={viewMode}
        explodedAmount={explodedAmount}
        showDamping3D={showDamping3D}
        onDragActiveChange={onDragActiveChange}
        onDispatchContextMenu={onDispatchContextMenu}
      />

      <XrayRightClickHandler onDispatchContextMenu={onDispatchContextMenu} />

      <DimensionGuides3D cabinet={project.cabinet} visible={showDimensions3D} />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enabled={!isDragging}
        minDistance={1.6}
        maxDistance={24}
      />

      <CameraController
        controlsRef={controlsRef}
        maxDimUnits={maxDimUnits}
        cameraRequest={cameraRequest}
      />
    </>
  );
}

export function CabinetViewport({ collidingIds }: { collidingIds: string[] }) {
  const viewMode = useProjectStore((s) => s.viewMode);
  const explodedAmount = useProjectStore((s) => s.explodedAmount);
  const setExplodedAmount = useProjectStore((s) => s.setExplodedAmount);
  const showDimensions3D = useProjectStore((s) => s.showDimensions3D);
  const setShowDimensions3D = useProjectStore((s) => s.setShowDimensions3D);
  const showDamping3D = useProjectStore((s) => s.showDamping3D);
  const setShowDamping3D = useProjectStore((s) => s.setShowDamping3D);
  const snapEnabled = useProjectStore((s) => s.snapEnabled);
  const setSnapEnabled = useProjectStore((s) => s.setSnapEnabled);
  const requestCamera = useProjectStore((s) => s.requestCamera);
  const selectComponent = useProjectStore((s) => s.selectComponent);
  const openContextMenu = useProjectStore((s) => s.openContextMenu);
  const closeContextMenu = useProjectStore((s) => s.closeContextMenu);
  const [isDragging, setIsDragging] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);
  const lastEventStampRef = useRef(-1);
  const rightDownRef = useRef<{ x: number; y: number; time: number; dragged: boolean } | null>(null);

  const is3DVisible = viewMode === 'solid' || viewMode === 'xray' || viewMode === 'exploded';

  // Unified, race-free right-click dispatcher that suppresses context menu after right-drag panning
  const dispatchContextMenu = useCallback<ContextMenuDispatchFn>(
    (timeStamp, clientX, clientY, request) => {
      if (lastEventStampRef.current === timeStamp) return;
      lastEventStampRef.current = timeStamp;

      const down = rightDownRef.current;
      rightDownRef.current = null;
      const wasRightDrag =
        down !== null &&
        (down.dragged ||
          Math.hypot(clientX - down.x, clientY - down.y) >= RIGHT_DRAG_THRESHOLD_PX);

      if (wasRightDrag || !request) {
        closeContextMenu();
        return;
      }

      if (request.kind === 'component') {
        selectComponent(request.componentId);
        openContextMenu({
          x: clientX,
          y: clientY,
          kind: 'component',
          componentId: request.componentId,
        });
      } else {
        openContextMenu({
          x: clientX,
          y: clientY,
          kind: 'face',
          face: request.face,
          uMm: request.uMm,
          vMm: request.vMm,
        });
      }
    },
    [selectComponent, openContextMenu, closeContextMenu]
  );

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#F3F2EE] ${isDragging ? 'cursor-grabbing' : ''}`}
      onPointerDownCapture={(e) => {
        if (e.button === 2) {
          rightDownRef.current = {
            x: e.clientX,
            y: e.clientY,
            time: e.timeStamp,
            dragged: false,
          };
        }
      }}
      onPointerMoveCapture={(e) => {
        const down = rightDownRef.current;
        if (!down || down.dragged) return;
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) >= RIGHT_DRAG_THRESHOLD_PX) {
          down.dragged = true;
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {contextLost ? (
        <div className="flex h-full w-full items-center justify-center p-6 text-center">
          <div className="max-w-sm rounded-lg border border-[#DCDAD3] bg-white p-5 shadow-sm">
            <p className="font-display text-sm font-semibold text-[#181A1B]">
              Contexto WebGL perdido
            </p>
            <p className="mt-1.5 text-xs text-[#5C6166]">
              Puedes reintentar inicializar el visor 3D o continuar trabajando en la pestaña Planos 2D.
            </p>
            <button
              type="button"
              onClick={() => setContextLost(false)}
              className="mt-3 rounded border border-[#DCDAD3] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#181A1B] transition-colors hover:bg-[#EAE8E2]"
            >
              Reintentar vista 3D
            </button>
          </div>
        </div>
      ) : (
        <ViewportErrorBoundary>
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: [5.6, 2.95, 7.1], fov: 36, near: 0.05, far: 100 }}
            gl={{ antialias: true, preserveDrawingBuffer: true }}
            onPointerMissed={() => closeContextMenu()}
            onCreated={({ gl }) => {
              cleanupRef.current?.();
              const handleLost = (e: Event) => {
                e.preventDefault();
                setContextLost(true);
              };
              const handleRestored = () => setContextLost(false);
              gl.domElement.addEventListener('webglcontextlost', handleLost, false);
              gl.domElement.addEventListener('webglcontextrestored', handleRestored, false);
              cleanupRef.current = () => {
                gl.domElement.removeEventListener('webglcontextlost', handleLost, false);
                gl.domElement.removeEventListener('webglcontextrestored', handleRestored, false);
              };
            }}
          >
            <SceneContents
              collidingIds={collidingIds}
              isDragging={isDragging}
              onDragActiveChange={setIsDragging}
              onDispatchContextMenu={dispatchContextMenu}
            />
          </Canvas>
        </ViewportErrorBoundary>
      )}

      {/* Top-center floating exploded-view slider pill (sits on row 2 below xl so it never crowds camera/HUD pills) */}
      {is3DVisible && viewMode === 'exploded' && (
        <div
          className="pointer-events-auto absolute top-12 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-[6px] border border-line bg-panel/92 px-2.5 py-1 text-[11px] text-ink shadow-xs backdrop-blur xl:top-2.5"
          aria-label="Separación de vista explosionada"
        >
          <span className="hidden font-medium text-ink-muted sm:inline">Separación</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={explodedAmount}
            onChange={(e) => setExplodedAmount(Number(e.target.value))}
            aria-label="Porcentaje de separación en vista explosionada"
            className="w-20 cursor-pointer accent-accent sm:w-28"
          />
          <span className="font-mono-num w-8 text-right font-semibold text-ink">
            {Math.round(explodedAmount * 100)}%
          </span>
        </div>
      )}

      {/* Top-right floating 3D HUD pill (Cotas, Absorbente, Snap) */}
      {is3DVisible && (
        <div
          className="pointer-events-auto absolute top-2.5 right-2.5 z-10 flex items-center gap-1 rounded-[6px] border border-line bg-panel/90 px-1.5 py-1 shadow-xs backdrop-blur"
          role="group"
          aria-label="Controles visuales 3D"
        >
          <button
            type="button"
            onClick={() => setShowDimensions3D(!showDimensions3D)}
            aria-pressed={showDimensions3D}
            aria-label="Mostrar u ocultar cotas 3D"
            title="Cotas 3D (W/H/D)"
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
              showDimensions3D
                ? 'border-accent/35 bg-accent/10 text-accent'
                : 'border-transparent text-ink-muted hover:bg-subtle hover:text-ink'
            }`}
          >
            <Ruler className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Cotas</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDamping3D(!showDamping3D)}
            aria-pressed={showDamping3D}
            aria-label="Mostrar u ocultar absorbente interno"
            title="Absorbente interno (Rayos X / Explosionada)"
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
              showDamping3D
                ? 'border-accent/35 bg-accent/10 text-accent'
                : 'border-transparent text-ink-muted hover:bg-subtle hover:text-ink'
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Absorbente</span>
          </button>

          <button
            type="button"
            onClick={() => setSnapEnabled(!snapEnabled)}
            aria-pressed={snapEnabled}
            aria-label="Activar o desactivar ajuste de 5 mm al arrastrar"
            title="Ajuste magnético (Snap 5 mm)"
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
              snapEnabled
                ? 'border-accent/35 bg-accent/10 text-accent'
                : 'border-transparent text-ink-muted hover:bg-subtle hover:text-ink'
            }`}
          >
            <Magnet className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Snap</span>
          </button>
        </div>
      )}

      {/* Quick camera view buttons top-left (always clear when AcousticDock expands) */}
      {is3DVisible && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex items-center">
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-[6px] border border-line bg-panel/90 p-0.5 shadow-xs backdrop-blur">
            {CAMERA_BUTTONS.map((btn) => (
              <button
                key={btn.preset}
                type="button"
                onClick={() => requestCamera(btn.preset)}
                className="rounded px-2 py-0.5 text-[11px] font-medium text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Subtle drag hint bottom-right (hidden on narrow screens to clear camera buttons) */}
      {is3DVisible && (
        <div className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 hidden rounded-[6px] border border-line/80 bg-panel/85 px-2 py-0.5 text-[11px] text-ink-muted backdrop-blur md:block">
          {isDragging
            ? 'Arrastrando (Esc cancela)'
            : 'Arrastra piezas · Clic derecho para menú · Supr para borrar'}
        </div>
      )}
    </div>
  );
}
