import { describe, expect, it } from 'vitest';
import { createMonitor525Reflex, createMonitor525Sealed } from '../domain/project/presets.ts';
import { CabinetFace } from '../domain/project/types.ts';
import { faceUVToWorld, worldToFaceUV } from '../domain/geometry/coordinates.ts';
import { buildPanels, getInternalDimensions } from '../domain/geometry/panels.ts';
import { calculateVolumes } from '../domain/geometry/volumes.ts';

describe('Geometry coordinates and panels', () => {
  const faces: CabinetFace[] = ['front', 'back', 'left', 'right', 'top', 'bottom'];

  it('roundtrips faceUVToWorld and worldToFaceUV across all 6 faces', () => {
    const project = createMonitor525Reflex();
    for (const face of faces) {
      const world = faceUVToWorld(face, 32, -18, 12, project.cabinet);
      const back = worldToFaceUV(face, world, project.cabinet);
      expect(back.uMm).toBeCloseTo(32, 6);
      expect(back.vMm).toBeCloseTo(-18, 6);
      expect(back.inwardDepthMm).toBeCloseTo(12, 6);
    }
  });

  it('orients back panel without mirroring when viewed from outside (+u -> -X)', () => {
    const project = createMonitor525Reflex();
    const p = faceUVToWorld('back', 40, 20, 0, project.cabinet);
    expect(p.x).toBeCloseTo(-40, 6);
    expect(p.y).toBeCloseTo(20, 6);
    expect(p.z).toBeCloseTo(-project.cabinet.depthMm / 2, 6);
  });

  it('produces exact butt-joint panel dimensions matching W×H×D', () => {
    const project = createMonitor525Reflex();
    const { widthMm: W, heightMm: H, depthMm: D, thicknessMm: t } = project.cabinet;
    const panels = buildPanels(project);
    const byFace = new Map(panels.map((p) => [p.face, p]));

    expect(byFace.get('front')?.widthMm).toBe(W);
    expect(byFace.get('front')?.heightMm).toBe(H);
    expect(byFace.get('back')?.widthMm).toBe(W);
    expect(byFace.get('back')?.heightMm).toBe(H);
    expect(byFace.get('top')?.widthMm).toBe(W);
    expect(byFace.get('top')?.heightMm).toBe(D - 2 * t);
    expect(byFace.get('bottom')?.widthMm).toBe(W);
    expect(byFace.get('bottom')?.heightMm).toBe(D - 2 * t);
    expect(byFace.get('left')?.widthMm).toBe(D - 2 * t);
    expect(byFace.get('left')?.heightMm).toBe(H - 2 * t);
    expect(byFace.get('right')?.widthMm).toBe(D - 2 * t);
    expect(byFace.get('right')?.heightMm).toBe(H - 2 * t);
  });

  it('computes gross internal volume in liters accurately and subtracts displacements', () => {
    const project = createMonitor525Sealed();
    const { innerWidthMm, innerHeightMm, innerDepthMm } = getInternalDimensions(project.cabinet);
    const expectedGross = (innerWidthMm * innerHeightMm * innerDepthMm) / 1_000_000;
    const vols = calculateVolumes(project);

    expect(vols.grossInternalL).toBeCloseTo(expectedGross, 5);
    expect(vols.physicalNetL).toBeLessThan(vols.grossInternalL);
    expect(vols.physicalNetL).toBeCloseTo(vols.grossInternalL - vols.totalDisplacementL, 5);
    expect(vols.effectiveAcousticL).toBeGreaterThan(vols.physicalNetL); // medium damping
  });
});
