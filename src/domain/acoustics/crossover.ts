import { CrossoverSettings, CrossoverTopology } from '../project/types.ts';
import {
  Complex,
  cAdd,
  cDiv,
  cExpJ,
  cMag,
  cMul,
  cPhaseRad,
  cScale,
  dbToMag,
  magToDb,
} from './complex.ts';

function bw2LowPass(f: number, fc: number): Complex {
  const r = f / fc;
  return cDiv({ re: 1, im: 0 }, { re: 1 - r * r, im: Math.SQRT2 * r });
}

function bw2HighPass(f: number, fc: number): Complex {
  const r = f / fc;
  return cDiv({ re: -r * r, im: 0 }, { re: 1 - r * r, im: Math.SQRT2 * r });
}

function bw1LowPass(f: number, fc: number): Complex {
  return cDiv({ re: 1, im: 0 }, { re: 1, im: f / fc });
}

function bw1HighPass(f: number, fc: number): Complex {
  const r = f / fc;
  return cDiv({ re: 0, im: r }, { re: 1, im: r });
}

export function evalCrossoverFilters(
  topology: CrossoverTopology,
  f: number,
  fc: number
): { lp: Complex; hp: Complex } {
  if (topology === 'BW2') {
    return { lp: bw2LowPass(f, fc), hp: bw2HighPass(f, fc) };
  }
  if (topology === 'LR2') {
    const lp1 = bw1LowPass(f, fc);
    const hp1 = bw1HighPass(f, fc);
    return { lp: cMul(lp1, lp1), hp: cMul(hp1, hp1) };
  }
  // LR4 = cascaded BW2
  const lp2 = bw2LowPass(f, fc);
  const hp2 = bw2HighPass(f, fc);
  return { lp: cMul(lp2, lp2), hp: cMul(hp2, hp2) };
}

/**
 * Educational didactic approximation of baffle step transition (-6 dB low-freq to 0 dB high-freq).
 * Does NOT simulate exact multi-edge BEM diffraction.
 */
export function evalDidacticBaffleStep(
  f: number,
  baffleWidthMm: number,
  chamferMm: number
): Complex {
  const safeW = Math.max(baffleWidthMm, 80);
  const f3 = 115 / (safeW / 1000);
  // Subtle smoothing factor from chamfer (purely educational)
  const effectiveF3 = f3 * (1 - Math.min(chamferMm, 30) * 0.004);
  const gLow = 0.5; // -6 dB half-space vs full-space
  const r = f / effectiveF3;
  // First-order shelf: (gLow + j*r) / (1 + j*r)
  return cDiv({ re: gLow, im: r }, { re: 1, im: r });
}

/**
 * First-order DSP low-shelf compensation filter (BSC), separate from the baffle step itself.
 * bscGainDb is typically negative (e.g. -3.5 dB attenuation of upper mids relative to bass).
 */
export function evalBscShelf(f: number, bscGainDb: number, bscFreqHz: number): Complex {
  if (Math.abs(bscGainDb) < 0.05 || bscFreqHz <= 0) {
    return { re: 1, im: 0 };
  }
  // High-shelf cut above bscFreqHz so lows stay at 0 dB and highs drop by bscGainDb
  const g = dbToMag(bscGainDb);
  const r = f / bscFreqHz;
  return cDiv({ re: 1, im: g * r }, { re: 1, im: r });
}

export interface CrossoverPoint {
  freqHz: number;
  wooferDb: number;
  tweeterDb: number;
  sumDb: number;
  baffleStepDb: number;
  bscFilterDb: number;
  sumPhaseDeg: number;
}

export type CrossoverMode = '2-way' | 'woofer-only' | 'tweeter-only';

export interface CrossoverOptions {
  hasWoofer?: boolean;
  hasTweeter?: boolean;
  sameFace?: boolean;
}

export interface CrossoverResult {
  mode: CrossoverMode;
  points: CrossoverPoint[];
  baffleStepF3Hz: number;
  modelFlatnessPlusMinusDb: number;
  modelFlatnessRmsDb: number;
  flatnessBandLabel: string;
  polarityTip: string;
  disclaimer: string;
}

