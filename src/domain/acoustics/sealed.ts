import { DriverSpec } from '../project/types.ts';
import {
  Complex,
  cAdd,
  cDiv,
  cMag,
  cPhaseRad,
  computeGroupDelayMs,
  magToDb,
  unwrapPhasesRad,
} from './complex.ts';

export const AIR_DENSITY_KG_M3 = 1.18;

export interface SealedResponsePoint {
  freqHz: number;
  splDb: number;
  phaseDeg: number;
  groupDelayMs: number;
  excursionMm: number | null;
}

export interface SealedResult {
  vbEffectiveL: number;
  alpha: number;
  fcHz: number;
  qtc: number;
  f3PassbandHz: number | null;
  f3PeakHz: number | null;
  peakDb: number;
  maxExcursionMm: number | null;
  xmaxMm: number | null;
  excursionExceedsXmax: boolean;
  points: SealedResponsePoint[];
  transferAt: (freqHz: number) => Complex;
  assumptions: string[];
}

export function deriveDriverElectromechanical(
  driver: DriverSpec,
  speedOfSoundMs: number
): { bl: number; mms: number; cms: number; sdM2: number } | null {
  if (
    driver.sdCm2 === null ||
    driver.sdCm2 <= 0 ||
    driver.reOhm === null ||
    driver.reOhm <= 0 ||
    driver.qes <= 0 ||
    driver.fsHz <= 0 ||
    driver.vasL <= 0
  ) {
    return null;
  }
  const sdM2 = driver.sdCm2 * 1e-4;
  const vasM3 = driver.vasL * 1e-3;
  const omegaS = 2 * Math.PI * driver.fsHz;
  const cms = vasM3 / (AIR_DENSITY_KG_M3 * speedOfSoundMs * speedOfSoundMs * sdM2 * sdM2);
  const mms = 1 / (omegaS * omegaS * cms);
  const bl = Math.sqrt((omegaS * mms * driver.reOhm) / driver.qes);
  return { bl, mms, cms, sdM2 };
}

function findF3FromPoints(
  points: { freqHz: number; splDb: number }[],
  referenceDb: number
): number | null {
  const target = referenceDb - 3;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (prev.splDb < target && curr.splDb >= target) {
      const frac = (target - prev.splDb) / (curr.splDb - prev.splDb);
      return prev.freqHz * Math.pow(curr.freqHz / prev.freqHz, frac);
    }
  }
  return null;
}

export function simulateSealed(
  driver: DriverSpec,
  vbEffectiveL: number,
  driveVrms: number,
  freqs: number[],
  speedOfSoundMs = 343
): SealedResult {
  const safeVb = vbEffectiveL;
  if (!Number.isFinite(safeVb) || safeVb <= 0) {
    const zeroTransfer = (): Complex => ({ re: 0, im: 0 });
    return {
      vbEffectiveL: 0,
      alpha: 0,
      fcHz: 0,
      qtc: 0,
      f3PassbandHz: null,
      f3PeakHz: null,
      peakDb: -120,
      maxExcursionMm: null,
      xmaxMm: driver.xmaxMm,
      excursionExceedsXmax: false,
      points: freqs.map((freqHz) => ({
        freqHz,
        splDb: -120,
        phaseDeg: 0,
        groupDelayMs: 0,
        excursionMm: null,
      })),
      transferAt: zeroTransfer,
      assumptions: ['Volumen acústico efectivo no positivo; simulación sellada no disponible.'],
    };
  }
  const alpha = driver.vasL / safeVb;
  const fcHz = driver.fsHz * Math.sqrt(1 + alpha);
  const qtc = driver.qts * Math.sqrt(1 + alpha);

  const transferAt = (freqHz: number): Complex => {
    const r = freqHz / fcHz;
    // sn = j*r => sn^2 = -r^2
    const num: Complex = { re: -r * r, im: 0 };
    const den: Complex = { re: 1 - r * r, im: r / qtc };
    return cDiv(num, den);
  };

  const electro = deriveDriverElectromechanical(driver, speedOfSoundMs);
  const cmt = electro ? electro.cms / (1 + alpha) : null;

  const rawPhases: number[] = [];
  const rawPoints = freqs.map((f) => {
    const h = transferAt(f);
    const mag = cMag(h);
    const splDb = magToDb(mag);
    const ph = cPhaseRad(h);
    rawPhases.push(ph);

    let excursionMm: number | null = null;
    if (electro && cmt !== null && driveVrms >= 0) {
      if (driveVrms === 0) {
        excursionMm = 0;
      } else {
        const omega = 2 * Math.PI * f;
        // Small-signal linear approximation: x_peak = (Bl * Vpeak / Re) / (omega^2 * Mms) * |H(jw)|
        const vPeak = driveVrms * Math.SQRT2;
        const xMeters = ((electro.bl * vPeak) / driver.reOhm!) / (omega * omega * electro.mms) * mag;
        excursionMm = xMeters * 1000;
      }
    }

    return {
      freqHz: f,
      splDb,
      phaseDeg: (ph * 180) / Math.PI,
      excursionMm,
    };
  });

  const unwrapped = unwrapPhasesRad(rawPhases);
  const groupDelays = computeGroupDelayMs(freqs, unwrapped);
  const points: SealedResponsePoint[] = rawPoints.map((p, idx) => ({
    ...p,
    groupDelayMs: groupDelays[idx],
  }));

  const peakDb = points.reduce((m, p) => Math.max(m, p.splDb), -Infinity);
  const f3PassbandHz = findF3FromPoints(points, 0);
  const f3PeakHz = peakDb > 0.05 ? findF3FromPoints(points, peakDb) : f3PassbandHz;

  let maxExcursionMm: number | null = null;
  for (const p of points) {
    if (p.excursionMm !== null) {
      maxExcursionMm = maxExcursionMm === null ? p.excursionMm : Math.max(maxExcursionMm, p.excursionMm);
    }
  }

  // Silence unused import warning if cAdd not needed
  void cAdd;

  return {
    vbEffectiveL: safeVb,
    alpha,
    fcHz,
    qtc,
    f3PassbandHz,
    f3PeakHz,
    peakDb,
    maxExcursionMm,
    xmaxMm: driver.xmaxMm,
    excursionExceedsXmax:
      maxExcursionMm !== null && driver.xmaxMm !== null && maxExcursionMm > driver.xmaxMm,
    points,
    transferAt,
    assumptions: [
      'Modelo ideal de 2º orden sin pérdidas de caja ni absorbente explícito (Fc = Fs·√(1+α), Qtc = Qts·√(1+α)).',
      'Excursión expresada en mm pico (estimación lineal de pequeña señal a Vrms indicado; no incluye compresión térmica ni no linealidad Bl(x)).',
      'Retardo de grupo derivado numéricamente de la fase desenvuelta: τg = -(1/2π)·dφ/df.',
    ],
  };
}
