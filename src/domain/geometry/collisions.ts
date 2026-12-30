import {
  CabinetFace,
  DriverSpec,
  SpeakerProject,
  ValidationIssue,
  Vec3,
} from '../project/types.ts';
import {
  FACE_BASIS,
  dot3,
  faceUVToWorld,
  getFaceDimensions,
} from './coordinates.ts';
import { buildBraceGeometries, buildPanels, getInternalDimensions } from './panels.ts';

export interface AABB {
  min: Vec3;
  max: Vec3;
}

export interface InternalCylinder {
  componentId: string;
  label: string;
  kind: 'driver' | 'port' | 'terminal' | 'port-clearance';
  start: Vec3;
  end: Vec3;
  axis: 'x' | 'y' | 'z';
  radiusMm: number;
}

export interface InternalBox {
  componentId: string;
  label: string;
  kind: 'brace' | 'dspBoard';
  orientation?: 'horizontal' | 'vertical';
  aabb: AABB;
}

export interface CollisionReport {
  status: 'ok' | 'warning' | 'error' | 'incomplete';
  issues: ValidationIssue[];
  collidingIds: string[];
}

function axisFromNormal(normal: Vec3): 'x' | 'y' | 'z' {
  if (Math.abs(normal.x) > 0.5) return 'x';
  if (Math.abs(normal.y) > 0.5) return 'y';
  return 'z';
}

function getAxisCoord(v: Vec3, axis: 'x' | 'y' | 'z'): number {
  return axis === 'x' ? v.x : axis === 'y' ? v.y : v.z;
}

function cylToAABB(c: InternalCylinder): AABB {
  return {
    min: {
      x: Math.min(c.start.x, c.end.x) - (c.axis === 'x' ? 0 : c.radiusMm),
      y: Math.min(c.start.y, c.end.y) - (c.axis === 'y' ? 0 : c.radiusMm),
      z: Math.min(c.start.z, c.end.z) - (c.axis === 'z' ? 0 : c.radiusMm),
    },
    max: {
      x: Math.max(c.start.x, c.end.x) + (c.axis === 'x' ? 0 : c.radiusMm),
      y: Math.max(c.start.y, c.end.y) + (c.axis === 'y' ? 0 : c.radiusMm),
      z: Math.max(c.start.z, c.end.z) + (c.axis === 'z' ? 0 : c.radiusMm),
    },
  };
}

function aabbIntersects(a: AABB, b: AABB, eps = 0.01): boolean {
  return (
    a.min.x < b.max.x - eps &&
    a.max.x > b.min.x + eps &&
    a.min.y < b.max.y - eps &&
    a.max.y > b.min.y + eps &&
    a.min.z < b.max.z - eps &&
    a.max.z > b.min.z + eps
  );
}

function orthogonalCylindersIntersect(a: InternalCylinder, b: InternalCylinder): boolean {
  // Exact necessary & sufficient intersection test for two finite axis-aligned orthogonal cylinders.
  // Let u = a.axis, v = b.axis, w = third orthogonal axis.
  // Point (u, v, w) is in A iff u in [a0, a1] and (v - aB)^2 + (w - aC)^2 <= rA^2.
  // Point (u, v, w) is in B iff v in [b0, b1] and (u - bA)^2 + (w - bC)^2 <= rB^2.
  // Since u and v decouple for fixed w, a common point exists iff:
  //   |du| <= rB, |dv| <= rA, and |aC - bC| < sqrt(rA^2 - dv^2) + sqrt(rB^2 - du^2).
  const uAxis = a.axis;
  const vAxis = b.axis;
  const wAxis: 'x' | 'y' | 'z' = (['x', 'y', 'z'] as const).find(
    (ax) => ax !== uAxis && ax !== vAxis
  )!;

  const a0 = Math.min(getAxisCoord(a.start, uAxis), getAxisCoord(a.end, uAxis));
  const a1 = Math.max(getAxisCoord(a.start, uAxis), getAxisCoord(a.end, uAxis));
  const b0 = Math.min(getAxisCoord(b.start, vAxis), getAxisCoord(b.end, vAxis));
  const b1 = Math.max(getAxisCoord(b.start, vAxis), getAxisCoord(b.end, vAxis));

  const bU = getAxisCoord(b.start, uAxis);
  const aV = getAxisCoord(a.start, vAxis);
  const clampedBU = Math.max(a0, Math.min(bU, a1));
  const clampedAV = Math.max(b0, Math.min(aV, b1));
  const du = clampedBU - bU;
  const dv = clampedAV - aV;

  if (Math.abs(du) > b.radiusMm || Math.abs(dv) > a.radiusMm) return false;

  const hwA = Math.sqrt(Math.max(0, a.radiusMm * a.radiusMm - dv * dv));
  const hwB = Math.sqrt(Math.max(0, b.radiusMm * b.radiusMm - du * du));
  const dw = Math.abs(getAxisCoord(a.start, wAxis) - getAxisCoord(b.start, wAxis));
  return dw < hwA + hwB - 1e-4;
}

