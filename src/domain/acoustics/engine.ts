import { DriverSpec, PortComponent, SpeakerProject, ValidationIssue } from '../project/types.ts';
import { validateProject } from '../project/validation.ts';
import { CollisionReport, detectCollisions } from '../geometry/collisions.ts';
import { VolumeBreakdown, calculateVolumes } from '../geometry/volumes.ts';
import { generateLogFrequencies } from './complex.ts';
import { SealedResult, simulateSealed } from './sealed.ts';
import { PortSolverResult, ReflexResult, simulateReflex, solvePortLengthForTargetFb } from './reflex.ts';
import { CrossoverResult, simulateCrossover } from './crossover.ts';
import { ModesResult, computeAxialModes } from './modes.ts';

export interface AcousticsAnalysis {
  issues: ValidationIssue[];
  collisions: CollisionReport;
  volumes: VolumeBreakdown;
  effectiveDriveVrms: number;
  sealed: SealedResult | null;
  reflex: ReflexResult | null;
  acousticsUnavailableReason: string | null;
  portSolver: PortSolverResult | null;
  crossover: CrossoverResult | null;
  modes: ModesResult;
  woofer: DriverSpec | null;
  tweeter: DriverSpec | null;
  primaryPort: PortComponent | null;
}

export function analyzeProject(project: SpeakerProject): AcousticsAnalysis {
  const projectIssues = validateProject(project);
  const collisions = detectCollisions(project);

  const wooferComp = project.components.find((c) => c.kind === 'woofer');
  const tweeterComp = project.components.find((c) => c.kind === 'tweeter');
  const primaryPort = (project.components.find((c) => c.kind === 'port') as PortComponent | undefined) ?? null;

  const woofer =
    wooferComp && wooferComp.kind === 'woofer'
      ? project.drivers.find((d) => d.id === wooferComp.driverId) ?? null
      : null;
  const tweeter =
    tweeterComp && tweeterComp.kind === 'tweeter'
      ? project.drivers.find((d) => d.id === tweeterComp.driverId) ?? null
      : null;

  const rNom = woofer?.rNomOhm ?? 8;
  const effectiveDriveVrms =
    project.acoustics.driveMode === 'power'
      ? Math.sqrt(Math.max(0, project.acoustics.referencePowerW) * rNom)
      : Math.max(0, project.acoustics.driveVrms);

  // portSolver is strictly a proposal: volumes, collisions, 3D, and blueprints
  // always reflect the actual physical port.lengthMm until the user applies it.
  const volumes = calculateVolumes(project);
  let portSolver: PortSolverResult | null = null;
  if (
    project.cabinet.enclosureType === 'reflex' &&
    primaryPort &&
    primaryPort.solverMode === 'fb-to-length'
  ) {
    portSolver = solvePortLengthForTargetFb(project, primaryPort, primaryPort.targetFbHz);
  }

  const bassFreqs = generateLogFrequencies(20, 300, 140);
  const fullFreqs = generateLogFrequencies(20, 20000, 200);

  const blockingCodes = new Set([
    'invalid-thickness',
    'invalid-width',
    'invalid-height',
    'invalid-depth',
    'driver-not-found',
    'invalid-ts',
    'multi-woofer-unsupported',
  ]);
  const blockingIssue = projectIssues.find((i) => blockingCodes.has(i.code));

  let acousticsUnavailableReason: string | null = null;
  if (blockingIssue) {
    acousticsUnavailableReason = blockingIssue.message;
  } else if (!woofer) {
    acousticsUnavailableReason =
      'No hay woofer asignado; la simulación de bajas frecuencias no está disponible.';
  } else if (volumes.physicalNetL <= 0) {
    acousticsUnavailableReason = `El volumen físico neto es ${volumes.physicalNetL.toFixed(2)} L (no positivo). Agranda la caja o quita componentes internos.`;
  }

  const canSimulateBass = acousticsUnavailableReason === null && woofer !== null;

  const sealed =
    canSimulateBass && project.cabinet.enclosureType === 'sealed'
      ? simulateSealed(
          woofer,
          volumes.effectiveAcousticL,
          effectiveDriveVrms,
          bassFreqs,
          project.acoustics.speedOfSoundMs
        )
      : null;

  const reflex =
    canSimulateBass && project.cabinet.enclosureType === 'reflex'
      ? simulateReflex(
          woofer,
          volumes.effectiveAcousticL,
          primaryPort,
          project.acoustics.boxLossQL,
          effectiveDriveVrms,
          bassFreqs,
          project.acoustics.speedOfSoundMs,
          portSolver
        )
      : null;

  const activeBoxTransfer = sealed ? sealed.transferAt : reflex ? reflex.transferAt : null;
  const hasWoofer = woofer !== null;
  const hasTweeter = tweeter !== null;
  const sameFace =
    hasWoofer &&
    hasTweeter &&
    wooferComp?.kind === 'woofer' &&
    tweeterComp?.kind === 'tweeter'
      ? wooferComp.face === tweeterComp.face
      : true;

  const crossover =
    hasWoofer || hasTweeter
      ? simulateCrossover(
          project.acoustics.crossover,
          project.cabinet.widthMm,
          project.cabinet.chamferMm,
          woofer?.sensitivityDb ?? 0,
          tweeter?.sensitivityDb ?? 0,
          fullFreqs,
          activeBoxTransfer,
          project.acoustics.speedOfSoundMs,
          { hasWoofer, hasTweeter, sameFace }
        )
      : null;

  const modes = computeAxialModes(project.cabinet, project.acoustics.speedOfSoundMs);

  const acousticIssues: ValidationIssue[] = [];
  if (volumes.physicalNetL <= 0) {
    acousticIssues.push({
      id: 'vol-non-positive',
      severity: 'error',
      code: 'non-positive-volume',
      message: `El volumen físico neto es ${volumes.physicalNetL.toFixed(2)} L (no positivo). Agranda la caja o quita componentes internos.`,
    });
  }
  if (portSolver && portSolver.status !== 'ok') {
    acousticIssues.push({
      id: 'port-solver-fail',
      severity: 'warning',
      code: 'port-solver',
      message: portSolver.reason,
      componentIds: primaryPort ? [primaryPort.id] : undefined,
    });
  }
  if (sealed?.excursionExceedsXmax) {
    acousticIssues.push({
      id: 'sealed-xmax',
      severity: 'warning',
      code: 'xmax-exceeded',
      message: `Excursión lineal estimada (${sealed.maxExcursionMm?.toFixed(1)} mm pico) supera Xmax (${sealed.xmaxMm?.toFixed(1)} mm) a ${effectiveDriveVrms.toFixed(1)} Vrms.`,
    });
  }
  if (reflex?.excursionExceedsXmax) {
    acousticIssues.push({
      id: 'reflex-xmax',
      severity: 'warning',
      code: 'xmax-exceeded',
      message: `Excursión lineal estimada (${reflex.maxExcursionMm?.toFixed(1)} mm pico) supera Xmax (${reflex.xmaxMm?.toFixed(1)} mm) bajo Fb a ${effectiveDriveVrms.toFixed(1)} Vrms.`,
    });
  }
  if (reflex?.portVelocityWarning) {
    acousticIssues.push({
      id: 'reflex-port-vel',
      severity: 'warning',
      code: 'port-velocity',
      message: `Velocidad pico estimada en el puerto (${reflex.maxPortVelocityMs?.toFixed(1)} m/s) supera 17 m/s; riesgo de soplado.`,
      componentIds: primaryPort ? [primaryPort.id] : undefined,
    });
  }

  return {
    issues: [...projectIssues, ...collisions.issues, ...acousticIssues],
    collisions,
    volumes,
    effectiveDriveVrms,
    sealed,
    reflex,
    acousticsUnavailableReason,
    portSolver,
    crossover,
    modes,
    woofer,
    tweeter,
    primaryPort,
  };
}
