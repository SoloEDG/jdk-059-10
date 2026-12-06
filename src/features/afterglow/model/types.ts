export type ClothId = 'A' | 'B';
export type OrderMode = 'legacy-first' | 'second-first';
export type GuardKind = 'false-stroke' | 'seam' | 'legacy-risk';

export type Point = { x: number; y: number };

export type BoardSegment = {
  id: string;
  label: string;
  cloth: ClothId;
  glyph: string;
  role: string;
  paths: Point[][];
  dose: number;
  mergeSide?: ClothId;
};

export type GuardZone = {
  id: string;
  index: string;
  label: string;
  description: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: GuardKind;
};

export type CurveSample = { t: number; r: number };

export type ResidualCurve = {
  id: string;
  code: string;
  name: string;
  intensity: number;
  direction: number;
  measuredAt: string;
  operator: string;
  batch: string;
  source: 'seed' | 'custom';
  tauSlow: number;
  samples: CurveSample[];
  note: string;
};

export type TransitionRule = {
  id: 'scene-1' | 'scene-2';
  name: string;
  short: string;
  min: number;
  max: number;
  actual: number;
  unit: 's';
  note: string;
};

export type CleanRecord = {
  id: string;
  method: string;
  cleanedAt: string;
  effectiveAt: string;
  delaySec: number;
  effectiveAge: number;
  cloths: ClothId[];
};

export type IlluminationEvent = {
  id: string;
  timeLabel: string;
  relativeSec: number;
  kind: 'project' | 'clean' | 'inherit' | 'session';
  title: string;
  round?: 'first' | 'second' | 'rehearsal';
  text?: string;
  intensity?: number;
  direction?: number;
  cloths?: ClothId[];
  detail?: string;
  clean?: CleanRecord;
};

export type ScenarioConfig = {
  order: OrderMode;
  gap: number;
  probe: number;
  intensity: number;
  direction: number;
  gainA: number;
  gainB: number;
  registerOffsetMm: number;
  showResidual: boolean;
  showNew: boolean;
  showGuards: boolean;
  showMerge: boolean;
};

export type SessionRecord = {
  id: string;
  title: string;
  dateLabel: string;
  kind: 'morning' | 'rehearsal' | 'archive' | 'next';
  summary: string;
  config: ScenarioConfig;
  rules: TransitionRule[];
  events: IlluminationEvent[];
  clean?: CleanRecord | null;
  inheritedCleaning?: CleanRecord | null;
  createdAt: number;
};

export type SegmentContribution = {
  segment: BoardSegment;
  value: number;
  opticalKind: 'residual' | 'active' | 'cleaned';
  status: 'visible' | 'sub-threshold' | 'lost' | 'active' | 'cleaned';
  survivalEnd: number;
  windowEnd: number;
};

export type MergeAnalysis = {
  age: number;
  inheritedIds: [string, string];
  a: SegmentContribution;
  b: SegmentContribution;
  alignment: number;
  alignmentErrorMm: number;
  shearMm: number;
  score: number;
  readable: boolean;
  mergeEndRaw: number;
  mergeEnd: number;
  operationalStart: number;
  operationalEnd: number;
  operationalDuration: number;
  longestWindow: { start: number; end: number; duration: number };
  verdict: string;
};

export type ScenarioAnalysis = {
  age: number;
  contributions: SegmentContribution[];
  merge: MergeAnalysis;
  rule1Status: 'ok' | 'low' | 'high';
  rule2Status: 'ok' | 'low' | 'high';
};
