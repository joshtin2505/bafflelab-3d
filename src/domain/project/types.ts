export const SCHEMA_VERSION = 1;

export type CabinetFace = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';
export type EnclosureType = 'reflex' | 'sealed';
export type FinishType = 'mdf' | 'birch' | 'studio-black';
export type DampingLevel = 'none' | 'light' | 'medium' | 'heavy';
export type EndCorrectionPreset = 'free-free' | 'one-flange' | 'two-flanges' | 'custom';
export type CrossoverTopology = 'LR2' | 'LR4' | 'BW2';

export const END_CORRECTION_K: Record<Exclude<EndCorrectionPreset, 'custom'>, number> = {
  'free-free': 0.614,
  'one-flange': 0.732,
  'two-flanges': 0.85,
};

export const DAMPING_FACTOR: Record<DampingLevel, number> = {
  none: 1.0,
  light: 1.06,
  medium: 1.12,
  heavy: 1.18,
};

export interface DriverSpec {
  id: string;
  name: string;
  manufacturer: string;
  role: 'woofer' | 'tweeter';
  nominalSizeIn: number;
  fsHz: number;
  qts: number;
  qes: number;
  qms: number;
  vasL: number;
  sdCm2: number | null;
  xmaxMm: number | null;
  reOhm: number | null;
  rNomOhm: number;
  sensitivityDb: number;
  outerDiaMm: number;
  cutoutDiaMm: number;
  recessDiaMm: number;
  recessDepthMm: number;
  mountingDepthMm: number;
  magnetDiaMm: number;
  displacementL: number;
}

export interface CabinetSpec {
  widthMm: number;
  heightMm: number;
  depthMm: number;
  thicknessMm: number;
  chamferMm: number;
  enclosureType: EnclosureType;
  finish: FinishType;
  damping: DampingLevel;
  minEdgeMarginMm: number;
}

export interface DriverComponent {
  id: string;
  kind: 'woofer' | 'tweeter';
  label: string;
  face: CabinetFace;
  uMm: number;
  vMm: number;
  driverId: string;
  flushMount: boolean;
}

export interface PortComponent {
  id: string;
  kind: 'port';
  label: string;
  face: CabinetFace;
  uMm: number;
  vMm: number;
  innerDiaMm: number;
  wallThicknessMm: number;
  lengthMm: number;
  endCorrection: EndCorrectionPreset;
  customK: number;
  solverMode: 'length-to-fb' | 'fb-to-length';
  targetFbHz: number;
}

export interface BraceComponent {
  id: string;
  kind: 'brace';
  label: string;
  orientation: 'horizontal' | 'vertical';
  offsetMm: number;
  thicknessMm: number;
  rimWidthMm: number;
}

export interface DspBoardComponent {
  id: string;
  kind: 'dspBoard';
  label: string;
  face: CabinetFace;
  uMm: number;
  vMm: number;
  widthMm: number;
  heightMm: number;
  depthMm: number;
}

export interface TerminalComponent {
  id: string;
  kind: 'terminal';
  label: string;
  face: CabinetFace;
  uMm: number;
  vMm: number;
  outerDiaMm: number;
  cutoutDiaMm: number;
  depthMm: number;
}

export type CabinetComponent =
  | DriverComponent
  | PortComponent
  | BraceComponent
  | DspBoardComponent
  | TerminalComponent;

export interface CrossoverSettings {
  topology: CrossoverTopology;
  fcHz: number;
  tweeterTrimDb: number;
  tweeterPolarity: 1 | -1;
  bscGainDb: number;
  bscFreqHz: number;
  zOffsetMm: number;
  listeningDistanceM: number;
  dspDelayMs: number;
  hybridWithBoxBass: boolean;
}

export interface AcousticSettings {
  driveMode: 'vrms' | 'power';
  driveVrms: number;
  referencePowerW: number;
  boxLossQL: number;
  speedOfSoundMs: number;
  crossover: CrossoverSettings;
}

export interface SpeakerProject {
  schemaVersion: number;
  name: string;
  cabinet: CabinetSpec;
  drivers: DriverSpec[];
  components: CabinetComponent[];
  acoustics: AcousticSettings;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  componentIds?: string[];
}