function cylindersIntersect(a: InternalCylinder, b: InternalCylinder): boolean {
  if (a.axis === b.axis) {
    const aMin = Math.min(getAxisCoord(a.start, a.axis), getAxisCoord(a.end, a.axis));
    const aMax = Math.max(getAxisCoord(a.start, a.axis), getAxisCoord(a.end, a.axis));
    const bMin = Math.min(getAxisCoord(b.start, b.axis), getAxisCoord(b.end, b.axis));
    const bMax = Math.max(getAxisCoord(b.start, b.axis), getAxisCoord(b.end, b.axis));
    if (aMax <= bMin || bMax <= aMin) return false;
    const otherAxes: ('x' | 'y' | 'z')[] = (['x', 'y', 'z'] as const).filter(
      (ax) => ax !== a.axis
    );
    const d0 = getAxisCoord(a.start, otherAxes[0]) - getAxisCoord(b.start, otherAxes[0]);
    const d1 = getAxisCoord(a.start, otherAxes[1]) - getAxisCoord(b.start, otherAxes[1]);
    return Math.hypot(d0, d1) < a.radiusMm + b.radiusMm;
  }
  return orthogonalCylindersIntersect(a, b);
}

function cylinderIntersectsAABB(c: InternalCylinder, box: AABB): boolean {
  // Check axial interval overlap first
  const cMin = Math.min(getAxisCoord(c.start, c.axis), getAxisCoord(c.end, c.axis));
  const cMax = Math.max(getAxisCoord(c.start, c.axis), getAxisCoord(c.end, c.axis));
  const bMin = getAxisCoord(box.min, c.axis);
  const bMax = getAxisCoord(box.max, c.axis);
  if (cMax <= bMin || bMax <= cMin) return false;

  // 2D circle-rectangle intersection on the remaining two axes
  const otherAxes: ('x' | 'y' | 'z')[] = (['x', 'y', 'z'] as const).filter(
    (ax) => ax !== c.axis
  );
  const cx = getAxisCoord(c.start, otherAxes[0]);
  const cy = getAxisCoord(c.start, otherAxes[1]);
  const closestX = Math.max(
    getAxisCoord(box.min, otherAxes[0]),
    Math.min(cx, getAxisCoord(box.max, otherAxes[0]))
  );
  const closestY = Math.max(
    getAxisCoord(box.min, otherAxes[1]),
    Math.min(cy, getAxisCoord(box.max, otherAxes[1]))
  );
  return Math.hypot(cx - closestX, cy - closestY) < c.radiusMm;
}

/**
 * Checks if a cutout center (u, v) on `face` lies safely inside the usable panel area
 * (accounting for adjacent wall thickness and minEdgeMarginMm).
 */
