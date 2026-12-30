import { memo, useEffect, useMemo } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { CabinetFace, CabinetSpec, FinishType, SpeakerProject } from '../../domain/project/types';
import { worldToFaceUV } from '../../domain/geometry/coordinates';
import { buildPanels, PanelSpec } from '../../domain/geometry/panels';
import { ViewMode } from '../../store/useProjectStore';

export type ContextMenuRequest =
  | { kind: 'component'; componentId: string }
  | { kind: 'face'; face: CabinetFace; uMm: number; vMm: number };

export type ContextMenuDispatchFn = (
  timeStamp: number,
  clientX: number,
  clientY: number,
  request: ContextMenuRequest | null
) => void;

/** 1 Three.js world unit = 100 mm */
export const MM = 0.01;
/** Maximum outward panel displacement in exploded mode (mm) */
export const EXPLODE_DIST_MM = 140;

const FINISH_COLORS: Record<FinishType, string> = {
  mdf: '#C8B696',
  birch: '#DFC8A0',
  'studio-black': '#2B2F33',
};

const EDGE_COLORS: Record<FinishType, { solid: string; xray: string }> = {
  mdf: { solid: '#7C6D56', xray: '#3A4E63' },
  birch: { solid: '#8C7A5C', xray: '#3A4E63' },
  'studio-black': { solid: '#525860', xray: '#3A4E63' },
};

export function getExplodeOffsetMm(viewMode: ViewMode, explodedAmount: number): number {
  return viewMode === 'exploded' ? explodedAmount * EXPLODE_DIST_MM : 0;
}

const noopRaycast = () => {};

interface CutoutGeomData {
  componentId: string;
  uMm: number;
  vMm: number;
  throughRadiusMm: number;
}

function buildPanelGeomKey(panel: PanelSpec): string {
  const cutouts = panel.cutouts
    .map((c) => `${c.componentId},${c.uMm},${c.vMm},${c.throughRadiusMm}`)
    .join(';');
  return `${panel.widthMm}|${panel.heightMm}|${panel.thicknessMm}|${cutouts}`;
}

function parsePanelGeomKey(geomKey: string): {
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  cutouts: CutoutGeomData[];
} {
  const [wStr, hStr, tStr, cutoutsStr = ''] = geomKey.split('|');
  const cutouts: CutoutGeomData[] = cutoutsStr
    ? cutoutsStr.split(';').map((entry) => {
        const [componentId, uStr, vStr, rStr] = entry.split(',');
        return {
          componentId,
          uMm: Number(uStr),
          vMm: Number(vStr),
          throughRadiusMm: Number(rStr),
        };
      })
    : [];
  return {
    widthMm: Number(wStr),
    heightMm: Number(hStr),
    thicknessMm: Number(tStr),
    cutouts,
  };
}

function isCutoutValidForShape(
  candidate: CutoutGeomData,
  widthMm: number,
  heightMm: number,
  accepted: CutoutGeomData[]
): boolean {
  const r = candidate.throughRadiusMm;
  if (!Number.isFinite(r) || r <= 0.5) return false;
  if (!Number.isFinite(candidate.uMm) || !Number.isFinite(candidate.vMm)) return false;

  const hw = widthMm / 2;
  const hh = heightMm / 2;
  const edgeMargin = 2;

  if (
    candidate.uMm - r < -hw + edgeMargin ||
    candidate.uMm + r > hw - edgeMargin ||
    candidate.vMm - r < -hh + edgeMargin ||
    candidate.vMm + r > hh - edgeMargin
  ) {
    return false;
  }

  for (const other of accepted) {
    const dist = Math.hypot(candidate.uMm - other.uMm, candidate.vMm - other.vMm);
    if (dist < r + other.throughRadiusMm + 1) {
      return false;
    }
  }

  return true;
}

interface SinglePanelProps {
  panel: PanelSpec;
  geomKey: string;
  cabinetWidthMm: number;
  cabinetHeightMm: number;
  cabinetDepthMm: number;
  finish: FinishType;
  viewMode: ViewMode;
  explodeOffsetMm: number;
  onContextMenuFace: (
    ev: ThreeEvent<MouseEvent>,
    face: CabinetFace,
    outwardNormal: { x: number; y: number; z: number },
    explodeOffsetMm: number,
    cabinetDims: Pick<CabinetSpec, 'widthMm' | 'heightMm' | 'depthMm'>
  ) => void;
}

