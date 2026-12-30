import { SCHEMA_VERSION, SpeakerProject } from './types.ts';

export const STORAGE_KEY = 'bafflelab-3d.project.v1';

export function serializeProject(project: SpeakerProject): string {
  return JSON.stringify(project, null, 2);
}

const VALID_ENCLOSURE = new Set(['reflex', 'sealed']);
const VALID_FINISH = new Set(['mdf', 'birch', 'studio-black']);
const VALID_DAMPING = new Set(['none', 'light', 'medium', 'heavy']);
const VALID_COMPONENT_KIND = new Set(['woofer', 'tweeter', 'port', 'brace', 'dspBoard', 'terminal']);
const VALID_FACE = new Set(['front', 'back', 'left', 'right', 'top', 'bottom']);
const VALID_END_CORRECTION = new Set(['free-free', 'one-flange', 'two-flanges', 'custom']);
const VALID_TOPOLOGY = new Set(['LR2', 'LR4', 'BW2']);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isPositiveNumber(v: unknown): v is number {
  return isFiniteNumber(v) && v > 0;
}

function isNullablePositive(v: unknown): boolean {
  return v === null || isPositiveNumber(v);
}

export function deserializeProject(raw: string): SpeakerProject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('El archivo no contiene un proyecto JSON válido.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(
      `Versión de esquema no compatible (${String(obj.schemaVersion)}). Se esperaba v${SCHEMA_VERSION}.`
    );
  }
  if (typeof obj.name !== 'string') {
    throw new Error('El proyecto debe incluir un nombre de texto válido.');
  }
  if (
    typeof obj.cabinet !== 'object' ||
    obj.cabinet === null ||
    !Array.isArray(obj.drivers) ||
    !Array.isArray(obj.components) ||
    typeof obj.acoustics !== 'object' ||
    obj.acoustics === null
  ) {
    throw new Error('Faltan secciones requeridas en el proyecto (cabinet, drivers, components o acoustics).');
  }

  const cab = obj.cabinet as Record<string, unknown>;
  for (const key of ['widthMm', 'heightMm', 'depthMm', 'thicknessMm'] as const) {
    if (!isPositiveNumber(cab[key])) {
      throw new Error(`El campo cabinet.${key} debe ser un número finito positivo.`);
    }
  }
  if (!isFiniteNumber(cab.chamferMm) || cab.chamferMm < 0) {
    throw new Error('El campo cabinet.chamferMm debe ser un número finito no negativo.');
  }
  if (!isFiniteNumber(cab.minEdgeMarginMm) || cab.minEdgeMarginMm < 0) {
    throw new Error('El campo cabinet.minEdgeMarginMm debe ser un número finito no negativo.');
  }
  if (typeof cab.enclosureType !== 'string' || !VALID_ENCLOSURE.has(cab.enclosureType)) {
    throw new Error(`Tipo de caja inválido (${String(cab.enclosureType)}).`);
  }
  if (typeof cab.finish !== 'string' || !VALID_FINISH.has(cab.finish)) {
    throw new Error(`Acabado inválido (${String(cab.finish)}).`);
  }
  if (typeof cab.damping !== 'string' || !VALID_DAMPING.has(cab.damping)) {
    throw new Error(`Nivel de absorbente inválido (${String(cab.damping)}).`);
  }

  const seenDriverIds = new Set<string>();
  for (let i = 0; i < obj.drivers.length; i++) {
    const d = obj.drivers[i];
    if (typeof d !== 'object' || d === null) {
      throw new Error(`El driver en posición ${i} no es un objeto válido.`);
    }
    const rec = d as Record<string, unknown>;
    if (typeof rec.id !== 'string' || rec.id.length === 0 || typeof rec.name !== 'string') {
      throw new Error(`El driver en posición ${i} debe tener id y name de texto.`);
    }
    if (seenDriverIds.has(rec.id)) {
      throw new Error(`ID de driver duplicado ("${rec.id}").`);
    }
    seenDriverIds.add(rec.id);
    if (rec.role !== 'woofer' && rec.role !== 'tweeter') {
      throw new Error(`El driver "${rec.name}" tiene un role inválido.`);
    }
    for (const key of [
      'fsHz',
      'qts',
      'qes',
      'qms',
      'vasL',
      'rNomOhm',
      'sensitivityDb',
      'outerDiaMm',
      'cutoutDiaMm',
      'recessDiaMm',
      'recessDepthMm',
      'mountingDepthMm',
      'magnetDiaMm',
      'displacementL',
    ] as const) {
      if (!isFiniteNumber(rec[key])) {
        throw new Error(`El driver "${rec.name}" tiene ${key} inválido o faltante.`);
      }
    }
    for (const optKey of ['sdCm2', 'xmaxMm', 'reOhm'] as const) {
      if (rec[optKey] !== undefined && !isNullablePositive(rec[optKey])) {
        throw new Error(`El driver "${rec.name}" tiene ${optKey} inválido (debe ser null o positivo).`);
      }
    }
  }

  const seenComponentIds = new Set<string>();
  for (let i = 0; i < obj.components.length; i++) {
    const c = obj.components[i];
    if (typeof c !== 'object' || c === null) {
      throw new Error(`El componente en posición ${i} no es un objeto válido.`);
    }
    const rec = c as Record<string, unknown>;
    if (typeof rec.id !== 'string' || rec.id.length === 0 || typeof rec.label !== 'string') {
      throw new Error(`El componente en posición ${i} debe tener id y label de texto.`);
    }
    if (seenComponentIds.has(rec.id)) {
      throw new Error(`ID de componente duplicado ("${rec.id}").`);
    }
    seenComponentIds.add(rec.id);
    if (typeof rec.kind !== 'string' || !VALID_COMPONENT_KIND.has(rec.kind)) {
      throw new Error(`El componente "${rec.label}" tiene un tipo (kind) inválido.`);
    }
    if (rec.kind !== 'brace') {
      if (typeof rec.face !== 'string' || !VALID_FACE.has(rec.face)) {
        throw new Error(`El componente "${rec.label}" tiene una cara inválida (${String(rec.face)}).`);
      }
      if (!isFiniteNumber(rec.uMm) || !isFiniteNumber(rec.vMm)) {
        throw new Error(`El componente "${rec.label}" requiere coordenadas uMm y vMm numéricas finitas.`);
      }
    }
    if (rec.kind === 'woofer' || rec.kind === 'tweeter') {
      if (typeof rec.driverId !== 'string' || !seenDriverIds.has(rec.driverId)) {
        throw new Error(`El componente "${rec.label}" referencia un driverId inexistente (${String(rec.driverId)}).`);
      }
      if (typeof rec.flushMount !== 'boolean') {
        throw new Error(`El componente "${rec.label}" requiere flushMount booleano.`);
      }
    } else if (rec.kind === 'port') {
      if (!isPositiveNumber(rec.innerDiaMm)) {
        throw new Error(`El puerto "${rec.label}" requiere innerDiaMm positivo.`);
      }
      if (!isFiniteNumber(rec.wallThicknessMm) || rec.wallThicknessMm < 0) {
        throw new Error(`El puerto "${rec.label}" requiere wallThicknessMm no negativo.`);
      }
      if (!isPositiveNumber(rec.lengthMm)) {
        throw new Error(`El puerto "${rec.label}" requiere lengthMm positivo.`);
      }
      if (typeof rec.endCorrection !== 'string' || !VALID_END_CORRECTION.has(rec.endCorrection)) {
        throw new Error(`El puerto "${rec.label}" tiene endCorrection inválido.`);
      }
      if (!isFiniteNumber(rec.customK) || !isFiniteNumber(rec.targetFbHz)) {
        throw new Error(`El puerto "${rec.label}" requiere customK y targetFbHz finitos.`);
      }
    } else if (rec.kind === 'brace') {
      if (rec.orientation !== 'horizontal' && rec.orientation !== 'vertical') {
        throw new Error(`El refuerzo "${rec.label}" tiene orientación inválida.`);
      }
      if (!isFiniteNumber(rec.offsetMm)) {
        throw new Error(`El refuerzo "${rec.label}" requiere offsetMm finito.`);
      }
      if (!isPositiveNumber(rec.thicknessMm) || !isPositiveNumber(rec.rimWidthMm)) {
        throw new Error(`El refuerzo "${rec.label}" requiere thicknessMm y rimWidthMm positivos.`);
      }
    } else if (rec.kind === 'dspBoard') {
      if (
        !isPositiveNumber(rec.widthMm) ||
        !isPositiveNumber(rec.heightMm) ||
        !isPositiveNumber(rec.depthMm)
      ) {
        throw new Error(`La placa DSP "${rec.label}" requiere widthMm, heightMm y depthMm positivos.`);
      }
    } else if (rec.kind === 'terminal') {
      if (
        !isPositiveNumber(rec.outerDiaMm) ||
        !isPositiveNumber(rec.cutoutDiaMm) ||
        !isPositiveNumber(rec.depthMm)
      ) {
        throw new Error(`La bornera "${rec.label}" requiere outerDiaMm, cutoutDiaMm y depthMm positivos.`);
      }
    }
  }

  const ac = obj.acoustics as Record<string, unknown>;
  if (!isPositiveNumber(ac.speedOfSoundMs)) {
    throw new Error('El campo acoustics.speedOfSoundMs debe ser un número finito positivo.');
  }
  if (!isFiniteNumber(ac.boxLossQL) || !isFiniteNumber(ac.driveVrms) || !isFiniteNumber(ac.referencePowerW)) {
    throw new Error('Faltan parámetros numéricos válidos en acoustics (boxLossQL, driveVrms, referencePowerW).');
  }
  if (typeof ac.crossover !== 'object' || ac.crossover === null) {
    throw new Error('Falta la sección acoustics.crossover en el proyecto.');
  }
  const xo = ac.crossover as Record<string, unknown>;
  if (typeof xo.topology !== 'string' || !VALID_TOPOLOGY.has(xo.topology)) {
    throw new Error(`Topología de crossover inválida (${String(xo.topology)}).`);
  }
  if (!isPositiveNumber(xo.fcHz)) {
    throw new Error('El campo acoustics.crossover.fcHz debe ser un número finito positivo.');
  }
  if (xo.tweeterPolarity !== 1 && xo.tweeterPolarity !== -1) {
    throw new Error('El campo acoustics.crossover.tweeterPolarity debe ser 1 o -1.');
  }
  for (const key of [
    'tweeterTrimDb',
    'bscGainDb',
    'bscFreqHz',
    'zOffsetMm',
    'listeningDistanceM',
    'dspDelayMs',
  ] as const) {
    if (!isFiniteNumber(xo[key])) {
      throw new Error(`El campo acoustics.crossover.${key} debe ser un número finito.`);
    }
  }

  return obj as unknown as SpeakerProject;
}

export function loadProjectFromStorage(): SpeakerProject | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return deserializeProject(raw);
  } catch {
    return null;
  }
}

export function saveProjectToStorage(project: SpeakerProject): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeProject(project));
  } catch {
    // Ignore storage quota issues
  }
}
