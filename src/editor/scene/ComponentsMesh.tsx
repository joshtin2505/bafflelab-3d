import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BraceComponent,
  CabinetFace,
  CabinetSpec,
  DriverComponent,
  DriverSpec,
  DspBoardComponent,
  PortComponent,
  SpeakerProject,
  TerminalComponent,
} from '../../domain/project/types';
import {
  FACE_BASIS,
  faceUVToWorld,
  getFaceDimensions,
  worldToFaceUV,
} from '../../domain/geometry/coordinates';
import { buildBraceGeometries, getInternalDimensions } from '../../domain/geometry/panels';
import { useProjectStore, ViewMode } from '../../store/useProjectStore';
import { ContextMenuDispatchFn, getExplodeOffsetMm, MM } from './CabinetPanelsMesh';

const COLOR_SELECT = '#1D5B9B';
const COLOR_COLLIDE = '#C4511F';
const DRAG_THRESHOLD_PX = 4;
const noopRaycast = () => {};

interface DragState {
  componentId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  moved: boolean;
  face: CabinetFace;
  plane: THREE.Plane;
  explodeWorld: THREE.Vector3;
  grabOffsetU: number;
  grabOffsetV: number;
  cabinetSnapshot: Pick<CabinetSpec, 'widthMm' | 'heightMm' | 'depthMm'>;
  halfW: number;
  halfH: number;
  marginMm: number;
}