export function checkCutoutMargins(
  face: CabinetFace,
  uMm: number,
  vMm: number,
  throughRadiusMm: number,
  flangeOuterRadiusMm: number,
  project: SpeakerProject,
  panelWidthMm?: number,
  panelHeightMm?: number
): { insidePanel: boolean; insideCavity: boolean; minMarginMm: number } {
  const { widthMm: fw, heightMm: fh } = getFaceDimensions(face, project.cabinet);
  const t = project.cabinet.thicknessMm;
  // Butt-front-back-cap cut dimensions (matches buildPanels)
  const cutW =
    panelWidthMm ?? (face === 'left' || face === 'right' ? Math.max(0, fw - 2 * t) : fw);
  const cutH =
    panelHeightMm ??
    (face === 'front' || face === 'back' ? fh : Math.max(0, fh - 2 * t));
  const maxThroughHalfW = cutW / 2 - throughRadiusMm;
  const maxThroughHalfH = cutH / 2 - throughRadiusMm;
  const insidePanel = Math.abs(uMm) <= maxThroughHalfW && Math.abs(vMm) <= maxThroughHalfH;

  // All 6 faces enclose the cavity, so adjacent walls encroach inward by `t` on both local axes.
  const usableHalfW = fw / 2 - t;
  const usableHalfH = fh / 2 - t;

  const distLeft = usableHalfW + uMm - throughRadiusMm;
  const distRight = usableHalfW - uMm - throughRadiusMm;
  const distBottom = usableHalfH + vMm - throughRadiusMm;
  const distTop = usableHalfH - vMm - throughRadiusMm;
  const minMarginMm = Math.min(distLeft, distRight, distBottom, distTop);

  const insideCavity =
    Math.abs(uMm) + flangeOuterRadiusMm <= cutW / 2 - 1 &&
    Math.abs(vMm) + flangeOuterRadiusMm <= cutH / 2 - 1;

  return { insidePanel, insideCavity, minMarginMm };
}