function areSinglePanelPropsEqual(prev: SinglePanelProps, next: SinglePanelProps): boolean {
  return (
    prev.geomKey === next.geomKey &&
    prev.cabinetWidthMm === next.cabinetWidthMm &&
    prev.cabinetHeightMm === next.cabinetHeightMm &&
    prev.cabinetDepthMm === next.cabinetDepthMm &&
    prev.finish === next.finish &&
    prev.viewMode === next.viewMode &&
    prev.explodeOffsetMm === next.explodeOffsetMm &&
    prev.onContextMenuFace === next.onContextMenuFace &&
    prev.panel.id === next.panel.id &&
    prev.panel.face === next.panel.face &&
    prev.panel.center3D.x === next.panel.center3D.x &&
    prev.panel.center3D.y === next.panel.center3D.y &&
    prev.panel.center3D.z === next.panel.center3D.z &&
    prev.panel.outwardNormal.x === next.panel.outwardNormal.x &&
    prev.panel.outwardNormal.y === next.panel.outwardNormal.y &&
    prev.panel.outwardNormal.z === next.panel.outwardNormal.z &&
    prev.panel.rotationEuler.x === next.panel.rotationEuler.x &&
    prev.panel.rotationEuler.y === next.panel.rotationEuler.y &&
    prev.panel.rotationEuler.z === next.panel.rotationEuler.z
  );
}

