import { CabinetSpec } from '../project/types.ts';
import { getInternalDimensions } from '../geometry/panels.ts';

export interface AxialMode {
  axis: 'Ancho (W)' | 'Alto (H)' | 'Profundidad (D)';
  harmonic: number;
  freqHz: number;
  lengthMm: number;
}

export interface ModeCoincidence {
  freqA: number;
  freqB: number;
  label: string;
}

export interface ModesResult {
  modes: AxialMode[];
  coincidences: ModeCoincidence[];
  note: string;
}

export function computeAxialModes(cabinet: CabinetSpec, speedOfSoundMs = 343): ModesResult {
  const { innerWidthMm, innerHeightMm, innerDepthMm } = getInternalDimensions(cabinet);
  const axes: { axis: AxialMode['axis']; lengthMm: number }[] = [
    { axis: 'Ancho (W)', lengthMm: innerWidthMm },
    { axis: 'Alto (H)', lengthMm: innerHeightMm },
    { axis: 'Profundidad (D)', lengthMm: innerDepthMm },
  ];

  const modes: AxialMode[] = [];
  for (const a of axes) {
    if (a.lengthMm <= 10) continue;
    for (let n = 1; n <= 3; n++) {
      const freqHz = (n * speedOfSoundMs) / (2 * (a.lengthMm / 1000));
      modes.push({
        axis: a.axis,
        harmonic: n,
        freqHz,
        lengthMm: a.lengthMm,
      });
    }
  }

  modes.sort((a, b) => a.freqHz - b.freqHz);

  const coincidences: ModeCoincidence[] = [];
  for (let i = 0; i < modes.length; i++) {
    for (let j = i + 1; j < modes.length; j++) {
      const m1 = modes[i];
      const m2 = modes[j];
      if (m1.axis === m2.axis) continue;
      const ratio = Math.abs(m1.freqHz - m2.freqHz) / Math.max(m1.freqHz, m2.freqHz);
      if (ratio < 0.05) {
        coincidences.push({
          freqA: m1.freqHz,
          freqB: m2.freqHz,
          label: `${m1.axis} (n=${m1.harmonic}, ${m1.freqHz.toFixed(0)} Hz) ≈ ${m2.axis} (n=${m2.harmonic}, ${m2.freqHz.toFixed(0)} Hz)`,
        });
      }
    }
  }

  return {
    modes,
    coincidences,
    note: 'Frecuencias potenciales de ondas estacionarias axiales fn = n·c/(2L) en cavidad vacía. No predice amplitud ni incluye modos tangenciales/oblicuos.',
  };
}