export function detectCollisions(project: SpeakerProject): CollisionReport {
  const issues: ValidationIssue[] = [];
  const collidingSet = new Set<string>();
  const driverMap = new Map<string, DriverSpec>(project.drivers.map((d) => [d.id, d]));
  const { innerWidthMm, innerHeightMm, innerDepthMm } = getInternalDimensions(project.cabinet);
  const halfInW = innerWidthMm / 2;
  const halfInH = innerHeightMm / 2;
  const halfInD = innerDepthMm / 2;
  const t = project.cabinet.thicknessMm;
  let incomplete = false;

  const panels = buildPanels(project);

  // 1) Face-level cutout edge margins & overlaps
  for (const panel of panels) {
    for (let i = 0; i < panel.cutouts.length; i++) {
      const a = panel.cutouts[i];
      const margin = checkCutoutMargins(
        panel.face,
        a.uMm,
        a.vMm,
        a.throughRadiusMm,
        a.flangeOuterRadiusMm,
        project,
        panel.widthMm,
        panel.heightMm
      );
      if (!margin.insidePanel) {
        collidingSet.add(a.componentId);
        issues.push({
          id: `out-of-panel-${a.componentId}`,
          severity: 'error',
          code: 'cutout-outside-panel',
          message: `"${a.label}" se sale del borde del panel ${panel.name}.`,
          componentIds: [a.componentId],
        });
      } else if (margin.minMarginMm < 0) {
        collidingSet.add(a.componentId);
        issues.push({
          id: `hits-wall-${a.componentId}`,
          severity: 'error',
          code: 'cutout-hits-wall',
          message: `"${a.label}" invade la pared adyacente (margen ${margin.minMarginMm.toFixed(1)} mm).`,
          componentIds: [a.componentId],
        });
      } else if (margin.minMarginMm < project.cabinet.minEdgeMarginMm) {
        issues.push({
          id: `thin-margin-${a.componentId}`,
          severity: 'warning',
          code: 'thin-edge-margin',
          message: `"${a.label}" queda a ${margin.minMarginMm.toFixed(1)} mm del interior (mínimo recomendado ${project.cabinet.minEdgeMarginMm} mm).`,
          componentIds: [a.componentId],
        });
      }

      if (a.recessRadiusMm !== null) {
        const recessFitsPanel =
          Math.abs(a.uMm) + a.recessRadiusMm <= panel.widthMm / 2 &&
          Math.abs(a.vMm) + a.recessRadiusMm <= panel.heightMm / 2;
        if (!recessFitsPanel) {
          collidingSet.add(a.componentId);
          issues.push({
            id: `recess-out-${a.componentId}`,
            severity: 'error',
            code: 'recess-outside-panel',
            message: `El rebaje de "${a.label}" se sale del borde del panel ${panel.name}.`,
            componentIds: [a.componentId],
          });
        }
        if (a.recessDepthMm >= project.cabinet.thicknessMm) {
          collidingSet.add(a.componentId);
          issues.push({
            id: `recess-deep-${a.componentId}`,
            severity: 'error',
            code: 'recess-too-deep',
            message: `La profundidad del rebaje de "${a.label}" (${a.recessDepthMm.toFixed(1)} mm) iguala o atraviesa el espesor del tablero (${project.cabinet.thicknessMm.toFixed(1)} mm).`,
            componentIds: [a.componentId],
          });
        }
      } else if (!margin.insideCavity) {
        const flangeFitsPanel =
          Math.abs(a.uMm) + a.flangeOuterRadiusMm <= panel.widthMm / 2 &&
          Math.abs(a.vMm) + a.flangeOuterRadiusMm <= panel.heightMm / 2;
        if (!flangeFitsPanel) {
          issues.push({
            id: `flange-out-${a.componentId}`,
            severity: 'warning',
            code: 'flange-outside-panel',
            message: `La brida exterior de "${a.label}" sobresale del borde del panel ${panel.name}.`,
            componentIds: [a.componentId],
          });
        }
      }

      for (let j = i + 1; j < panel.cutouts.length; j++) {
        const b = panel.cutouts[j];
        const dist = Math.hypot(a.uMm - b.uMm, a.vMm - b.vMm);
        if (dist < a.throughRadiusMm + b.throughRadiusMm + 4) {
          collidingSet.add(a.componentId);
          collidingSet.add(b.componentId);
          issues.push({
            id: `cutout-overlap-${a.componentId}-${b.componentId}`,
            severity: 'error',
            code: 'cutout-overlap',
            message: `Los recortes de "${a.label}" y "${b.label}" se solapan en ${panel.name}.`,
            componentIds: [a.componentId, b.componentId],
          });
        } else if (dist < a.flangeOuterRadiusMm + b.flangeOuterRadiusMm + 2) {
          issues.push({
            id: `flange-overlap-${a.componentId}-${b.componentId}`,
            severity: 'warning',
            code: 'flange-overlap',
            message: `Las bridas de "${a.label}" y "${b.label}" se tocan o solapan en ${panel.name}.`,
            componentIds: [a.componentId, b.componentId],
          });
        }
      }
    }
  }

  // 2) Build internal 3D primitives
  const cylinders: InternalCylinder[] = [];
  const boxes: InternalBox[] = [];

  for (const comp of project.components) {
    if (comp.kind === 'woofer' || comp.kind === 'tweeter') {
      const driver = driverMap.get(comp.driverId);
      if (!driver) {
        incomplete = true;
        continue;
      }
      if (driver.mountingDepthMm <= 0 || driver.magnetDiaMm <= 0) {
        incomplete = true;
      }
      const depthIn = Math.max(0, driver.mountingDepthMm - t);
      const axis = axisFromNormal(FACE_BASIS[comp.face].normal);
      const start = faceUVToWorld(comp.face, comp.uMm, comp.vMm, t, project.cabinet);
      const end = faceUVToWorld(comp.face, comp.uMm, comp.vMm, t + depthIn, project.cabinet);
      if (depthIn > 0) {
        cylinders.push({
          componentId: comp.id,
          label: comp.label,
          kind: 'driver',
          start,
          end,
          axis,
          radiusMm: Math.max(driver.magnetDiaMm, driver.cutoutDiaMm * 0.72) / 2,
        });
      }
      // Check against opposite internal wall
      const oppositeDepth = getFaceDimensions(comp.face, project.cabinet).depthToOppositeMm - 2 * t;
      if (depthIn > oppositeDepth - 5) {
        collidingSet.add(comp.id);
        issues.push({
          id: `depth-wall-${comp.id}`,
          severity: 'error',
          code: 'hits-opposite-wall',
          message: `La profundidad de montaje de "${comp.label}" choca o no deja despeje con la pared opuesta.`,
          componentIds: [comp.id],
        });
      }
    } else if (comp.kind === 'port') {
      const depthIn = Math.max(0, comp.lengthMm - t);
      const outerR = comp.innerDiaMm / 2 + comp.wallThicknessMm;
      const axis = axisFromNormal(FACE_BASIS[comp.face].normal);
      const start = faceUVToWorld(comp.face, comp.uMm, comp.vMm, t, project.cabinet);
      const end = faceUVToWorld(comp.face, comp.uMm, comp.vMm, t + depthIn, project.cabinet);
      const clearEnd = faceUVToWorld(
        comp.face,
        comp.uMm,
        comp.vMm,
        t + depthIn + comp.innerDiaMm,
        project.cabinet
      );
      if (depthIn > 0) {
        cylinders.push({
          componentId: comp.id,
          label: comp.label,
          kind: 'port',
          start,
          end,
          axis,
          radiusMm: outerR,
        });
        cylinders.push({
          componentId: comp.id,
          label: `${comp.label} (despeje flujo)`,
          kind: 'port-clearance',
          start: end,
          end: clearEnd,
          axis,
          radiusMm: comp.innerDiaMm / 2,
        });
      }
      const oppositeClearance =
        getFaceDimensions(comp.face, project.cabinet).depthToOppositeMm - 2 * t - depthIn;
      if (oppositeClearance < 0) {
        collidingSet.add(comp.id);
        issues.push({
          id: `port-hits-wall-${comp.id}`,
          severity: 'error',
          code: 'port-hits-wall',
          message: `"${comp.label}" es más largo que la cavidad interna (sobresale ${(-oppositeClearance).toFixed(0)} mm).`,
          componentIds: [comp.id],
        });
      } else if (oppositeClearance < comp.innerDiaMm) {
        issues.push({
          id: `port-clearance-${comp.id}`,
          severity: 'warning',
          code: 'port-clearance',
          message: `Despeje insuficiente detrás de "${comp.label}": ${oppositeClearance.toFixed(0)} mm (se recomienda ≥ ${comp.innerDiaMm.toFixed(0)} mm).`,
          componentIds: [comp.id],
        });
      }
    } else if (comp.kind === 'terminal') {
      const depthIn = Math.max(0, comp.depthMm - t);
      if (depthIn > 0) {
        const axis = axisFromNormal(FACE_BASIS[comp.face].normal);
        cylinders.push({
          componentId: comp.id,
          label: comp.label,
          kind: 'terminal',
          start: faceUVToWorld(comp.face, comp.uMm, comp.vMm, t, project.cabinet),
          end: faceUVToWorld(comp.face, comp.uMm, comp.vMm, t + depthIn, project.cabinet),
          axis,
          radiusMm: comp.cutoutDiaMm / 2,
        });
      }
      const oppositeDepth = getFaceDimensions(comp.face, project.cabinet).depthToOppositeMm - 2 * t;
      if (depthIn > oppositeDepth - 5) {
        collidingSet.add(comp.id);
        issues.push({
          id: `depth-wall-${comp.id}`,
          severity: 'error',
          code: 'hits-opposite-wall',
          message: `La profundidad de montaje de "${comp.label}" choca o no deja despeje con la pared opuesta.`,
          componentIds: [comp.id],
        });
      }
    } else if (comp.kind === 'dspBoard') {
      const center = faceUVToWorld(
        comp.face,
        comp.uMm,
        comp.vMm,
        t + comp.depthMm / 2,
        project.cabinet
      );
      const basis = FACE_BASIS[comp.face];
      const halfU = comp.widthMm / 2;
      const halfV = comp.heightMm / 2;
      const halfN = comp.depthMm / 2;
      const hx =
        Math.abs(basis.uAxis.x) * halfU +
        Math.abs(basis.vAxis.x) * halfV +
        Math.abs(basis.normal.x) * halfN;
      const hy =
        Math.abs(basis.uAxis.y) * halfU +
        Math.abs(basis.vAxis.y) * halfV +
        Math.abs(basis.normal.y) * halfN;
      const hz =
        Math.abs(basis.uAxis.z) * halfU +
        Math.abs(basis.vAxis.z) * halfV +
        Math.abs(basis.normal.z) * halfN;
      const aabb: AABB = {
        min: { x: center.x - hx, y: center.y - hy, z: center.z - hz },
        max: { x: center.x + hx, y: center.y + hy, z: center.z + hz },
      };
      // Check outside cavity
      if (
        aabb.min.x < -halfInW - 0.5 ||
        aabb.max.x > halfInW + 0.5 ||
        aabb.min.y < -halfInH - 0.5 ||
        aabb.max.y > halfInH + 0.5 ||
        aabb.min.z < -halfInD - 0.5 ||
        aabb.max.z > halfInD + 0.5
      ) {
        collidingSet.add(comp.id);
        issues.push({
          id: `dsp-outside-${comp.id}`,
          severity: 'error',
          code: 'dsp-outside',
          message: `"${comp.label}" se sale de la cavidad interna.`,
          componentIds: [comp.id],
        });
      }
      boxes.push({ componentId: comp.id, label: comp.label, kind: 'dspBoard', aabb });
    } else if (comp.kind === 'brace') {
      const [geo] = buildBraceGeometries(project.cabinet, [comp]);
      const rim = comp.rimWidthMm;
      const ht = comp.thicknessMm / 2;
      if (comp.orientation === 'horizontal') {
        const y0 = comp.offsetMm - ht;
        const y1 = comp.offsetMm + ht;
        if (Math.abs(comp.offsetMm) + ht > halfInH) {
          collidingSet.add(comp.id);
          issues.push({
            id: `brace-out-${comp.id}`,
            severity: 'error',
            code: 'brace-outside',
            message: `"${comp.label}" sobresale de tapa o base.`,
            componentIds: [comp.id],
          });
        }
        // Four frame strips so ports passing through the window don't trigger false positives
        if (!geo.hasValidWindow) {
          boxes.push({
            componentId: comp.id,
            label: comp.label,
            kind: 'brace',
            orientation: comp.orientation,
            aabb: {
              min: { x: -halfInW, y: y0, z: -halfInD },
              max: { x: halfInW, y: y1, z: halfInD },
            },
          });
        } else {
          boxes.push(
            {
              componentId: comp.id,
              label: comp.label,
              kind: 'brace',
              orientation: comp.orientation,
              aabb: { min: { x: -halfInW, y: y0, z: -halfInD }, max: { x: halfInW, y: y1, z: -halfInD + rim } },
            },
            {
              componentId: comp.id,
              label: comp.label,
              kind: 'brace',
              orientation: comp.orientation,
              aabb: { min: { x: -halfInW, y: y0, z: halfInD - rim }, max: { x: halfInW, y: y1, z: halfInD } },
            },
            {
              componentId: comp.id,
              label: comp.label,
              kind: 'brace',
              orientation: comp.orientation,
              aabb: { min: { x: -halfInW, y: y0, z: -halfInD + rim }, max: { x: -halfInW + rim, y: y1, z: halfInD - rim } },
            },
            {
              componentId: comp.id,
              label: comp.label,
              kind: 'brace',
              orientation: comp.orientation,
              aabb: { min: { x: halfInW - rim, y: y0, z: -halfInD + rim }, max: { x: halfInW, y: y1, z: halfInD - rim } },
            }
          );
        }
      } else {
        const x0 = comp.offsetMm - ht;
        const x1 = comp.offsetMm + ht;
        if (Math.abs(comp.offsetMm) + ht > halfInW) {
          collidingSet.add(comp.id);
          issues.push({
            id: `brace-out-${comp.id}`,
            severity: 'error',
            code: 'brace-outside',
            message: `"${comp.label}" sobresale de los laterales.`,
            componentIds: [comp.id],
          });
        }
        if (!geo.hasValidWindow) {
          boxes.push({
            componentId: comp.id,
            label: comp.label,
            kind: 'brace',
            orientation: comp.orientation,
            aabb: {
              min: { x: x0, y: -halfInH, z: -halfInD },
              max: { x: x1, y: halfInH, z: halfInD },
            },
          });
        } else {
          boxes.push(
            {
              componentId: comp.id,
              label: comp.label,
              kind: 'brace',
              orientation: comp.orientation,
              aabb: { min: { x: x0, y: -halfInH, z: -halfInD }, max: { x: x1, y: halfInH, z: -halfInD + rim } },
            },
            {
              componentId: comp.id,
              label: comp.label,
              kind: 'brace',
              orientation: comp.orientation,
              aabb: { min: { x: x0, y: -halfInH, z: halfInD - rim }, max: { x: x1, y: halfInH, z: halfInD } },
            },
            {
              componentId: comp.id,
              label: comp.label,
              kind: 'brace',
              orientation: comp.orientation,
              aabb: { min: { x: x0, y: -halfInH, z: -halfInD + rim }, max: { x: x1, y: -halfInH + rim, z: halfInD - rim } },
            },
            {
              componentId: comp.id,
              label: comp.label,
              kind: 'brace',
              orientation: comp.orientation,
              aabb: { min: { x: x0, y: halfInH - rim, z: -halfInD + rim }, max: { x: x1, y: halfInH, z: halfInD - rim } },
            }
          );
        }
      }
    }
  }

  // 3) Pairwise cylinder-cylinder checks
  const seenPairs = new Set<string>();
  for (let i = 0; i < cylinders.length; i++) {
    for (let j = i + 1; j < cylinders.length; j++) {
      const a = cylinders[i];
      const b = cylinders[j];
      if (a.componentId === b.componentId) continue;
      if (a.kind === 'port-clearance' && b.kind === 'port-clearance') continue;
      if (cylindersIntersect(a, b)) {
        const key = [a.componentId, b.componentId].sort().join(':');
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);
        const isFlowClearance = a.kind === 'port-clearance' || b.kind === 'port-clearance';
        if (!isFlowClearance) {
          collidingSet.add(a.componentId);
          collidingSet.add(b.componentId);
        }
        issues.push({
          id: `col-cc-${key}`,
          severity: isFlowClearance ? 'warning' : 'error',
          code: isFlowClearance ? 'port-flow-blocked' : 'internal-collision',
          message: isFlowClearance
            ? `El flujo de salida de "${a.kind === 'port-clearance' ? a.label : b.label}" queda obstruido por "${a.kind === 'port-clearance' ? b.label : a.label}".`
            : `Colisión interna entre "${a.label}" y "${b.label}".`,
          componentIds: [a.componentId, b.componentId],
        });
      }
    }
  }

  // 4) Cylinder-AABB checks (drivers/ports/port-clearance vs braces/DSP)
  for (const c of cylinders) {
    for (const box of boxes) {
      if (c.componentId === box.componentId) continue;
      if (cylinderIntersectsAABB(c, box.aabb)) {
        const key = [c.componentId, box.componentId].sort().join(':');
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);
        const isFlowClearance = c.kind === 'port-clearance';
        if (!isFlowClearance) {
          collidingSet.add(c.componentId);
          collidingSet.add(box.componentId);
        }
        issues.push({
          id: `col-cb-${key}`,
          severity: isFlowClearance ? 'warning' : 'error',
          code: isFlowClearance ? 'port-flow-blocked' : 'internal-collision',
          message: isFlowClearance
            ? `El flujo de salida de "${c.label}" queda obstruido por "${box.label}".`
            : `Colisión interna entre "${c.label}" y "${box.label}".`,
          componentIds: [c.componentId, box.componentId],
        });
      }
    }
  }

  // 5) Brace/DSP AABB checks (same-orientation brace overlap = error; perpendicular brace cross = warning)
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      if (a.componentId === b.componentId) continue;
      if (aabbIntersects(a.aabb, b.aabb)) {
        const key = [a.componentId, b.componentId].sort().join(':');
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);
        const isPerpBrace =
          a.kind === 'brace' && b.kind === 'brace' && a.orientation !== b.orientation;
        if (!isPerpBrace) {
          collidingSet.add(a.componentId);
          collidingSet.add(b.componentId);
        }
        issues.push({
          id: `col-bb-${key}`,
          severity: isPerpBrace ? 'warning' : 'error',
          code: isPerpBrace ? 'brace-intersection' : 'internal-collision',
          message: isPerpBrace
            ? `Los refuerzos "${a.label}" y "${b.label}" se cruzan; requiere ensamblaje a media madera (half-lap) o separarlos.`
            : `Colisión interna entre "${a.label}" y "${b.label}".`,
          componentIds: [a.componentId, b.componentId],
        });
      }
    }
  }

  // Silence unused helper warning if cylToAABB is kept for future use
  void cylToAABB;

  // Check if any component is mounted symmetrically outside its face normal dot
  void dot3;

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarning = issues.some((i) => i.severity === 'warning');
  const status = hasError ? 'error' : incomplete ? 'incomplete' : hasWarning ? 'warning' : 'ok';

  return {
    status,
    issues,
    collidingIds: Array.from(collidingSet),
  };
}