export function simulateCrossover(
  settings: CrossoverSettings,
  baffleWidthMm: number,
  chamferMm: number,
  wooferSensDb: number,
  tweeterSensDb: number,
  freqs: number[],
  boxTransferAt: ((f: number) => Complex) | null,
  speedOfSoundMs = 343,
  options: CrossoverOptions = {}
): CrossoverResult {
  const hasWoofer = options.hasWoofer ?? true;
  const hasTweeter = options.hasTweeter ?? true;
  const sameFace = options.sameFace ?? true;
  const mode: CrossoverMode =
    hasWoofer && hasTweeter ? '2-way' : hasWoofer ? 'woofer-only' : 'tweeter-only';

  const sensDiffDb = hasWoofer && hasTweeter ? tweeterSensDb - wooferSensDb : 0;
  const tweeterBaseGain = dbToMag(sensDiffDb + settings.tweeterTrimDb);
  const zOffsetM = settings.zOffsetMm / 1000;
  const dspDelaySec = settings.dspDelayMs / 1000;

  const points: CrossoverPoint[] = freqs.map((f) => {
    const { lp, hp } = evalCrossoverFilters(settings.topology, f, settings.fcHz);
    const baffleStep = evalDidacticBaffleStep(f, baffleWidthMm, chamferMm);
    const bsc = evalBscShelf(f, settings.bscGainDb, settings.bscFreqHz);

    // Woofer acoustic pressure (complex); zero when no woofer is mounted
    let pWoofer: Complex = { re: 0, im: 0 };
    if (hasWoofer) {
      pWoofer = cMul(lp, bsc);
      pWoofer = cMul(pWoofer, baffleStep);
      if (settings.hybridWithBoxBass && boxTransferAt) {
        pWoofer = cMul(pWoofer, boxTransferAt(f));
      }
    }

    // Tweeter acoustic pressure (complex); zero when no tweeter is mounted (no fake 90 dB tweeter)
    let pTweeter: Complex = { re: 0, im: 0 };
    if (hasTweeter) {
      // Positive zOffsetMm means woofer acoustic center is farther back than tweeter,
      // so tweeter arrives earlier (+2*pi*f*zOffset/c) and positive dspDelayMs delays it to align.
      const pathPhase = 2 * Math.PI * f * (zOffsetM / speedOfSoundMs);
      const dspPhase = -2 * Math.PI * f * dspDelaySec;
      const totalTweeterDelay = cExpJ(pathPhase + dspPhase);

      // In DSP mode, BSC shelf affects global voicing, so apply to tweeter as well when upper band is attenuated
      pTweeter = cScale(cMul(hp, bsc), tweeterBaseGain * settings.tweeterPolarity);
      pTweeter = cMul(pTweeter, baffleStep);
      pTweeter = cMul(pTweeter, totalTweeterDelay);
    }

    const pSum = cAdd(pWoofer, pTweeter);
    // Normalize relative to 1 kHz-ish midband with BSC = 0 reference
    const sumDb = magToDb(cMag(pSum)) + 6; // +6 dB offsets -6 dB baffle step in bass reference
    const wooferDb = magToDb(cMag(pWoofer)) + 6;
    const tweeterDb = magToDb(cMag(pTweeter)) + 6;

    return {
      freqHz: f,
      wooferDb,
      tweeterDb,
      sumDb,
      baffleStepDb: magToDb(cMag(baffleStep)) + 6,
      bscFilterDb: magToDb(cMag(bsc)),
      sumPhaseDeg: (cPhaseRad(pSum) * 180) / Math.PI,
    };
  });

  // Compute model flatness strictly in 150 Hz - 16 kHz (or 100 Hz - 16 kHz) relative to in-band mean
  const bandMin = 150;
  const bandMax = 16000;
  const inBand = points.filter((p) => p.freqHz >= bandMin && p.freqHz <= bandMax);
  const meanDb =
    inBand.length > 0 ? inBand.reduce((s, p) => s + p.sumDb, 0) / inBand.length : 0;
  let maxDev = 0;
  let sumSq = 0;
  for (const p of inBand) {
    const dev = Math.abs(p.sumDb - meanDb);
    if (dev > maxDev) maxDev = dev;
    sumSq += dev * dev;
  }
  const rmsDb = inBand.length > 0 ? Math.sqrt(sumSq / inBand.length) : 0;

  const polarityTip =
    mode === 'woofer-only'
      ? 'Modo 1 vía (solo woofer): sin tweeter montado, no hay suma de cruce.'
      : mode === 'tweeter-only'
        ? 'Solo tweeter montado: añade un woofer para modelar la suma de cruce de 2 vías.'
        : settings.topology === 'LR2'
          ? 'LR2 requiere invertir la polaridad del tweeter (−) para suma plana teórica en Fc.'
          : settings.topology === 'LR4'
            ? 'LR4 suma plano en fase (+) en Fc cuando los centros acústicos están alineados.'
            : 'BW2 en fase (+) produce un nulo en Fc; con polaridad invertida (−) suma con un pico teórico de ~+3 dB en Fc.';

  const orientationCaveat =
    mode === '2-way' && !sameFace
      ? ' Advertencia: el woofer y el tweeter están en caras distintas; la suma axial entre caras no coplanares no está modelada.'
      : '';

  return {
    mode,
    points,
    baffleStepF3Hz: Math.round(115 / (Math.max(baffleWidthMm, 80) / 1000)),
    modelFlatnessPlusMinusDb: maxDev,
    modelFlatnessRmsDb: rmsDb,
    flatnessBandLabel: '150 Hz – 16 kHz, offset axial declarado (zOffsetMm), referencia media del modelo',
    polarityTip,
    disclaimer:
      'Simulación teórica idealizada (drivers planos ideales + aproximación didáctica de baffle step). No predice difracción real ni respuesta fuera de eje; requiere medición real con referencia temporal (p. ej. REW) para el ajuste final.' +
      orientationCaveat,
  };
}
