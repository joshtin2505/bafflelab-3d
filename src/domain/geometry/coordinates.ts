import { CabinetFace, CabinetSpec, Vec3 } from '../project/types.ts';

export interface FaceBasis {
  /** Unit axis pointing right when looking at the face from outside. */
  uAxis: Vec3;
  /** Unit axis pointing up when looking at the face from outside. */
  vAxis: Vec3;
  /** Outward unit normal. */
  normal: Vec3;
  /** Euler XYZ rotation (radians) so local +X=uAxis, +Y=vAxis, +Z=normal. */
  rotationEuler: Vec3;
}

/**
 * Global right-handed coordinate system (mm):
 * - Origin at cabinet center
 * - +X = right, +Y = up, +Z = front
 *
 * Each face has a local (u, v) plane as viewed from OUTSIDE looking INWARD.
 * This guarantees the back panel is never mirrored relative to drawings / DXF.
 */
export const FACE_BASIS: Record<CabinetFace, FaceBasis> = {
  front: {
    uAxis: { x: 1, y: 0, z: 0 },
    vAxis: { x: 0, y: 1, z: 0 },
    normal: { x: 0, y: 0, z: 1 },
    rotationEuler: { x: 0, y: 0, z: 0 },
  },
  back: {
    uAxis: { x: -1, y: 0, z: 0 },
    vAxis: { x: 0, y: 1, z: 0 },
    normal: { x: 0, y: 0, z: -1 },
    rotationEuler: { x: 0, y: Math.PI, z: 0 },
  },
  right: {
    uAxis: { x: 0, y: 0, z: -1 },
    vAxis: { x: 0, y: 1, z: 0 },
    normal: { x: 1, y: 0, z: 0 },
    rotationEuler: { x: 0, y: Math.PI / 2, z: 0 },
  },
  left: {
    uAxis: { x: 0, y: 0, z: 1 },
    vAxis: { x: 0, y: 1, z: 0 },
    normal: { x: -1, y: 0, z: 0 },
    rotationEuler: { x: 0, y: -Math.PI / 2, z: 0 },
  },
  top: {
    uAxis: { x: 1, y: 0, z: 0 },
    vAxis: { x: 0, y: 0, z: -1 },
    normal: { x: 0, y: 1, z: 0 },
    rotationEuler: { x: -Math.PI / 2, y: 0, z: 0 },
  },
  bottom: {
    uAxis: { x: 1, y: 0, z: 0 },
    vAxis: { x: 0, y: 0, z: 1 },
    normal: { x: 0, y: -1, z: 0 },
    rotationEuler: { x: Math.PI / 2, y: 0, z: 0 },
  },
};

export function getFaceDimensions(
  face: CabinetFace,
  cabinet: Pick<CabinetSpec, 'widthMm' | 'heightMm' | 'depthMm'>
): { widthMm: number; heightMm: number; depthToOppositeMm: number } {
  switch (face) {
    case 'front':
    case 'back':
      return {
        widthMm: cabinet.widthMm,
        heightMm: cabinet.heightMm,
        depthToOppositeMm: cabinet.depthMm,
      };
    case 'left':
    case 'right':
      return {
        widthMm: cabinet.depthMm,
        heightMm: cabinet.heightMm,
        depthToOppositeMm: cabinet.widthMm,
      };
    case 'top':
    case 'bottom':
      return {
        widthMm: cabinet.widthMm,
        heightMm: cabinet.depthMm,
        depthToOppositeMm: cabinet.heightMm,
      };
  }
}

export function getFaceCenterWorld(
  face: CabinetFace,
  cabinet: Pick<CabinetSpec, 'widthMm' | 'heightMm' | 'depthMm'>
): Vec3 {
  const half = getFaceDimensions(face, cabinet).depthToOppositeMm / 2;
  const n = FACE_BASIS[face].normal;
  return { x: n.x * half, y: n.y * half, z: n.z * half };
}

/**
 * Converts a face-local point (uMm, vMm) and positive inward depth (from outer face)
 * into global coordinates (mm).
 */
export function faceUVToWorld(
  face: CabinetFace,
  uMm: number,
  vMm: number,
  inwardDepthMm: number,
  cabinet: Pick<CabinetSpec, 'widthMm' | 'heightMm' | 'depthMm'>
): Vec3 {
  const basis = FACE_BASIS[face];
  const center = getFaceCenterWorld(face, cabinet);
  return {
    x: center.x + basis.uAxis.x * uMm + basis.vAxis.x * vMm - basis.normal.x * inwardDepthMm,
    y: center.y + basis.uAxis.y * uMm + basis.vAxis.y * vMm - basis.normal.y * inwardDepthMm,
    z: center.z + basis.uAxis.z * uMm + basis.vAxis.z * vMm - basis.normal.z * inwardDepthMm,
  };
}

/**
 * Converts a global point (mm) into face-local coordinates (uMm, vMm) and inward depth.
 */
export function worldToFaceUV(
  face: CabinetFace,
  point: Vec3,
  cabinet: Pick<CabinetSpec, 'widthMm' | 'heightMm' | 'depthMm'>
): { uMm: number; vMm: number; inwardDepthMm: number } {
  const basis = FACE_BASIS[face];
  const center = getFaceCenterWorld(face, cabinet);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const dz = point.z - center.z;

  return {
    uMm: dx * basis.uAxis.x + dy * basis.uAxis.y + dz * basis.uAxis.z,
    vMm: dx * basis.vAxis.x + dy * basis.vAxis.y + dz * basis.vAxis.z,
    inwardDepthMm: -(dx * basis.normal.x + dy * basis.normal.y + dz * basis.normal.z),
  };
}

export function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function scale3(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function add3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
