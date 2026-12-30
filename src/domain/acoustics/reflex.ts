import {
  DriverSpec,
  END_CORRECTION_K,
  EndCorrectionPreset,
  PortComponent,
  SpeakerProject,
} from '../project/types.ts';
import { calculateVolumes } from '../geometry/volumes.ts';
import { getFaceDimensions } from '../geometry/coordinates.ts';
import {
  Complex,
  cDiv,
  cMag,
  cPhaseRad,
  computeGroupDelayMs,
  magToDb,
  unwrapPhasesRad,
} from './complex.ts';
import { deriveDriverElectromechanical } from './sealed.ts';

export function getEndCorrectionK(preset: EndCorrectionPreset, customK = 0.732): number {
  if (preset === 'custom') return Math.max(0, customK);
  return END_CORRECTION_K[preset];
}

/**
 * Helmholtz tuning using Leff = Lphys + k * Din (in SI meters).
 * k = 0.614 (free-free), 0.732 (one flange), 0.850 (two flanges).
 */
export function computeHelmholtzFbHz(
  vbEffectiveL: number,
  innerDiaMm: number,
  physicalLengthMm: number,
  k: number,
  speedOfSoundMs = 343
): number | null {
  const vbM3 = vbEffectiveL * 1e-3;
  const dM = innerDiaMm * 1e-3;
  const lEffM = (physicalLengthMm + k * innerDiaMm) * 1e-3;
  if (vbM3 <= 0 || dM <= 0 || lEffM <= 0) return null;
  const svM2 = Math.PI * (dM / 2) * (dM / 2);
  return (speedOfSoundMs / (2 * Math.PI)) * Math.sqrt(svM2 / (vbM3 * lEffM));
}

export interface PortSolverResult {
  portId?: string;
  status: 'ok' | 'too_short' | 'too_long' | 'no_volume' | 'no_solution';
  solvedLengthMm: number | null;
  resultingFbHz: number | null;
  resultingNetL: number | null;
  resultingEffectiveL: number | null;
  multipleSolutions?: boolean;
  reason: string;
}

/**
 * Bounded bisection solver that couples the port's own internal displacement
 * with the cabinet physical net volume and resulting acoustic tuning Fb.
 */
