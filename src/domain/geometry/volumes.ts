import { DAMPING_FACTOR, DriverSpec, SpeakerProject } from '../project/types.ts';
import { buildBraceGeometries, getInternalDimensions } from './panels.ts';

export interface DisplacementItem {
  componentId: string;
  label: string;
  kind: string;
  volumeL: number;
  note?: string;
}

export interface VolumeBreakdown {
  grossInternalL: number;
  displacements: DisplacementItem[];
  totalDisplacementL: number;
  physicalNetL: number;
  dampingFactor: number;
  effectiveAcousticL: number;
  dampingNote: string;
}

export function mm3ToLiters(mm3: number): number {
  return mm3 / 1_000_000;
}

export function calculatePortDisplacementL(
  innerDiaMm: number,
  wallThicknessMm: number,
  physicalLengthMm: number,
  panelThicknessMm: number
): number {
  const internalLengthMm = Math.max(0, physicalLengthMm - panelThicknessMm);
  const outerRadiusMm = innerDiaMm / 2 + wallThicknessMm;
  const volMm3 = Math.PI * outerRadiusMm * outerRadiusMm * internalLengthMm;
  return mm3ToLiters(volMm3);
}

/**
 * Computes gross internal volume, explicit component displacements,
 * physical net volume, and effective acoustic volume (with damping approximation).
 *
 * Accepts an optional portOverride (`{ portId, lengthMm }` or legacy number for first port)
 * so the bass-reflex solver can evaluate coupled net volume without mutating the project.
 */
export function calculateVolumes(
  project: SpeakerProject,
  portOverride?: { portId: string; lengthMm: number } | number
): VolumeBreakdown {
  const { innerWidthMm, innerHeightMm, innerDepthMm } = getInternalDimensions(project.cabinet);
  const grossInternalL = mm3ToLiters(innerWidthMm * innerHeightMm * innerDepthMm);
  const driverMap = new Map<string, DriverSpec>(project.drivers.map((d) => [d.id, d]));

  const displacements: DisplacementItem[] = [];
  let firstPortUsed = false;

  for (const comp of project.components) {
    if (comp.kind === 'woofer' || comp.kind === 'tweeter') {
      const driver = driverMap.get(comp.driverId);
      if (driver && driver.displacementL > 0) {
        displacements.push({
          componentId: comp.id,
          label: `${comp.label} (${driver.name})`,
          kind: comp.kind,
          volumeL: driver.displacementL,
        });
      }
    } else if (comp.kind === 'port') {
      const len =
        typeof portOverride === 'number'
          ? !firstPortUsed
            ? portOverride
            : comp.lengthMm
          : portOverride && comp.id === portOverride.portId
            ? portOverride.lengthMm
            : comp.lengthMm;
      firstPortUsed = true;
      const vol = calculatePortDisplacementL(
        comp.innerDiaMm,
        comp.wallThicknessMm,
        len,
        project.cabinet.thicknessMm
      );
      displacements.push({
        componentId: comp.id,
        label: comp.label,
        kind: comp.kind,
        volumeL: vol,
        note: `Envolvente ext. Ø${(comp.innerDiaMm + 2 * comp.wallThicknessMm).toFixed(0)} mm × ${Math.max(0, len - project.cabinet.thicknessMm).toFixed(0)} mm internos`,
      });
    } else if (comp.kind === 'brace') {
      const [geo] = buildBraceGeometries(project.cabinet, [comp]);
      const outerArea = geo.widthMm * geo.heightMm;
      const winArea = geo.hasValidWindow ? geo.windowWidthMm * geo.windowHeightMm : 0;
      const vol = mm3ToLiters((outerArea - winArea) * geo.thicknessMm);
      displacements.push({
        componentId: comp.id,
        label: comp.label,
        kind: comp.kind,
        volumeL: vol,
      });
    } else if (comp.kind === 'dspBoard') {
      const vol = mm3ToLiters(comp.widthMm * comp.heightMm * comp.depthMm);
      displacements.push({
        componentId: comp.id,
        label: comp.label,
        kind: comp.kind,
        volumeL: vol,
      });
    } else if (comp.kind === 'terminal') {
      const internalDepth = Math.max(0, comp.depthMm - project.cabinet.thicknessMm);
      const r = comp.cutoutDiaMm / 2;
      const vol = mm3ToLiters(Math.PI * r * r * internalDepth);
      if (vol > 0.001) {
        displacements.push({
          componentId: comp.id,
          label: comp.label,
          kind: comp.kind,
          volumeL: vol,
        });
      }
    }
  }

  const totalDisplacementL = displacements.reduce((sum, item) => sum + item.volumeL, 0);
  const physicalNetL = grossInternalL - totalDisplacementL;
  const dampingFactor = DAMPING_FACTOR[project.cabinet.damping];
  const effectiveAcousticL = Math.max(0, physicalNetL) * dampingFactor;

  const dampingNote =
    project.cabinet.damping === 'none'
      ? 'Sin material absorbente (Vb acústico = Vb físico neto).'
      : `Factor ×${dampingFactor.toFixed(2)} aproximado (${project.cabinet.damping}); depende del material, densidad y distribución.`;

  return {
    grossInternalL,
    displacements,
    totalDisplacementL,
    physicalNetL,
    dampingFactor,
    effectiveAcousticL,
    dampingNote,
  };
}
