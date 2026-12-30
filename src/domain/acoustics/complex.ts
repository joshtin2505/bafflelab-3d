export interface Complex {
  re: number;
  im: number;
}

export function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function cMul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

export function cDiv(a: Complex, b: Complex): Complex {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) return { re: 0, im: 0 };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

export function cScale(a: Complex, s: number): Complex {
  return { re: a.re * s, im: a.im * s };
}

export function cMag(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

export function cPhaseRad(a: Complex): number {
  return Math.atan2(a.im, a.re);
}

export function cExpJ(thetaRad: number): Complex {
  return { re: Math.cos(thetaRad), im: Math.sin(thetaRad) };
}

export function magToDb(mag: number): number {
  return 20 * Math.log10(Math.max(mag, 1e-6));
}

export function dbToMag(db: number): number {
  return Math.pow(10, db / 20);
}

export function generateLogFrequencies(fMin: number, fMax: number, count: number): number[] {
  const freqs: number[] = [];
  const logMin = Math.log10(fMin);
  const logMax = Math.log10(fMax);
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    freqs.push(Math.pow(10, logMin + t * (logMax - logMin)));
  }
  return freqs;
}

export function unwrapPhasesRad(phases: number[]): number[] {
  if (phases.length === 0) return [];
  const out = [phases[0]];
  for (let i = 1; i < phases.length; i++) {
    let diff = phases[i] - phases[i - 1];
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    out.push(out[i - 1] + diff);
  }
  return out;
}

/**
 * Numerical group delay (ms): tau_g(f) = -(1 / 2π) * dφ/df
 * Input phases must already be unwrapped (radians).
 */
export function computeGroupDelayMs(freqs: number[], unwrappedPhases: number[]): number[] {
  const n = freqs.length;
  const gd: number[] = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    let dPhiDf: number;
    if (i === 0) {
      dPhiDf = (unwrappedPhases[1] - unwrappedPhases[0]) / (freqs[1] - freqs[0]);
    } else if (i === n - 1) {
      dPhiDf = (unwrappedPhases[n - 1] - unwrappedPhases[n - 2]) / (freqs[n - 1] - freqs[n - 2]);
    } else {
      dPhiDf = (unwrappedPhases[i + 1] - unwrappedPhases[i - 1]) / (freqs[i + 1] - freqs[i - 1]);
    }
    gd[i] = (-dPhiDf / (2 * Math.PI)) * 1000;
  }
  return gd;
}