export function solvePortLengthForTargetFb(
  project: SpeakerProject,
  port: PortComponent,
  targetFbHz: number
): PortSolverResult {
  if (targetFbHz <= 5) {
    return {
      portId: port.id,
      status: 'no_solution',
      solvedLengthMm: null,
      resultingFbHz: null,
      resultingNetL: null,
      resultingEffectiveL: null,
      reason: 'La frecuencia objetivo Fb debe ser mayor que 5 Hz.',
    };
  }

  const t = project.cabinet.thicknessMm;
  const k = getEndCorrectionK(port.endCorrection, port.customK);
  const c = project.acoustics.speedOfSoundMs;
  const minLenMm = Math.max(10, t);
  const cavDepthMm = getFaceDimensions(port.face, project.cabinet).depthToOppositeMm - 2 * t;
  const maxLenMm = cavDepthMm + t - port.innerDiaMm; // leaves >= 1*D clearance to opposite wall

  if (maxLenMm <= minLenMm) {
    return {
      portId: port.id,
      status: 'no_volume',
      solvedLengthMm: null,
      resultingFbHz: null,
      resultingNetL: null,
      resultingEffectiveL: null,
      reason: 'La cavidad no tiene profundidad suficiente para alojar el puerto con despeje mínimo (1×D).',
    };
  }

  const evalAt = (lenMm: number) => {
    const vol = calculateVolumes(project, { portId: port.id, lengthMm: lenMm });
    const fb = computeHelmholtzFbHz(vol.effectiveAcousticL, port.innerDiaMm, lenMm, k, c);
    return { vol, fb };
  };

  const atMin = evalAt(minLenMm);
  const atMax = evalAt(maxLenMm);

  if (atMin.vol.physicalNetL <= 0.1 || atMin.fb === null) {
    return {
      portId: port.id,
      status: 'no_volume',
      solvedLengthMm: null,
      resultingFbHz: null,
      resultingNetL: atMin.vol.physicalNetL,
      resultingEffectiveL: atMin.vol.effectiveAcousticL,
      reason: 'El volumen físico neto resultante es nulo o negativo.',
    };
  }

  // Sample 128 intervals across [minLenMm, maxLenMm] to detect non-monotonic Fb(L)
  // regions (e.g. very thick ports shrinking Vb rapidly), count crossings, and pick the shortest valid root.
  const samples = 128;
  let lo: number | null = null;
  let hi: number | null = null;
  let crossings = 0;
  let fLow = Infinity;
  let fHigh = -Infinity;
  let lenAtLow = minLenMm;
  let lenAtHigh = minLenMm;
  let evalAtLow = atMin;
  let evalAtHigh = atMin;
  let prevLen = minLenMm;
  let prevEval = atMin;
  let lastDiffSign = 0;

  for (let i = 0; i <= samples; i++) {
    const len = minLenMm + ((maxLenMm - minLenMm) * i) / samples;
    const ev = i === 0 ? atMin : i === samples ? atMax : evalAt(len);
    if (ev.vol.physicalNetL <= 0.1 || ev.fb === null) {
      break;
    }
    if (ev.fb < fLow) {
      fLow = ev.fb;
      lenAtLow = len;
      evalAtLow = ev;
    }
    if (ev.fb > fHigh) {
      fHigh = ev.fb;
      lenAtHigh = len;
      evalAtHigh = ev;
    }
    const d1 = ev.fb - targetFbHz;
    if (i > 0 && prevEval.fb !== null) {
      const d0 = prevEval.fb - targetFbHz;
      if (Math.abs(d0) < 1e-6) {
        crossings += 1;
        if (lo === null) {
          lo = prevLen;
          hi = prevLen;
        }
      } else if ((d0 > 0 && d1 < 0) || (d0 < 0 && d1 > 0)) {
        crossings += 1;
        if (lo === null) {
          lo = prevLen;
          hi = len;
        }
      } else if (Math.abs(d1) < 1e-6 && lastDiffSign !== 0 && i === samples) {
        crossings += 1;
        if (lo === null) {
          lo = len;
          hi = len;
        }
      }
    }
    if (Math.abs(d1) >= 1e-6) {
      lastDiffSign = d1 > 0 ? 1 : -1;
    }
    prevLen = len;
    prevEval = ev;
  }

  if (lo === null || hi === null) {
    if (targetFbHz > fHigh) {
      return {
        portId: port.id,
        status: 'too_short',
        solvedLengthMm: Math.round(lenAtHigh * 10) / 10,
        resultingFbHz: evalAtHigh.fb,
        resultingNetL: evalAtHigh.vol.physicalNetL,
        resultingEffectiveL: evalAtHigh.vol.effectiveAcousticL,
        multipleSolutions: false,
        reason: `Para ${targetFbHz.toFixed(1)} Hz el puerto tendría que ser más corto que ${minLenMm.toFixed(0)} mm (máximo alcanzable ${fHigh.toFixed(1)} Hz en ${lenAtHigh.toFixed(0)} mm). Reduce el diámetro del puerto o aumenta el volumen.`,
      };
    }
    return {
      portId: port.id,
      status: 'too_long',
      solvedLengthMm: Math.round(lenAtLow * 10) / 10,
      resultingFbHz: evalAtLow.fb,
      resultingNetL: evalAtLow.vol.physicalNetL,
      resultingEffectiveL: evalAtLow.vol.effectiveAcousticL,
      multipleSolutions: false,
      reason: `Para ${targetFbHz.toFixed(1)} Hz el puerto superaría la profundidad máxima con despeje (${maxLenMm.toFixed(0)} mm; mínimo alcanzable ${fLow.toFixed(1)} Hz en ${lenAtLow.toFixed(0)} mm). Reduce el diámetro del puerto o aumenta la caja.`,
    };
  }

  let loDiff = (evalAt(lo).fb ?? targetFbHz) - targetFbHz;
  let mid = (lo + hi) / 2;

  for (let iter = 0; iter < 45 && hi - lo > 0.01; iter++) {
    mid = (lo + hi) / 2;
    const ev = evalAt(mid);
    if (ev.fb === null || ev.vol.physicalNetL <= 0.05) {
      hi = mid;
      continue;
    }
    const diff = ev.fb - targetFbHz;
    if (Math.abs(diff) < 0.05) break;
    if (diff * loDiff > 0) {
      lo = mid;
      loDiff = diff;
    } else {
      hi = mid;
    }
  }

  const solvedLengthMm = Math.round(mid * 10) / 10;
  const finalEval = evalAt(solvedLengthMm);
  const multipleSolutions = crossings > 1;
  const multiNote = multipleSolutions
    ? ' Existen múltiples longitudes que cumplen esta Fb; se propone la más corta válida.'
    : '';

  return {
    portId: port.id,
    status: 'ok',
    solvedLengthMm,
    resultingFbHz: finalEval.fb,
    resultingNetL: finalEval.vol.physicalNetL,
    resultingEffectiveL: finalEval.vol.effectiveAcousticL,
    multipleSolutions,
    reason: `Propuesta acoplada: L = ${solvedLengthMm.toFixed(1)} mm → Fb ≈ ${finalEval.fb?.toFixed(1) ?? '—'} Hz (Vb neto ${finalEval.vol.physicalNetL.toFixed(2)} L).${multiNote}`,
  };
}