const SinglePanel = memo(function SinglePanel({
  panel,
  geomKey,
  cabinetWidthMm,
  cabinetHeightMm,
  cabinetDepthMm,
  finish,
  viewMode,
  explodeOffsetMm,
  onContextMenuFace,
}: SinglePanelProps) {
  const { extrudeGeo, edgesGeo, invalidCutouts, depthUnits } = useMemo(() => {
    const parsed = parsePanelGeomKey(geomKey);
    const w = Math.max(parsed.widthMm, 2) * MM;
    const h = Math.max(parsed.heightMm, 2) * MM;
    const depth = Math.max(parsed.thicknessMm, 2) * MM;
    const hw = w / 2;
    const hh = h / 2;

    // Outer rectangle CCW
    const shape = new THREE.Shape();
    shape.moveTo(-hw, -hh);
    shape.lineTo(hw, -hh);
    shape.lineTo(hw, hh);
    shape.lineTo(-hw, hh);
    shape.closePath();

    const accepted: CutoutGeomData[] = [];
    const invalid: CutoutGeomData[] = [];

    for (const c of parsed.cutouts) {
      if (isCutoutValidForShape(c, parsed.widthMm, parsed.heightMm, accepted)) {
        accepted.push(c);
        const hole = new THREE.Path();
        // CW circular hole path for Earcut stability
        hole.absarc(c.uMm * MM, c.vMm * MM, c.throughRadiusMm * MM, 0, Math.PI * 2, true);
        shape.holes.push(hole);
      } else {
        invalid.push(c);
      }
    }

    const extruded = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: 48,
    });
    const edges = new THREE.EdgesGeometry(extruded, 25);

    return {
      extrudeGeo: extruded,
      edgesGeo: edges,
      invalidCutouts: invalid,
      depthUnits: depth,
    };
  }, [geomKey]);

  useEffect(() => {
    return () => {
      extrudeGeo.dispose();
      edgesGeo.dispose();
    };
  }, [extrudeGeo, edgesGeo]);

  const isXray = viewMode === 'xray';

  const posX = (panel.center3D.x + panel.outwardNormal.x * explodeOffsetMm) * MM;
  const posY = (panel.center3D.y + panel.outwardNormal.y * explodeOffsetMm) * MM;
  const posZ = (panel.center3D.z + panel.outwardNormal.z * explodeOffsetMm) * MM;

  const baseColor = FINISH_COLORS[finish];
  const edgeColor = isXray ? EDGE_COLORS[finish].xray : EDGE_COLORS[finish].solid;
  const roughness = finish === 'studio-black' ? 0.58 : 0.82;
  const xrayOpacity = finish === 'studio-black' ? 0.09 : 0.11;

  return (
    <group
      name={panel.id}
      position={[posX, posY, posZ]}
      rotation={[panel.rotationEuler.x, panel.rotationEuler.y, panel.rotationEuler.z]}
    >
      <mesh
        geometry={extrudeGeo}
        position={[0, 0, -depthUnits / 2]}
        castShadow={!isXray}
        receiveShadow={!isXray}
        renderOrder={isXray ? 2 : 0}
        raycast={isXray ? noopRaycast : undefined}
        onContextMenu={(e) =>
          onContextMenuFace(e, panel.face, panel.outwardNormal, explodeOffsetMm, {
            widthMm: cabinetWidthMm,
            heightMm: cabinetHeightMm,
            depthMm: cabinetDepthMm,
          })
        }
      >
        <meshStandardMaterial
          key={isXray ? 'xray' : 'solid'}
          color={baseColor}
          roughness={roughness}
          metalness={finish === 'studio-black' ? 0.08 : 0.02}
          transparent={isXray}
          opacity={isXray ? xrayOpacity : 1}
          depthWrite={!isXray}
          side={THREE.FrontSide}
        />
      </mesh>

      <lineSegments
        geometry={edgesGeo}
        position={[0, 0, -depthUnits / 2]}
        renderOrder={isXray ? 3 : 0}
        raycast={noopRaycast}
      >
        <lineBasicMaterial
          key={isXray ? 'edge-xray' : 'edge-solid'}
          color={edgeColor}
          transparent
          opacity={isXray ? 0.78 : 0.32}
        />
      </lineSegments>

      {/* Invalid cutouts (outside panel margin or overlapping) rendered as copper-red rings */}
      {invalidCutouts.map((c) => {
        const r = Math.max(c.throughRadiusMm, 4) * MM;
        const innerR = Math.max(r - 0.028, r * 0.86);
        return (
          <mesh
            key={`invalid-${c.componentId}`}
            position={[c.uMm * MM, c.vMm * MM, depthUnits / 2 + 0.004]}
            raycast={noopRaycast}
          >
            <ringGeometry args={[innerR, r, 40]} />
            <meshBasicMaterial color="#C4511F" side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </group>
  );
}, areSinglePanelPropsEqual);

interface CabinetPanelsMeshProps {
  project: SpeakerProject;
  viewMode: ViewMode;
  explodedAmount: number;
  onDispatchContextMenu?: ContextMenuDispatchFn;
}

export function CabinetPanelsMesh({
  project,
  viewMode,
  explodedAmount,
  onDispatchContextMenu,
}: CabinetPanelsMeshProps) {
  const panels = useMemo(() => buildPanels(project), [project]);
  const explodeOffsetMm = getExplodeOffsetMm(viewMode, explodedAmount);

  const handleContextMenuFace = useMemo(
    () =>
      (
        ev: ThreeEvent<MouseEvent>,
        face: CabinetFace,
        outwardNormal: { x: number; y: number; z: number },
        explodeMm: number,
        cabinetDims: Pick<CabinetSpec, 'widthMm' | 'heightMm' | 'depthMm'>
      ) => {
        ev.stopPropagation();
        ev.nativeEvent.preventDefault();
        if (!onDispatchContextMenu) return;
        const pointMm = {
          x: ev.point.x / MM - outwardNormal.x * explodeMm,
          y: ev.point.y / MM - outwardNormal.y * explodeMm,
          z: ev.point.z / MM - outwardNormal.z * explodeMm,
        };
        const uv = worldToFaceUV(face, pointMm, cabinetDims);
        onDispatchContextMenu(
          ev.nativeEvent.timeStamp,
          ev.nativeEvent.clientX,
          ev.nativeEvent.clientY,
          {
            kind: 'face',
            face,
            uMm: Math.round(uv.uMm),
            vMm: Math.round(uv.vMm),
          }
        );
      },
    [onDispatchContextMenu]
  );

  return (
    <group name="cabinet-panels">
      {panels.map((panel) => (
        <SinglePanel
          key={panel.id}
          panel={panel}
          geomKey={buildPanelGeomKey(panel)}
          cabinetWidthMm={project.cabinet.widthMm}
          cabinetHeightMm={project.cabinet.heightMm}
          cabinetDepthMm={project.cabinet.depthMm}
          finish={project.cabinet.finish}
          viewMode={viewMode}
          explodeOffsetMm={explodeOffsetMm}
          onContextMenuFace={handleContextMenuFace}
        />
      ))}
    </group>
  );
}