function DriverGeometry({
  comp,
  driver,
  thicknessMm,
  isSelected,
  isColliding,
}: {
  comp: DriverComponent;
  driver: DriverSpec;
  thicknessMm: number;
  isSelected: boolean;
  isColliding: boolean;
}) {
  const outerR = Math.max(driver.outerDiaMm / 2, 12) * MM;
  const cutoutR = Math.max(driver.cutoutDiaMm / 2, 8) * MM;
  const magnetR = Math.max(driver.magnetDiaMm / 2, 6) * MM;
  const t = thicknessMm * MM;
  const mountDepth = Math.max(driver.mountingDepthMm, 12) * MM;
  const isTweeter = comp.kind === 'tweeter';

  const flangeT = comp.flushMount ? Math.max(driver.recessDepthMm, 3) * MM : 4.5 * MM;
  const frontZ = comp.flushMount ? 0.004 : flangeT;

  const surroundOuterR = Math.min(outerR * 0.84, Math.max(cutoutR * 0.96, outerR * 0.62));
  const coneTopR = isTweeter ? outerR * 0.38 : surroundOuterR * 0.82;
  const surroundTubeR = Math.max(0.015, (surroundOuterR - coneTopR) * 0.55);
  const surroundMidR = coneTopR + surroundTubeR * 0.6;
  const coneDepth = isTweeter ? Math.min(0.08, outerR * 0.25) : Math.min(mountDepth * 0.48, coneTopR * 0.45);
  const dustCapR = isTweeter ? coneTopR * 0.82 : coneTopR * 0.3;

  const screwCount = isTweeter ? 4 : 6;
  const screwRadiusPos = (outerR + surroundOuterR) * 0.52;
  const screws = useMemo(() => {
    const arr: [number, number][] = [];
    const startAngle = isTweeter ? Math.PI / 4 : Math.PI / 6;
    for (let i = 0; i < screwCount; i++) {
      const a = startAngle + (i / screwCount) * Math.PI * 2;
      arr.push([Math.cos(a) * screwRadiusPos, Math.sin(a) * screwRadiusPos]);
    }
    return arr;
  }, [screwCount, isTweeter, screwRadiusPos]);

  const flangeGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, Math.max(surroundOuterR * 0.92, outerR * 0.2), 0, Math.PI * 2, true);
    s.holes.push(hole);
    return new THREE.ExtrudeGeometry(s, {
      depth: flangeT,
      bevelEnabled: false,
      curveSegments: 48,
    });
  }, [outerR, surroundOuterR, flangeT]);

  useEffect(() => {
    return () => {
      flangeGeo.dispose();
    };
  }, [flangeGeo]);

  const motorLen = Math.max(mountDepth - t - (isTweeter ? 0.08 : 0.22), 0.12);
  const motorCenterZ = -mountDepth + motorLen / 2;
  const basketDepth = Math.max(mountDepth - motorLen, t + 0.05);
  const basketStartZ = -t * 0.35;
  const basketEndZ = -mountDepth + motorLen;
  const strutMidZ = (basketStartZ + basketEndZ) / 2;
  const strutLen = Math.hypot(cutoutR * 0.85 - magnetR * 0.72, basketStartZ - basketEndZ);
  const strutTilt = Math.atan2(cutoutR * 0.85 - magnetR * 0.72, Math.abs(basketStartZ - basketEndZ));

  const emissive = isColliding ? COLOR_COLLIDE : isSelected ? COLOR_SELECT : '#000000';
  const emissiveIntensity = isColliding ? 0.28 : isSelected ? 0.16 : 0;

  return (
    <group>
      {/* Outer mounting flange */}
      <mesh
        geometry={flangeGeo}
        position={[0, 0, frontZ - flangeT]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#2B2F34"
          roughness={0.42}
          metalness={0.55}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
        />
      </mesh>

      {/* Backing disc behind cone/dome so front never looks hollow */}
      <mesh position={[0, 0, frontZ - flangeT - 0.004]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[surroundOuterR, cutoutR * 0.94, 0.015, 36]} />
        <meshStandardMaterial color="#181A1D" roughness={0.85} />
      </mesh>

      {/* Mounting screws */}
      {screws.map(([sx, sy], idx) => (
        <mesh
          key={idx}
          position={[sx, sy, frontZ + 0.008]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[Math.max(0.018, outerR * 0.04), Math.max(0.018, outerR * 0.04), 0.012, 12]} />
          <meshStandardMaterial color="#A8B0B8" roughness={0.3} metalness={0.85} />
        </mesh>
      ))}

      {isTweeter ? (
        <>
          {/* Waveguide throat */}
          <mesh position={[0, 0, frontZ - coneDepth * 0.45]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[surroundOuterR * 0.94, coneTopR * 0.92, coneDepth, 36, 1, true]} />
            <meshStandardMaterial
              color="#34383E"
              roughness={0.45}
              metalness={0.25}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Silk dome */}
          <mesh position={[0, 0, frontZ - coneDepth * 0.72]} scale={[1, 1, 0.52]}>
            <sphereGeometry args={[dustCapR, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#1F2327" roughness={0.35} metalness={0.2} />
          </mesh>
        </>
      ) : (
        <>
          {/* Rubber half-roll surround */}
          <mesh position={[0, 0, frontZ + 0.002]}>
            <torusGeometry args={[surroundMidR, surroundTubeR, 16, 48]} />
            <meshStandardMaterial color="#15171A" roughness={0.62} metalness={0.05} />
          </mesh>
          {/* Recessed woofer cone */}
          <mesh position={[0, 0, frontZ - coneDepth / 2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[coneTopR, dustCapR * 1.05, coneDepth, 40, 1, true]} />
            <meshStandardMaterial
              color="#23272B"
              roughness={0.78}
              metalness={0.08}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Dust cap */}
          <mesh position={[0, 0, frontZ - coneDepth + 0.008]} scale={[1, 1, 0.55]}>
            <sphereGeometry args={[dustCapR, 28, 16]} />
            <meshStandardMaterial color="#1B1E22" roughness={0.55} metalness={0.12} />
          </mesh>
          {/* Cast basket frame struts */}
          {[0, 1, 2, 3].map((i) => {
            const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
            const rMid = (cutoutR * 0.85 + magnetR * 0.72) / 2;
            return (
              <group key={i} rotation={[0, 0, angle]}>
                <mesh
                  position={[rMid, 0, strutMidZ]}
                  rotation={[0, -strutTilt, 0]}
                  castShadow
                >
                  <boxGeometry args={[0.032, 0.075, strutLen]} />
                  <meshStandardMaterial
                    color="#454B52"
                    roughness={0.45}
                    metalness={0.6}
                    emissive={emissive}
                    emissiveIntensity={emissiveIntensity * 0.7}
                  />
                </mesh>
              </group>
            );
          })}
          {/* Upper basket collar inside baffle */}
          <mesh
            position={[0, 0, -Math.min(basketDepth * 0.35, t * 0.75)]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[cutoutR * 0.96, cutoutR * 0.86, Math.max(0.06, t * 0.5), 32, 1, true]} />
            <meshStandardMaterial
              color="#3C4148"
              roughness={0.5}
              metalness={0.55}
              side={THREE.DoubleSide}
            />
          </mesh>
        </>
      )}

      {/* Rear motor / magnet assembly */}
      <group position={[0, 0, motorCenterZ]}>
        {/* Top steel plate */}
        <mesh position={[0, 0, motorLen * 0.4]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[magnetR * 0.92, magnetR * 0.92, Math.max(0.04, motorLen * 0.2), 32]} />
          <meshStandardMaterial color="#838B93" roughness={0.32} metalness={0.82} />
        </mesh>
        {/* Ferrite magnet */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[magnetR, magnetR, Math.max(0.06, motorLen * 0.62), 32]} />
          <meshStandardMaterial
            color="#26292E"
            roughness={0.68}
            metalness={0.25}
            emissive={emissive}
            emissiveIntensity={emissiveIntensity}
          />
        </mesh>
        {/* Back pole plate */}
        <mesh position={[0, 0, -motorLen * 0.4]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[magnetR * 0.9, magnetR * 0.9, Math.max(0.04, motorLen * 0.18), 32]} />
          <meshStandardMaterial color="#7C848C" roughness={0.35} metalness={0.82} />
        </mesh>
      </group>

      {/* Selection / collision ring */}
      {(isSelected || isColliding) && (
        <mesh position={[0, 0, frontZ + 0.012]} raycast={noopRaycast}>
          <ringGeometry args={[outerR + 0.018, outerR + 0.052, 48]} />
          <meshBasicMaterial
            color={isColliding ? COLOR_COLLIDE : COLOR_SELECT}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      {isSelected && isColliding && (
        <mesh position={[0, 0, frontZ + 0.014]} raycast={noopRaycast}>
          <ringGeometry args={[outerR + 0.06, outerR + 0.085, 48]} />
          <meshBasicMaterial color={COLOR_SELECT} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

function PortGeometry({
  comp,
  isSelected,
  isColliding,
}: {
  comp: PortComponent;
  isSelected: boolean;
  isColliding: boolean;
}) {
  const innerR = Math.max(comp.innerDiaMm / 2, 6) * MM;
  const wallT = Math.max(comp.wallThicknessMm, 1.5) * MM;
  const outerR = innerR + wallT;
  const flangeR = outerR + 6 * MM;
  const length = Math.max(comp.lengthMm, 10) * MM;
  const flangeT = 3.5 * MM;

  // Watertight flared bass-reflex tube revolved around Y, rotated +PI/2 X so +Y -> +Z (outward)
  const latheGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(flangeR, 0.002),
      new THREE.Vector2(flangeR, flangeT + 0.008),
      new THREE.Vector2(innerR + wallT * 1.4, flangeT + 0.016),
      new THREE.Vector2(innerR + wallT * 0.4, flangeT + 0.006),
      new THREE.Vector2(innerR, -0.02),
      new THREE.Vector2(innerR, -length),
      new THREE.Vector2(outerR, -length),
      new THREE.Vector2(outerR, 0.002),
      new THREE.Vector2(flangeR, 0.002),
    ];
    return new THREE.LatheGeometry(pts, 40);
  }, [flangeR, flangeT, innerR, wallT, outerR, length]);

  useEffect(() => {
    return () => {
      latheGeo.dispose();
    };
  }, [latheGeo]);

  const emissive = isColliding ? COLOR_COLLIDE : isSelected ? COLOR_SELECT : '#000000';
  const emissiveIntensity = isColliding ? 0.3 : isSelected ? 0.16 : 0;

  return (
    <group>
      <mesh geometry={latheGeo} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          color="#2F3338"
          roughness={0.5}
          metalness={0.18}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
        />
      </mesh>
      {/* Inner dark bore disc for depth illusion when viewed from front in solid mode */}
      <mesh position={[0, 0, -length + 0.005]} raycast={noopRaycast}>
        <circleGeometry args={[innerR * 0.98, 28]} />
        <meshBasicMaterial color="#121416" side={THREE.DoubleSide} opacity={0.4} transparent />
      </mesh>
      {(isSelected || isColliding) && (
        <mesh position={[0, 0, flangeT + 0.022]} raycast={noopRaycast}>
          <ringGeometry args={[flangeR + 0.016, flangeR + 0.048, 40]} />
          <meshBasicMaterial
            color={isColliding ? COLOR_COLLIDE : COLOR_SELECT}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

function DspBoardGeometry({
  comp,
  thicknessMm,
  isSelected,
  isColliding,
}: {
  comp: DspBoardComponent;
  thicknessMm: number;
  isSelected: boolean;
  isColliding: boolean;
}) {
  const t = thicknessMm * MM;
  const w = Math.max(comp.widthMm, 20) * MM;
  const h = Math.max(comp.heightMm, 20) * MM;
  const d = Math.max(comp.depthMm, 8) * MM;

  const standoffH = Math.min(4 * MM, d * 0.25);
  const pcbT = Math.min(2.4 * MM, d * 0.18);
  const pcbZ = -t - standoffH - pcbT / 2;
  const compSpace = Math.max(d - standoffH - pcbT, 0.04);
  const hsH = Math.min(compSpace * 0.9, 14 * MM);
  const hsZ = pcbZ - pcbT / 2 - hsH / 2;

  const edgeGeo = useMemo(() => {
    const box = new THREE.BoxGeometry(w, h, d);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [w, h, d]);

  useEffect(() => {
    return () => {
      edgeGeo.dispose();
    };
  }, [edgeGeo]);

  const emissive = isColliding ? COLOR_COLLIDE : isSelected ? COLOR_SELECT : '#000000';
  const emissiveIntensity = isColliding ? 0.35 : isSelected ? 0.2 : 0;

  return (
    <group>
      {/* Brass standoffs */}
      {[
        [-w * 0.42, -h * 0.4],
        [w * 0.42, -h * 0.4],
        [-w * 0.42, h * 0.4],
        [w * 0.42, h * 0.4],
      ].map(([sx, sy], i) => (
        <mesh
          key={i}
          position={[sx, sy, -t - standoffH / 2]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.025, 0.025, standoffH, 6]} />
          <meshStandardMaterial color="#C8A24B" roughness={0.3} metalness={0.85} />
        </mesh>
      ))}

      {/* PCB slab */}
      <mesh position={[0, 0, pcbZ]} castShadow receiveShadow>
        <boxGeometry args={[w, h, pcbT]} />
        <meshStandardMaterial
          color="#1E5A44"
          roughness={0.52}
          metalness={0.12}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
        />
      </mesh>

      {/* Aluminum heatsink */}
      <mesh position={[-w * 0.14, h * 0.06, hsZ]} castShadow>
        <boxGeometry args={[w * 0.44, h * 0.46, hsH]} />
        <meshStandardMaterial color="#2D3238" roughness={0.35} metalness={0.78} />
      </mesh>

      {/* DSP IC chip */}
      <mesh position={[w * 0.26, h * 0.12, pcbZ - pcbT / 2 - hsH * 0.28]}>
        <boxGeometry args={[w * 0.2, h * 0.26, hsH * 0.52]} />
        <meshStandardMaterial color="#181A1C" roughness={0.45} metalness={0.3} />
      </mesh>

      {/* Electrolytic capacitors */}
      {[0, 1].map((idx) => (
        <mesh
          key={idx}
          position={[w * 0.22 + idx * w * 0.12, -h * 0.24, pcbZ - pcbT / 2 - hsH * 0.42]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.04, 0.04, hsH * 0.8, 16]} />
          <meshStandardMaterial color="#3A4C66" roughness={0.4} metalness={0.5} />
        </mesh>
      ))}

      {/* Bounding highlight wireframe */}
      {(isSelected || isColliding) && (
        <lineSegments
          geometry={edgeGeo}
          position={[0, 0, -t - d / 2]}
          raycast={noopRaycast}
        >
          <lineBasicMaterial color={isColliding ? COLOR_COLLIDE : COLOR_SELECT} />
        </lineSegments>
      )}
    </group>
  );
}

function TerminalGeometry({
  comp,
  isSelected,
  isColliding,
}: {
  comp: TerminalComponent;
  isSelected: boolean;
  isColliding: boolean;
}) {
  const outerR = Math.max(comp.outerDiaMm / 2, 16) * MM;
  const cutoutR = Math.max(comp.cutoutDiaMm / 2, 12) * MM;
  const depth = Math.max(comp.depthMm, 12) * MM;
  const flangeT = 4 * MM;
  const postSpread = cutoutR * 0.46;

  const emissive = isColliding ? COLOR_COLLIDE : isSelected ? COLOR_SELECT : '#000000';
  const emissiveIntensity = isColliding ? 0.3 : isSelected ? 0.18 : 0;

  return (
    <group>
      {/* Outer flange */}
      <mesh position={[0, 0, flangeT / 2 + 0.002]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[outerR, outerR, flangeT, 36]} />
        <meshStandardMaterial
          color="#24272B"
          roughness={0.5}
          metalness={0.18}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
        />
      </mesh>
      {/* Cup recessed body extending inward */}
      <mesh position={[0, 0, -depth / 2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[cutoutR, cutoutR * 0.9, depth, 32]} />
        <meshStandardMaterial
          color="#2C3035"
          roughness={0.58}
          metalness={0.15}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
        />
      </mesh>
      {/* Binding posts: positive red & negative black */}
      {[
        { x: -postSpread, color: '#C43A31' },
        { x: postSpread, color: '#1B1D20' },
      ].map(({ x, color }, idx) => (
        <group key={idx} position={[x, 0, flangeT + 0.002]}>
          {/* Gold collar */}
          <mesh position={[0, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.062, 0.04, 16]} />
            <meshStandardMaterial color="#C9A24B" roughness={0.28} metalness={0.88} />
          </mesh>
          {/* Insulated nut */}
          <mesh position={[0, 0, 0.075]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.048, 0.048, 0.072, 16]} />
            <meshStandardMaterial color={color} roughness={0.42} metalness={0.12} />
          </mesh>
          {/* Gold tip */}
          <mesh position={[0, 0, 0.118]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.02, 12]} />
            <meshStandardMaterial color="#C9A24B" roughness={0.25} metalness={0.9} />
          </mesh>
        </group>
      ))}
      {(isSelected || isColliding) && (
        <mesh position={[0, 0, flangeT + 0.014]} raycast={noopRaycast}>
          <ringGeometry args={[outerR + 0.018, outerR + 0.05, 40]} />
          <meshBasicMaterial
            color={isColliding ? COLOR_COLLIDE : COLOR_SELECT}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

function BraceMesh({
  brace,
  cabinet,
  isSelected,
  isColliding,
  onSelect,
  onContextMenu,
  onCloseMenu,
}: {
  brace: BraceComponent;
  cabinet: CabinetSpec;
  isSelected: boolean;
  isColliding: boolean;
  onSelect: (id: string) => void;
  onContextMenu: (e: ThreeEvent<MouseEvent>, id: string) => void;
  onCloseMenu: () => void;
}) {
  const geo = useMemo(
    () => buildBraceGeometries(cabinet, [brace])[0],
    [cabinet, brace]
  );

  const { extrudeGeo, edgesGeo } = useMemo(() => {
    const w = Math.max(geo.widthMm, 10) * MM;
    const h = Math.max(geo.heightMm, 10) * MM;
    const depth = Math.max(geo.thicknessMm, 2) * MM;
    const hw = w / 2;
    const hh = h / 2;

    const shape = new THREE.Shape();
    shape.moveTo(-hw, -hh);
    shape.lineTo(hw, -hh);
    shape.lineTo(hw, hh);
    shape.lineTo(-hw, hh);
    shape.closePath();

    if (geo.hasValidWindow) {
      const ww = geo.windowWidthMm / 2 * MM;
      const wh = geo.windowHeightMm / 2 * MM;
      const hole = new THREE.Path();
      hole.moveTo(-ww, -wh);
      hole.lineTo(-ww, wh);
      hole.lineTo(ww, wh);
      hole.lineTo(ww, -wh);
      hole.closePath();
      shape.holes.push(hole);
    }

    const extruded = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
    });
    const edges = new THREE.EdgesGeometry(extruded, 25);
    return { extrudeGeo: extruded, edgesGeo: edges };
  }, [geo]);

  useEffect(() => {
    return () => {
      extrudeGeo.dispose();
      edgesGeo.dispose();
    };
  }, [extrudeGeo, edgesGeo]);

  const depthUnits = Math.max(geo.thicknessMm, 2) * MM;
  const rotation: [number, number, number] =
    brace.orientation === 'horizontal' ? [-Math.PI / 2, 0, 0] : [0, Math.PI / 2, 0];

  const color = isColliding ? '#E69F83' : isSelected ? '#9ABCE0' : '#BFA882';
  const edgeColor = isColliding ? COLOR_COLLIDE : isSelected ? COLOR_SELECT : '#6F5F47';

  return (
    <group
      name={`brace-${brace.id}`}
      position={[geo.center3D.x * MM, geo.center3D.y * MM, geo.center3D.z * MM]}
      rotation={rotation}
      onPointerDown={(e) => {
        if (e.button === 0) onCloseMenu();
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(brace.id);
      }}
      onContextMenu={(e) => onContextMenu(e, brace.id)}
    >
      <mesh geometry={extrudeGeo} position={[0, 0, -depthUnits / 2]} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.86} metalness={0.02} />
      </mesh>
      <lineSegments geometry={edgesGeo} position={[0, 0, -depthUnits / 2]} raycast={noopRaycast}>
        <lineBasicMaterial color={edgeColor} />
      </lineSegments>
    </group>
  );
}

function CenterGuideLine({
  face,
  cabinet,
  explodeOffsetMm,
  snappedToCenter,
}: {
  face: CabinetFace;
  cabinet: CabinetSpec;
  explodeOffsetMm: number;
  snappedToCenter: boolean;
}) {
  const { widthMm, heightMm } = getFaceDimensions(face, cabinet);
  const basis = FACE_BASIS[face];
  const centerWorld = faceUVToWorld(face, 0, 0, 0, cabinet);

  const lineGeo = useMemo(() => {
    const hh = (heightMm / 2) * MM + 0.08;
    const hw = (widthMm / 2) * MM + 0.04;
    const pts = snappedToCenter
      ? [0, -hh, 0, 0, hh, 0, -hw, 0, 0, hw, 0, 0]
      : [0, -hh, 0, 0, hh, 0];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [heightMm, widthMm, snappedToCenter]);

  useEffect(() => {
    return () => {
      lineGeo.dispose();
    };
  }, [lineGeo]);

  return (
    <group
      position={[
        (centerWorld.x + basis.normal.x * (explodeOffsetMm + 2)) * MM,
        (centerWorld.y + basis.normal.y * (explodeOffsetMm + 2)) * MM,
        (centerWorld.z + basis.normal.z * (explodeOffsetMm + 2)) * MM,
      ]}
      rotation={[basis.rotationEuler.x, basis.rotationEuler.y, basis.rotationEuler.z]}
    >
      <lineSegments geometry={lineGeo} raycast={noopRaycast}>
        <lineBasicMaterial
          color={COLOR_SELECT}
          transparent
          opacity={snappedToCenter ? 0.95 : 0.65}
        />
      </lineSegments>
    </group>
  );
}

interface ComponentsMeshProps {
  project: SpeakerProject;
  collidingIds: string[];
  viewMode: ViewMode;
  explodedAmount: number;
  showDamping3D: boolean;
  onDragActiveChange: (active: boolean) => void;
  onDispatchContextMenu?: ContextMenuDispatchFn;
}

export function ComponentsMesh({
  project,
  collidingIds,
  viewMode,
  explodedAmount,
  showDamping3D,
  onDragActiveChange,
  onDispatchContextMenu,
}: ComponentsMeshProps) {
  const { camera, gl } = useThree();
  const selectedComponentId = useProjectStore((s) => s.selectedComponentId);
  const selectComponent = useProjectStore((s) => s.selectComponent);
  const closeContextMenu = useProjectStore((s) => s.closeContextMenu);
  const provisionalDrag = useProjectStore((s) => s.provisionalDrag);
  const updateProvisionalDrag = useProjectStore((s) => s.updateProvisionalDrag);
  const commitProvisionalDrag = useProjectStore((s) => s.commitProvisionalDrag);
  const cancelProvisionalDrag = useProjectStore((s) => s.cancelProvisionalDrag);

  const [pointerSessionId, setPointerSessionId] = useState(0);
  const [dragInfo, setDragInfo] = useState<{ componentId: string; face: CabinetFace } | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const pendingPosRef = useRef<{ componentId: string; uMm: number; vMm: number } | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const ndcRef = useRef(new THREE.Vector2());
  const hitRef = useRef(new THREE.Vector3());

  const driverMap = useMemo(
    () => new Map<string, DriverSpec>(project.drivers.map((d) => [d.id, d])),
    [project.drivers]
  );
  const collidingSet = useMemo(() => new Set(collidingIds), [collidingIds]);
  const explodeOffsetMm = getExplodeOffsetMm(viewMode, explodedAmount);

  const cancelPendingRaf = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const endDrag = useCallback(
    (commit: boolean) => {
      const state = dragRef.current;
      if (!state) return;
      cancelPendingRaf();
      const pending = pendingPosRef.current;
      pendingPosRef.current = null;
      dragRef.current = null;
      setDragInfo(null);
      setPointerSessionId(0);

      if (state.moved) {
        if (commit) {
          if (pending) {
            updateProvisionalDrag(pending.componentId, pending.uMm, pending.vMm);
          }
          commitProvisionalDrag();
        } else {
          cancelProvisionalDrag();
        }
      } else if (!commit) {
        cancelProvisionalDrag();
      }
      onDragActiveChange(false);
    },
    [
      cancelPendingRaf,
      updateProvisionalDrag,
      commitProvisionalDrag,
      cancelProvisionalDrag,
      onDragActiveChange,
    ]
  );

  useEffect(() => {
    if (pointerSessionId === 0) return;

    const handlePointerMove = (ev: PointerEvent) => {
      const state = dragRef.current;
      if (!state || ev.pointerId !== state.pointerId) return;

      if (!state.moved) {
        const dist = Math.hypot(
          ev.clientX - state.startClientX,
          ev.clientY - state.startClientY
        );
        if (dist < DRAG_THRESHOLD_PX) return;
        state.moved = true;
        setDragInfo({ componentId: state.componentId, face: state.face });
      }

      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      ndcRef.current.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      ndcRef.current.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      raycasterRef.current.setFromCamera(ndcRef.current, camera);
      const hit = raycasterRef.current.ray.intersectPlane(state.plane, hitRef.current);
      if (!hit) return;

      const pointMm = {
        x: (hit.x - state.explodeWorld.x) / MM,
        y: (hit.y - state.explodeWorld.y) / MM,
        z: (hit.z - state.explodeWorld.z) / MM,
      };
      const uv = worldToFaceUV(state.face, pointMm, state.cabinetSnapshot);
      const maxU = Math.max(0, state.halfW - state.marginMm);
      const maxV = Math.max(0, state.halfH - state.marginMm);
      const clampedU = Math.max(-maxU, Math.min(maxU, uv.uMm - state.grabOffsetU));
      const clampedV = Math.max(-maxV, Math.min(maxV, uv.vMm - state.grabOffsetV));

      pendingPosRef.current = {
        componentId: state.componentId,
        uMm: clampedU,
        vMm: clampedV,
      };

      if (rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(() => {
          rafIdRef.current = null;
          const next = pendingPosRef.current;
          if (!next || !dragRef.current) return;
          pendingPosRef.current = null;
          updateProvisionalDrag(next.componentId, next.uMm, next.vMm);
        });
      }
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const state = dragRef.current;
      if (!state || ev.pointerId !== state.pointerId) return;
      endDrag(true);
    };

    const handlePointerCancel = (ev: PointerEvent) => {
      const state = dragRef.current;
      if (!state || ev.pointerId !== state.pointerId) return;
      endDrag(false);
    };

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        endDrag(false);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [pointerSessionId, gl, camera, updateProvisionalDrag, endDrag]);

  useEffect(() => {
    return () => {
      cancelPendingRaf();
      pendingPosRef.current = null;
      if (dragRef.current) {
        const hadMoved = dragRef.current.moved;
        dragRef.current = null;
        if (hadMoved) {
          cancelProvisionalDrag();
        }
        onDragActiveChange(false);
      }
    };
  }, [cancelPendingRaf, cancelProvisionalDrag, onDragActiveChange]);

  const handleDraggablePointerDown = useCallback(
    (
      e: ThreeEvent<PointerEvent>,
      comp: DriverComponent | PortComponent | DspBoardComponent | TerminalComponent
    ) => {
      if (e.button !== 0) return;
      e.stopPropagation();

      closeContextMenu();
      selectComponent(comp.id);

      const basis = FACE_BASIS[comp.face];
      const faceDims = getFaceDimensions(comp.face, project.cabinet);
      const normalVec = new THREE.Vector3(basis.normal.x, basis.normal.y, basis.normal.z);
      const explodeWorld = normalVec.clone().multiplyScalar(explodeOffsetMm * MM);
      const faceCenterMm = faceUVToWorld(comp.face, 0, 0, 0, project.cabinet);
      const planeOrigin = new THREE.Vector3(
        faceCenterMm.x * MM,
        faceCenterMm.y * MM,
        faceCenterMm.z * MM
      ).add(explodeWorld);

      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normalVec, planeOrigin);
      const rect = gl.domElement.getBoundingClientRect();
      let grabOffsetU = 0;
      let grabOffsetV = 0;

      if (rect.width > 0 && rect.height > 0) {
        ndcRef.current.x = ((e.nativeEvent.clientX - rect.left) / rect.width) * 2 - 1;
        ndcRef.current.y = -((e.nativeEvent.clientY - rect.top) / rect.height) * 2 + 1;
        raycasterRef.current.setFromCamera(ndcRef.current, camera);
        const hit = raycasterRef.current.ray.intersectPlane(plane, hitRef.current);
        if (hit) {
          const hitMm = {
            x: (hit.x - explodeWorld.x) / MM,
            y: (hit.y - explodeWorld.y) / MM,
            z: (hit.z - explodeWorld.z) / MM,
          };
          const hitUV = worldToFaceUV(comp.face, hitMm, project.cabinet);
          grabOffsetU = hitUV.uMm - comp.uMm;
          grabOffsetV = hitUV.vMm - comp.vMm;
        }
      }

      dragRef.current = {
        componentId: comp.id,
        pointerId: e.nativeEvent.pointerId,
        startClientX: e.nativeEvent.clientX,
        startClientY: e.nativeEvent.clientY,
        moved: false,
        face: comp.face,
        plane,
        explodeWorld,
        grabOffsetU,
        grabOffsetV,
        cabinetSnapshot: {
          widthMm: project.cabinet.widthMm,
          heightMm: project.cabinet.heightMm,
          depthMm: project.cabinet.depthMm,
        },
        halfW: faceDims.widthMm / 2,
        halfH: faceDims.heightMm / 2,
        marginMm: Math.min(10, Math.min(faceDims.widthMm, faceDims.heightMm) * 0.25),
      };

      onDragActiveChange(true);
      setPointerSessionId((prev) => prev + 1);
    },
    [
      closeContextMenu,
      selectComponent,
      explodeOffsetMm,
      project.cabinet,
      gl,
      camera,
      onDragActiveChange,
    ]
  );

  const handleComponentContextMenu = useCallback(
    (e: ThreeEvent<MouseEvent>, componentId: string) => {
      e.stopPropagation();
      e.nativeEvent.preventDefault();
      onDispatchContextMenu?.(
        e.nativeEvent.timeStamp,
        e.nativeEvent.clientX,
        e.nativeEvent.clientY,
        {
          kind: 'component',
          componentId,
        }
      );
    },
    [onDispatchContextMenu]
  );

  const internal = getInternalDimensions(project.cabinet);
  const dampingOpacity =
    project.cabinet.damping === 'heavy'
      ? 0.14
      : project.cabinet.damping === 'medium'
        ? 0.11
        : 0.08;
  const dampingVisible =
    showDamping3D &&
    (viewMode === 'xray' || viewMode === 'exploded') &&
    project.cabinet.damping !== 'none' &&
    internal.innerWidthMm > 20 &&
    internal.innerHeightMm > 20 &&
    internal.innerDepthMm > 20;

  const isSnappedToCenter =
    dragInfo !== null &&
    provisionalDrag !== null &&
    provisionalDrag.componentId === dragInfo.componentId &&
    provisionalDrag.uMm === 0;

  return (
    <group name="cabinet-components">
      {/* Translucent fibrous damping box inside cavity */}
      {dampingVisible && (
        <mesh renderOrder={1} raycast={noopRaycast}>
          <boxGeometry
            args={[
              Math.max(internal.innerWidthMm - 8, 10) * MM,
              Math.max(internal.innerHeightMm - 8, 10) * MM,
              Math.max(internal.innerDepthMm - 8, 10) * MM,
            ]}
          />
          <meshStandardMaterial
            color="#D8D2C5"
            roughness={1}
            metalness={0}
            transparent
            opacity={dampingOpacity}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Dragging center guide line */}
      {dragInfo && (
        <CenterGuideLine
          face={dragInfo.face}
          cabinet={project.cabinet}
          explodeOffsetMm={explodeOffsetMm}
          snappedToCenter={isSnappedToCenter}
        />
      )}

      {project.components.map((comp) => {
        const isSelected = selectedComponentId === comp.id;
        const isColliding = collidingSet.has(comp.id);

        if (comp.kind === 'brace') {
          return (
            <BraceMesh
              key={comp.id}
              brace={comp}
              cabinet={project.cabinet}
              isSelected={isSelected}
              isColliding={isColliding}
              onSelect={selectComponent}
              onContextMenu={handleComponentContextMenu}
              onCloseMenu={closeContextMenu}
            />
          );
        }

        const basis = FACE_BASIS[comp.face];
        const isProvisional =
          provisionalDrag !== null && provisionalDrag.componentId === comp.id;
        const displayU = isProvisional ? provisionalDrag.uMm : comp.uMm;
        const displayV = isProvisional ? provisionalDrag.vMm : comp.vMm;
        const worldMm = faceUVToWorld(comp.face, displayU, displayV, 0, project.cabinet);
        const posX = (worldMm.x + basis.normal.x * explodeOffsetMm) * MM;
        const posY = (worldMm.y + basis.normal.y * explodeOffsetMm) * MM;
        const posZ = (worldMm.z + basis.normal.z * explodeOffsetMm) * MM;

        let innerNode: React.ReactNode = null;
        if (comp.kind === 'woofer' || comp.kind === 'tweeter') {
          const driver = driverMap.get(comp.driverId);
          if (!driver) return null;
          innerNode = (
            <DriverGeometry
              comp={comp}
              driver={driver}
              thicknessMm={project.cabinet.thicknessMm}
              isSelected={isSelected}
              isColliding={isColliding}
            />
          );
        } else if (comp.kind === 'port') {
          innerNode = (
            <PortGeometry comp={comp} isSelected={isSelected} isColliding={isColliding} />
          );
        } else if (comp.kind === 'dspBoard') {
          innerNode = (
            <DspBoardGeometry
              comp={comp}
              thicknessMm={project.cabinet.thicknessMm}
              isSelected={isSelected}
              isColliding={isColliding}
            />
          );
        } else if (comp.kind === 'terminal') {
          innerNode = (
            <TerminalGeometry comp={comp} isSelected={isSelected} isColliding={isColliding} />
          );
        }

        return (
          <group
            key={comp.id}
            name={`comp-${comp.id}`}
            position={[posX, posY, posZ]}
            rotation={[basis.rotationEuler.x, basis.rotationEuler.y, basis.rotationEuler.z]}
            onPointerDown={(e) => handleDraggablePointerDown(e, comp)}
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => handleComponentContextMenu(e, comp.id)}
          >
            {innerNode}
          </group>
        );
      })}
    </group>
  );
}