export interface ReflexResponsePoint {
  freqHz: number;
  splDb: number;
  phaseDeg: number;
  groupDelayMs: number;
  coneExcursionMm: number | null;
  portAirVelocityMs: number | null;
}

export interface ReflexResult {
  vbEffectiveL: number;
  alpha: number;
  fbHz: number | null;
  hRatio: number | null;
  ql: number;
  kUsed: number;
  effectivePortLengthMm: number | null;
  f3PassbandHz: number | null;
  f3PeakHz: number | null;
  peakDb: number;
  maxExcursionMm: number | null;
  xmaxMm: number | null;
  excursionExceedsXmax: boolean;
  maxPortVelocityMs: number | null;
  portVelocityWarning: boolean;
  solverResult: PortSolverResult | null;
  points: ReflexResponsePoint[];
  transferAt: (freqHz: number) => Complex;
  assumptions: string[];
}

function findF3(points: { freqHz: number; splDb: number }[], referenceDb: number): number | null {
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

/**
 * 4th-order Small vented-box model with enclosure leakage loss QL.
 * Transfer function G(sn) = sn^4 / (sn^4 + a3*sn^3 + a2*sn^2 + a1*sn + a0)
 * where sn = j*f/Fs, h = Fb/Fs, alpha = Vas/Vb.
 */
export function simulateReflex(
  driver: DriverSpec,
  vbEffectiveL: number,
  port: PortComponent | null,
  qlInput: number,
  driveVrms: number,
  freqs: number[],
  speedOfSoundMs = 343,
  solverResult: PortSolverResult | null = null
): ReflexResult {
  const safeVb = vbEffectiveL;
  const ql = Math.max(1.5, Math.min(qlInput, 100));
  if (!Number.isFinite(safeVb) || safeVb <= 0) {
    const zeroTransfer = (): Complex => ({ re: 0, im: 0 });
    return {
      vbEffectiveL: 0,
      alpha: 0,
      fbHz: null,
      hRatio: null,
      ql,
      kUsed: port ? getEndCorrectionK(port.endCorrection, port.customK) : 0.732,
      effectivePortLengthMm: null,
      f3PassbandHz: null,
      f3PeakHz: null,
      peakDb: -120,
      maxExcursionMm: null,
      xmaxMm: driver.xmaxMm,
      excursionExceedsXmax: false,
      maxPortVelocityMs: null,
      portVelocityWarning: false,
      solverResult,
      points: freqs.map((freqHz) => ({
        freqHz,
        splDb: -120,
        phaseDeg: 0,
        groupDelayMs: 0,
        coneExcursionMm: null,
        portAirVelocityMs: null,
      })),
      transferAt: zeroTransfer,
      assumptions: ['Volumen acústico efectivo no positivo; simulación bass-reflex no disponible.'],
    };
  }
  const alpha = driver.vasL / safeVb;

  if (!port || port.innerDiaMm <= 0 || port.lengthMm <= 0) {
    const zeroTransfer = (): Complex => ({ re: 0, im: 0 });
    return {
      vbEffectiveL: safeVb,
      alpha,
      fbHz: null,
      hRatio: null,
      ql,
      kUsed: 0.732,
      effectivePortLengthMm: null,
      f3PassbandHz: null,
      f3PeakHz: null,
      peakDb: -120,
      maxExcursionMm: null,
      xmaxMm: driver.xmaxMm,
      excursionExceedsXmax: false,
      maxPortVelocityMs: null,
      portVelocityWarning: false,
      solverResult,
      points: freqs.map((freqHz) => ({
        freqHz,
        splDb: -60,
        phaseDeg: 0,
        groupDelayMs: 0,
        coneExcursionMm: null,
        portAirVelocityMs: null,
      })),
      transferAt: zeroTransfer,
      assumptions: ['Sin puerto circular válido en la caja bass-reflex.'],
    };
  }

  const kUsed = getEndCorrectionK(port.endCorrection, port.customK);
  // Always simulate the actual physical port length so 3D, volumes, collisions, and blueprints agree.
  // portSolver.solvedLengthMm is strictly a proposal until applied by the user.
  const physLen = port.lengthMm;
  const effLenMm = physLen + kUsed * port.innerDiaMm;
  const fbHz = computeHelmholtzFbHz(safeVb, port.innerDiaMm, physLen, kUsed, speedOfSoundMs);

  if (fbHz === null || fbHz <= 0) {
    const zeroTransfer = (): Complex => ({ re: 0, im: 0 });
    return {
      vbEffectiveL: safeVb,
      alpha,
      fbHz: null,
      hRatio: null,
      ql,
      kUsed,
      effectivePortLengthMm: effLenMm,
      f3PassbandHz: null,
      f3PeakHz: null,
      peakDb: -120,
      maxExcursionMm: null,
      xmaxMm: driver.xmaxMm,
      excursionExceedsXmax: false,
      maxPortVelocityMs: null,
      portVelocityWarning: false,
      solverResult,
      points: freqs.map((freqHz) => ({
        freqHz,
        splDb: -60,
        phaseDeg: 0,
        groupDelayMs: 0,
        coneExcursionMm: null,
        portAirVelocityMs: null,
      })),
      transferAt: zeroTransfer,
      assumptions: ['Geometría de puerto o volumen inválido para calcular Fb.'],
    };
  }

  const h = fbHz / driver.fsHz;
  const a0 = h * h;
  // From (p^2 + p/Qts + 1)(p^2 + (h/QL)p + h^2) + alpha*p^2
  const a1 = (h * h) / driver.qts + h / ql;
  const a2 = 1 + alpha + h * h + h / (driver.qts * ql);
  const a3 = 1 / driver.qts + h / ql;

  const evalDen = (r: number): Complex => ({
    re: r * r * r * r - a2 * r * r + a0,
    im: -a3 * r * r * r + a1 * r,
  });

  const transferAt = (freqHz: number): Complex => {
    const r = freqHz / driver.fsHz;
    const r4 = r * r * r * r;
    return cDiv({ re: r4, im: 0 }, evalDen(r));
  };

  const electro = deriveDriverElectromechanical(driver, speedOfSoundMs);
  const svM2 = Math.PI * Math.pow((port.innerDiaMm * 1e-3) / 2, 2);

  const rawPhases: number[] = [];
  const rawPoints = freqs.map((f) => {
    const r = f / driver.fsHz;
    const den = evalDen(r);
    const denMag = cMag(den);
    const total = cDiv({ re: r * r * r * r, im: 0 }, den);
    const mag = cMag(total);
    const splDb = magToDb(mag);
    const ph = cPhaseRad(total);
    rawPhases.push(ph);

    let coneExcursionMm: number | null = null;
    let portAirVelocityMs: number | null = null;

    if (electro && driveVrms >= 0 && denMag > 1e-9) {
      if (driveVrms === 0) {
        coneExcursionMm = 0;
        portAirVelocityMs = 0;
      } else {
        const omega = 2 * Math.PI * f;
        const vPeak = driveVrms * Math.SQRT2;
        const force = (electro.bl * vPeak) / driver.reOhm!;
        const xRef = force / (Math.pow(2 * Math.PI * driver.fsHz, 2) * electro.mms);

        // Small-signal cone displacement factor: |(sn^2 + sn*h/QL + h^2) / den|
        const coneNum: Complex = { re: h * h - r * r, im: (r * h) / ql };
        const xMeters = xRef * (cMag(coneNum) / denMag);
        coneExcursionMm = xMeters * 1000;

        // Port air volume velocity factor: |h^2 / den| * Sd * omega * xRef / Sv
        const portAirVolVel = (h * h * electro.sdM2 * omega * xRef) / denMag;
        portAirVelocityMs = portAirVolVel / svM2;
      }
    }

    return {
      freqHz: f,
      splDb,
      phaseDeg: (ph * 180) / Math.PI,
      coneExcursionMm,
      portAirVelocityMs,
    };
  });

  const unwrapped = unwrapPhasesRad(rawPhases);
  const groupDelays = computeGroupDelayMs(freqs, unwrapped);
  const points: ReflexResponsePoint[] = rawPoints.map((p, idx) => ({
    ...p,
    groupDelayMs: groupDelays[idx],
  }));

  const peakDb = points.reduce((m, p) => Math.max(m, p.splDb), -Infinity);
  const f3PassbandHz = findF3(points, 0);
  const f3PeakHz = peakDb > 0.05 ? findF3(points, peakDb) : f3PassbandHz;

  let maxExcursionMm: number | null = null;
  let maxPortVelocityMs: number | null = null;
  for (const p of points) {
    if (p.coneExcursionMm !== null) {
      maxExcursionMm =
        maxExcursionMm === null ? p.coneExcursionMm : Math.max(maxExcursionMm, p.coneExcursionMm);
    }
    if (p.portAirVelocityMs !== null) {
      maxPortVelocityMs =
        maxPortVelocityMs === null
          ? p.portAirVelocityMs
          : Math.max(maxPortVelocityMs, p.portAirVelocityMs);
    }
  }

  return {
    vbEffectiveL: safeVb,
    alpha,
    fbHz,
    hRatio: h,
    ql,
    kUsed,
    effectivePortLengthMm: effLenMm,
    f3PassbandHz,
    f3PeakHz,
    peakDb,
    maxExcursionMm,
    xmaxMm: driver.xmaxMm,
    excursionExceedsXmax:
      maxExcursionMm !== null && driver.xmaxMm !== null && maxExcursionMm > driver.xmaxMm,
    maxPortVelocityMs,
    portVelocityWarning: maxPortVelocityMs !== null && maxPortVelocityMs > 17,
    solverResult,
    points,
    transferAt,
    assumptions: [
      `Modelo de 4º orden de Small con pérdidas de caja QL = ${ql.toFixed(1)} (parámetro agregado editable, no propiedad medida).`,
      `Fórmula de puerto: Leff = Lfísica + k·D_interior con k = ${kUsed.toFixed(3)} (${port.endCorrection}). No modela resonancias longitudinales del tubo ni turbulencia.`,
      'Excursión (mm pico) y velocidad de aire (m/s pico) son estimaciones lineales de pequeña señal. Advertencia de soplado > 17 m/s pico.',
    ],
  };
}
