import { describe, expect, it } from 'vitest';
import { createMonitor525Reflex, DEFAULT_DRIVERS } from '../domain/project/presets.ts';
import { PortComponent } from '../domain/project/types.ts';
import { generateLogFrequencies } from '../domain/acoustics/complex.ts';
import { simulateSealed } from '../domain/acoustics/sealed.ts';
import {
  computeHelmholtzFbHz,
  getEndCorrectionK,
  simulateReflex,
  solvePortLengthForTargetFb,
} from '../domain/acoustics/reflex.ts';
import { deriveDriverElectromechanical } from '../domain/acoustics/sealed.ts';
import { analyzeProject } from '../domain/acoustics/engine.ts';
import { deserializeProject, serializeProject } from '../domain/project/serialization.ts';
import { simulateCrossover } from '../domain/acoustics/crossover.ts';
import { computeAxialModes } from '../domain/acoustics/modes.ts';
import { calculateVolumes } from '../domain/geometry/volumes.ts';

describe('Acoustics models', () => {
  it('matches analytical closed-box sealed equations', () => {
    const base = { ...DEFAULT_DRIVERS[0], fsHz: 50, qts: 0.4, vasL: 10 };
    const freqs = generateLogFrequencies(20, 300, 120);
    const res = simulateSealed(base, 10, 2.83, freqs);

    expect(res.alpha).toBeCloseTo(1.0, 5);
    expect(res.fcHz).toBeCloseTo(50 * Math.SQRT2, 4);
    expect(res.qtc).toBeCloseTo(0.4 * Math.SQRT2, 4);
    // For Qtc = 0.5657 (< 0.707), F3 is above Fc
    expect(res.f3PassbandHz).not.toBeNull();
    expect(res.f3PassbandHz!).toBeGreaterThan(res.fcHz);
    // Group delay of minimum-phase HP should be positive around resonance
    const nearFc = res.points.find((p) => p.freqHz >= res.fcHz)!;
    expect(nearFc.groupDelayMs).toBeGreaterThan(0);
  });

  it('uses exact end correction table k values (free-free, one-flange, two-flanges)', () => {
    expect(getEndCorrectionK('free-free')).toBeCloseTo(0.614, 4);
    expect(getEndCorrectionK('one-flange')).toBeCloseTo(0.732, 4);
    expect(getEndCorrectionK('two-flanges')).toBeCloseTo(0.85, 4);

    const fbFree = computeHelmholtzFbHz(10, 50, 120, 0.614)!;
    const fbOne = computeHelmholtzFbHz(10, 50, 120, 0.732)!;
    const fbTwo = computeHelmholtzFbHz(10, 50, 120, 0.85)!;
    expect(fbOne).toBeLessThan(fbFree);
    expect(fbTwo).toBeLessThan(fbOne);
  });

  it('solves coupled bass-reflex port length for target Fb and reports infeasible targets', () => {
    const project = createMonitor525Reflex();
    const port = project.components.find((c): c is PortComponent => c.kind === 'port')!;

    const ok = solvePortLengthForTargetFb(project, port, 56);
    expect(ok.status).toBe('ok');
    expect(ok.solvedLengthMm).not.toBeNull();
    expect(ok.resultingFbHz!).toBeCloseTo(56, 0);

    // Confirm resulting Fb matches coupled net volume
    const vol = calculateVolumes(project, ok.solvedLengthMm!);
    const checkFb = computeHelmholtzFbHz(
      vol.effectiveAcousticL,
      port.innerDiaMm,
      ok.solvedLengthMm!,
      0.732,
      project.acoustics.speedOfSoundMs
    )!;
    expect(checkFb).toBeCloseTo(56, 0);

    const tooLow = solvePortLengthForTargetFb(project, port, 20);
    expect(tooLow.status).toBe('too_long');
    const tooHigh = solvePortLengthForTargetFb(project, port, 180);
    expect(tooHigh.status).toBe('too_short');
  });

  it('sums complex pressure accurately for LR2, LR4, and BW2 crossovers', () => {
    const freqs = [2000];
    // LR2 with inverted polarity sums to 0 dB (6 dB offset canceled => +6 dB raw? Wait: reference is +6 in simulateCrossover, at 2000Hz baffle step is ~-0.8 dB)
    const lr2Inv = simulateCrossover(
      {
        topology: 'LR2',
        fcHz: 2000,
        tweeterTrimDb: 0,
        tweeterPolarity: -1,
        bscGainDb: 0,
        bscFreqHz: 500,
        zOffsetMm: 0,
        listeningDistanceM: 1,
        dspDelayMs: 0,
        hybridWithBoxBass: false,
      },
      10000, // huge baffle so baffle step is flat ~0 dB at 2 kHz
      0,
      90,
      90,
      freqs,
      null
    );
    const lr2Same = simulateCrossover(
      {
        topology: 'LR2',
        fcHz: 2000,
        tweeterTrimDb: 0,
        tweeterPolarity: 1,
        bscGainDb: 0,
        bscFreqHz: 500,
        zOffsetMm: 0,
        listeningDistanceM: 1,
        dspDelayMs: 0,
        hybridWithBoxBass: false,
      },
      10000,
      0,
      90,
      90,
      freqs,
      null
    );
    const lr4Same = simulateCrossover(
      {
        topology: 'LR4',
        fcHz: 2000,
        tweeterTrimDb: 0,
        tweeterPolarity: 1,
        bscGainDb: 0,
        bscFreqHz: 500,
        zOffsetMm: 0,
        listeningDistanceM: 1,
        dspDelayMs: 0,
        hybridWithBoxBass: false,
      },
      10000,
      0,
      90,
      90,
      freqs,
      null
    );
    const bw2Same = simulateCrossover(
      {
        topology: 'BW2',
        fcHz: 2000,
        tweeterTrimDb: 0,
        tweeterPolarity: 1,
        bscGainDb: 0,
        bscFreqHz: 500,
        zOffsetMm: 0,
        listeningDistanceM: 1,
        dspDelayMs: 0,
        hybridWithBoxBass: false,
      },
      10000,
      0,
      90,
      90,
      freqs,
      null
    );

    const bw2Inv = simulateCrossover(
      {
        topology: 'BW2',
        fcHz: 2000,
        tweeterTrimDb: 0,
        tweeterPolarity: -1,
        bscGainDb: 0,
        bscFreqHz: 500,
        zOffsetMm: 0,
        listeningDistanceM: 1,
        dspDelayMs: 0,
        hybridWithBoxBass: false,
      },
      10000,
      0,
      90,
      90,
      freqs,
      null
    );

    // Flat reference with huge baffle at 2000Hz is ~+6 dB (because baffle step gives 0 dB and code adds +6)
    expect(lr2Inv.points[0].sumDb).toBeCloseTo(6, 1);
    expect(lr2Same.points[0].sumDb).toBeLessThan(-20); // deep null!
    expect(lr4Same.points[0].sumDb).toBeCloseTo(6, 1);
    expect(bw2Same.points[0].sumDb).toBeLessThan(-20); // BW2 in phase has 180 deg diff -> deep null!
    expect(bw2Inv.points[0].sumDb).toBeCloseTo(9, 1); // BW2 inverted polarity -> +3 dB peak above 6 dB ref!
  });

  it('cancels positive zOffsetMm with matching positive dspDelayMs', () => {
    const zOffsetMm = 18;
    const speedOfSoundMs = 343;
    const aligningDelayMs = (zOffsetMm / 1000 / speedOfSoundMs) * 1000;
    const res = simulateCrossover(
      {
        topology: 'LR4',
        fcHz: 2400,
        tweeterTrimDb: 0,
        tweeterPolarity: 1,
        bscGainDb: 0,
        bscFreqHz: 500,
        zOffsetMm,
        listeningDistanceM: 1,
        dspDelayMs: aligningDelayMs,
        hybridWithBoxBass: false,
      },
      10000,
      0,
      90,
      90,
      [2400],
      null,
      speedOfSoundMs
    );
    expect(res.points[0].sumDb).toBeCloseTo(6, 1);
  });

  it('solves non-monotonic thick-port region and matches rounded length exactly', () => {
    const project = createMonitor525Reflex();
    project.cabinet.widthMm = 140;
    project.cabinet.heightMm = 200;
    project.cabinet.depthMm = 240;
    project.cabinet.damping = 'none';
    const port = project.components.find((c): c is PortComponent => c.kind === 'port')!;
    port.innerDiaMm = 40;
    port.wallThicknessMm = 38; // thick port: Fb(L) drops to ~121 Hz then rises back up near maxLen!

    const res = solvePortLengthForTargetFb(project, port, 125);
    expect(res.status).toBe('ok');
    expect(res.solvedLengthMm).not.toBeNull();
    expect(res.solvedLengthMm!).toBeLessThan(125); // picks the shortest valid crossing
    const vol = calculateVolumes(project, res.solvedLengthMm!);
    const checkFb = computeHelmholtzFbHz(
      vol.effectiveAcousticL,
      port.innerDiaMm,
      res.solvedLengthMm!,
      0.732,
      project.acoustics.speedOfSoundMs
    )!;
    expect(res.resultingFbHz!).toBeCloseTo(checkFb, 4);
    expect(res.resultingFbHz!).toBeCloseTo(125, 0);
    expect(res.multipleSolutions).toBe(true);
    expect(res.portId).toBe(port.id);
    expect(res.reason).toContain('múltiples longitudes');
  });

  it('matches exact Small 4th-order reflex equations for h far from 1 (a1 regression)', () => {
    for (const targetH of [0.7, 1.4]) {
      const driver = {
        ...DEFAULT_DRIVERS[0],
        fsHz: 50,
        qts: 0.4,
        qes: 0.45,
        vasL: 10,
        sdCm2: 100,
        reOhm: 6,
      };
      const vbL = 10; // alpha = 1.0
      const ql = 7;
      const c = 343;
      const dMm = 50;
      const k = 0.732;
      const fbTarget = driver.fsHz * targetH;
      const svM2 = Math.PI * Math.pow((dMm * 1e-3) / 2, 2);
      const lEffM = (svM2 / (vbL * 1e-3)) * Math.pow(c / (2 * Math.PI * fbTarget), 2);
      const lPhysMm = lEffM * 1000 - k * dMm;
      const port: PortComponent = {
        id: 'p-test',
        kind: 'port',
        label: 'Test port',
        face: 'back',
        uMm: 0,
        vMm: 0,
        innerDiaMm: dMm,
        wallThicknessMm: 4,
        lengthMm: lPhysMm,
        endCorrection: 'one-flange',
        customK: k,
        solverMode: 'length-to-fb',
        targetFbHz: fbTarget,
      };
      const driveVrms = 4;
      const res = simulateReflex(driver, vbL, port, ql, driveVrms, [driver.fsHz, fbTarget], c);
      const fb = res.fbHz!;
      expect(fb).toBeCloseTo(fbTarget, 3);
      const h = fb / driver.fsHz;
      const alpha = driver.vasL / vbL;
      const a0 = h * h;
      const a1 = (h * h) / driver.qts + h / ql;
      const a2 = 1 + alpha + h * h + h / (driver.qts * ql);
      const a3 = 1 / driver.qts + h / ql;

      // Exact polynomial reference at f = Fs (r=1) and f = Fb (r=h)
      const evalExactMag = (f: number) => {
        const r = f / driver.fsHz;
        const re = r ** 4 - a2 * r ** 2 + a0;
        const im = -a3 * r ** 3 + a1 * r;
        const den = Math.hypot(re, im);
        return { den, g: r ** 4 / den };
      };

      const atFs = evalExactMag(driver.fsHz);
      const atFb = evalExactMag(fb);
      expect(Math.pow(10, res.points[0].splDb / 20)).toBeCloseTo(atFs.g, 5);
      expect(Math.pow(10, res.points[1].splDb / 20)).toBeCloseTo(atFb.g, 5);

      const electro = deriveDriverElectromechanical(driver, c)!;
      const force = (electro.bl * driveVrms * Math.SQRT2) / driver.reOhm!;
      const xRef = force / (Math.pow(2 * Math.PI * driver.fsHz, 2) * electro.mms);
      const expectedConeAtFbMm = (xRef * (h * h / ql) / atFb.den) * 1000;
      const expectedPortVelAtFb = (h * h * electro.sdM2 * 2 * Math.PI * fb * xRef) / atFb.den / svM2;
      expect(res.points[1].coneExcursionMm!).toBeCloseTo(expectedConeAtFbMm, 5);
      expect(res.points[1].coneExcursionMm!).toBeLessThan(res.points[0].coneExcursionMm!); // dip near Fb
      expect(res.points[1].portAirVelocityMs!).toBeCloseTo(expectedPortVelAtFb, 5);
    }
  });

  it('keeps portSolver strictly as a proposal without mutating volumes, reflex, or blueprints', () => {
    const project = createMonitor525Reflex();
    const port = project.components.find((c): c is PortComponent => c.kind === 'port')!;
    port.lengthMm = 120;
    port.solverMode = 'fb-to-length';
    port.targetFbHz = 62; // clearly shorter than 120 mm

    const analysis = analyzeProject(project);
    const expectedVol = calculateVolumes(project);
    expect(analysis.portSolver?.status).toBe('ok');
    expect(analysis.portSolver?.portId).toBe(port.id);
    expect(analysis.portSolver?.solvedLengthMm).not.toBeCloseTo(120, 0);
    expect(analysis.volumes.physicalNetL).toBeCloseTo(expectedVol.physicalNetL, 6);
    const expectedFb = computeHelmholtzFbHz(
      expectedVol.effectiveAcousticL,
      port.innerDiaMm,
      120,
      0.732,
      project.acoustics.speedOfSoundMs
    )!;
    expect(analysis.reflex?.fbHz).toBeCloseTo(expectedFb, 4);
    expect(analysis.acousticsUnavailableReason).toBeNull();
  });

  it('returns sealed=null and reflex=null when net volume is non-positive or cabinet is invalid', () => {
    const project = createMonitor525Reflex();
    project.cabinet.widthMm = 60;
    project.cabinet.heightMm = 80;
    project.cabinet.depthMm = 60;
    const analysis = analyzeProject(project);
    expect(analysis.sealed).toBeNull();
    expect(analysis.reflex).toBeNull();
    expect(analysis.acousticsUnavailableReason).toBeTruthy();

    const badCab = createMonitor525Reflex();
    badCab.cabinet.widthMm = 30; // <= 2*thickness
    const badAnalysis = analyzeProject(badCab);
    expect(badAnalysis.sealed).toBeNull();
    expect(badAnalysis.reflex).toBeNull();
    expect(badAnalysis.acousticsUnavailableReason).toBeTruthy();
  });

  it('validates serialized JSON strictly in deserializeProject', () => {
    const valid = createMonitor525Reflex();
    const roundtrip = deserializeProject(serializeProject(valid));
    expect(roundtrip.name).toBe(valid.name);

    expect(() => deserializeProject('{not-json')).toThrow(/JSON válido/);
    const badWidth = JSON.parse(serializeProject(valid));
    badWidth.cabinet.widthMm = -10;
    expect(() => deserializeProject(JSON.stringify(badWidth))).toThrow(/cabinet\.widthMm/);
    const badComp = JSON.parse(serializeProject(valid));
    badComp.components[0].kind = 'laser';
    expect(() => deserializeProject(JSON.stringify(badComp))).toThrow(/kind/);
    const missingU = JSON.parse(serializeProject(valid));
    delete missingU.components[0].uMm;
    expect(() => deserializeProject(JSON.stringify(missingU))).toThrow(/uMm/);
    const dupId = JSON.parse(serializeProject(valid));
    dupId.components.push({ ...dupId.components[0] });
    expect(() => deserializeProject(JSON.stringify(dupId))).toThrow(/duplicado/);
    const negPort = JSON.parse(serializeProject(valid));
    const pIdx = negPort.components.findIndex((c: { kind: string }) => c.kind === 'port');
    negPort.components[pIdx].innerDiaMm = -12;
    expect(() => deserializeProject(JSON.stringify(negPort))).toThrow(/innerDiaMm/);
    const badDriverRef = JSON.parse(serializeProject(valid));
    badDriverRef.components[0].driverId = 'does-not-exist';
    expect(() => deserializeProject(JSON.stringify(badDriverRef))).toThrow(/driverId/);
  });

  it('rejects multi-woofer simulation explicitly and returns sealed=null, reflex=null', () => {
    const project = createMonitor525Reflex();
    project.components.push({
      id: 'woofer-2',
      kind: 'woofer',
      label: 'Segundo woofer',
      face: 'front',
      uMm: 0,
      vMm: -110,
      driverId: 'dayton-dsa135-8',
      flushMount: false,
    });
    const analysis = analyzeProject(project);
    expect(analysis.issues.some((i) => i.code === 'multi-woofer-unsupported' && i.severity === 'error')).toBe(true);
    expect(analysis.sealed).toBeNull();
    expect(analysis.reflex).toBeNull();
    expect(analysis.acousticsUnavailableReason).toBeTruthy();
  });

  it('reports woofer-only crossover mode with no fake tweeter and null crossover when no drivers exist', () => {
    const project = createMonitor525Reflex();
    project.components = project.components.filter((c) => c.kind !== 'tweeter');
    const wooferOnly = analyzeProject(project);
    expect(wooferOnly.crossover).not.toBeNull();
    expect(wooferOnly.crossover!.mode).toBe('woofer-only');
    // At 15 kHz, woofer LP is heavily attenuated and no fake 90 dB tweeter boosts the sum
    const hiPt = wooferOnly.crossover!.points[wooferOnly.crossover!.points.length - 1];
    expect(hiPt.sumDb).toBeLessThan(-15);

    const noDrivers = createMonitor525Reflex();
    noDrivers.components = noDrivers.components.filter((c) => c.kind !== 'woofer' && c.kind !== 'tweeter');
    expect(analyzeProject(noDrivers).crossover).toBeNull();

    // Drivers on different faces add orientation caveat
    const splitFaces = createMonitor525Reflex();
    const tw = splitFaces.components.find((c) => c.kind === 'tweeter');
    if (tw && tw.kind === 'tweeter') tw.face = 'top';
    expect(analyzeProject(splitFaces).crossover?.disclaimer).toContain('caras distintas');
  });

  it('returns 0 (not null) excursion and port velocity when driveVrms is 0', () => {
    const project = createMonitor525Reflex();
    project.acoustics.driveMode = 'vrms';
    project.acoustics.driveVrms = 0;
    const reflexAnalysis = analyzeProject(project);
    expect(reflexAnalysis.reflex?.maxExcursionMm).toBe(0);
    expect(reflexAnalysis.reflex?.maxPortVelocityMs).toBe(0);

    const sealed = simulateSealed(DEFAULT_DRIVERS[0], 10, 0, generateLogFrequencies(20, 200, 40));
    expect(sealed.maxExcursionMm).toBe(0);
  });

  it('overrides only the target port ID inside calculateVolumes', () => {
    const project = createMonitor525Reflex();
    project.components.push({
      id: 'port-2',
      kind: 'port',
      label: 'Puerto secundario',
      face: 'left',
      uMm: 0,
      vMm: 0,
      innerDiaMm: 40,
      wallThicknessMm: 4,
      lengthMm: 90,
      endCorrection: 'one-flange',
      customK: 0.732,
      solverMode: 'length-to-fb',
      targetFbHz: 60,
    });
    const base = calculateVolumes(project);
    const targeted = calculateVolumes(project, { portId: 'port-2', lengthMm: 140 });
    const port1Base = base.displacements.find((d) => d.componentId === 'port-1')!.volumeL;
    const port1After = targeted.displacements.find((d) => d.componentId === 'port-1')!.volumeL;
    const port2Base = base.displacements.find((d) => d.componentId === 'port-2')!.volumeL;
    const port2After = targeted.displacements.find((d) => d.componentId === 'port-2')!.volumeL;
    expect(port1After).toBeCloseTo(port1Base, 6);
    expect(port2After).toBeGreaterThan(port2Base);
  });

  it('detects axial mode coincidences in a cubic cabinet', () => {
    const project = createMonitor525Reflex();
    project.cabinet.widthMm = 236;
    project.cabinet.heightMm = 236;
    project.cabinet.depthMm = 236;
    const modes = computeAxialModes(project.cabinet, 343);
    expect(modes.modes.length).toBe(9);
    expect(modes.coincidences.length).toBeGreaterThan(0);
  });
});
