import {
  BraceComponent,
  CabinetFace,
  CabinetSpec,
  DriverSpec,
  SpeakerProject,
  Vec3,
} from '../project/types.ts';
import { FACE_BASIS, faceUVToWorld } from './coordinates.ts';

export interface PanelCutout {
  componentId: string;
  label: string;
  kind: 'woofer' | 'tweeter' | 'port' | 'terminal';
  /** Coordinates relative to panel center (mm, viewed from outside). */
  uMm: number;
  vMm: number;
  throughRadiusMm: number;
  recessRadiusMm: number | null;
  recessDepthMm: number;
  flangeOuterRadiusMm: number;
}

export interface PanelSpec {
  id: string;
  face: CabinetFace;
  name: string;
  /** Panel cut width (along local uAxis). */
  widthMm: number;
  /** Panel cut height (along local vAxis). */
  heightMm: number;
  thicknessMm: number;
  /** Global center of the panel mid-plane (mm). */
  center3D: Vec3;
  rotationEuler: Vec3;
  outwardNormal: Vec3;
  /** Position of the panel's outer face relative to cabinet origin along outwardNormal. */
  cutouts: PanelCutout[];
}

export interface BraceGeometry {
  componentId: string;
  label: string;
  orientation: 'horizontal' | 'vertical';
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  rimWidthMm: number;
  windowWidthMm: number;
  windowHeightMm: number;
  center3D: Vec3;
  /** True if the window opening is geometrically valid (> 10mm each axis). */
  hasValidWindow: boolean;
}

/**
 * Explicit butt-joint convention: 'butt-front-back-cap'
 * - Front & Back cover all edges: W × H
 * - Top & Bottom cover side edges: W × (D - 2t)
 * - Left & Right sit between Front/Back and Top/Bottom: (H - 2t) × (D - 2t)
 *
 * Notice that panel local (u, v) centers match face local (u, v) centers for all 6 faces
 * because every panel is centered symmetrically on its face!
 */
export function buildPanels(project: SpeakerProject): PanelSpec[] {
  const { widthMm: W, heightMm: H, depthMm: D, thicknessMm: t } = project.cabinet;
  const innerH = Math.max(0, H - 2 * t);
  const innerD = Math.max(0, D - 2 * t);
  const driverMap = new Map<string, DriverSpec>(project.drivers.map((d) => [d.id, d]));

  const dims: Record<CabinetFace, { name: string; widthMm: number; heightMm: number }> = {
    front: { name: 'Frente (Bafle)', widthMm: W, heightMm: H },
    back: { name: 'Trasera', widthMm: W, heightMm: H },
    top: { name: 'Tapa superior', widthMm: W, heightMm: innerD },
    bottom: { name: 'Base inferior', widthMm: W, heightMm: innerD },
    left: { name: 'Lateral izquierdo', widthMm: innerD, heightMm: innerH },
    right: { name: 'Lateral derecho', widthMm: innerD, heightMm: innerH },
  };

  const cutoutsByFace: Record<CabinetFace, PanelCutout[]> = {
    front: [],
    back: [],
    left: [],
    right: [],
    top: [],
    bottom: [],
  };

  for (const comp of project.components) {
    if (comp.kind === 'woofer' || comp.kind === 'tweeter') {
      const driver = driverMap.get(comp.driverId);
      if (!driver) continue;
      cutoutsByFace[comp.face].push({
        componentId: comp.id,
        label: comp.label,
        kind: comp.kind,
        uMm: comp.uMm,
        vMm: comp.vMm,
        throughRadiusMm: driver.cutoutDiaMm / 2,
        recessRadiusMm: comp.flushMount ? driver.recessDiaMm / 2 : null,
        recessDepthMm: comp.flushMount ? driver.recessDepthMm : 0,
        flangeOuterRadiusMm: driver.outerDiaMm / 2,
      });
    } else if (comp.kind === 'port') {
      const outerR = comp.innerDiaMm / 2 + comp.wallThicknessMm;
      cutoutsByFace[comp.face].push({
        componentId: comp.id,
        label: comp.label,
        kind: 'port',
        uMm: comp.uMm,
        vMm: comp.vMm,
        throughRadiusMm: outerR,
        recessRadiusMm: null,
        recessDepthMm: 0,
        flangeOuterRadiusMm: outerR + 6,
      });
    } else if (comp.kind === 'terminal') {
      cutoutsByFace[comp.face].push({
        componentId: comp.id,
        label: comp.label,
        kind: 'terminal',
        uMm: comp.uMm,
        vMm: comp.vMm,
        throughRadiusMm: comp.cutoutDiaMm / 2,
        recessRadiusMm: null,
        recessDepthMm: 0,
        flangeOuterRadiusMm: comp.outerDiaMm / 2,
      });
    }
  }

  const order: CabinetFace[] = ['front', 'back', 'top', 'bottom', 'left', 'right'];
  return order.map((face) => {
    const basis = FACE_BASIS[face];
    return {
      id: `panel-${face}`,
      face,
      name: dims[face].name,
      widthMm: dims[face].widthMm,
      heightMm: dims[face].heightMm,
      thicknessMm: t,
      center3D: faceUVToWorld(face, 0, 0, t / 2, project.cabinet),
      rotationEuler: basis.rotationEuler,
      outwardNormal: basis.normal,
      cutouts: cutoutsByFace[face],
    };
  });
}

export function buildBraceGeometries(
  cabinet: CabinetSpec,
  braces: BraceComponent[]
): BraceGeometry[] {
  const innerW = Math.max(0, cabinet.widthMm - 2 * cabinet.thicknessMm);
  const innerH = Math.max(0, cabinet.heightMm - 2 * cabinet.thicknessMm);
  const innerD = Math.max(0, cabinet.depthMm - 2 * cabinet.thicknessMm);

  return braces.map((b) => {
    if (b.orientation === 'horizontal') {
      const winW = innerW - 2 * b.rimWidthMm;
      const winH = innerD - 2 * b.rimWidthMm;
      return {
        componentId: b.id,
        label: b.label,
        orientation: b.orientation,
        widthMm: innerW,
        heightMm: innerD,
        thicknessMm: b.thicknessMm,
        rimWidthMm: b.rimWidthMm,
        windowWidthMm: Math.max(0, winW),
        windowHeightMm: Math.max(0, winH),
        center3D: { x: 0, y: b.offsetMm, z: 0 },
        hasValidWindow: winW > 10 && winH > 10,
      };
    } else {
      const winW = innerD - 2 * b.rimWidthMm;
      const winH = innerH - 2 * b.rimWidthMm;
      return {
        componentId: b.id,
        label: b.label,
        orientation: b.orientation,
        widthMm: innerD,
        heightMm: innerH,
        thicknessMm: b.thicknessMm,
        rimWidthMm: b.rimWidthMm,
        windowWidthMm: Math.max(0, winW),
        windowHeightMm: Math.max(0, winH),
        center3D: { x: b.offsetMm, y: 0, z: 0 },
        hasValidWindow: winW > 10 && winH > 10,
      };
    }
  });
}

export function getInternalDimensions(cabinet: CabinetSpec) {
  return {
    innerWidthMm: Math.max(0, cabinet.widthMm - 2 * cabinet.thicknessMm),
    innerHeightMm: Math.max(0, cabinet.heightMm - 2 * cabinet.thicknessMm),
    innerDepthMm: Math.max(0, cabinet.depthMm - 2 * cabinet.thicknessMm),
  };
}
