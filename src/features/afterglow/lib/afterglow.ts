import type {
  ClothId,
  MergeAnalysis,
  ResidualCurve,
  ScenarioAnalysis,
  ScenarioConfig,
  SegmentContribution,
  TransitionRule,
  BoardSegment,
} from '../model/types';

export const DETECTION_LIMIT = 0.12;
export const REUSE_FLOOR = 0.055;
export const MERGE_READABLE = 0.68;
export const TIME_MAX = 180;

export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

export const CURVE_TIMES = [0, 1, 3, 5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 180];

export function tauFor(intensity: number, direction: number): number {
  return 38 * (0.72 + 0.28 * clamp(intensity, 0, 1.2)) * (1 - Math.abs(direction) * 0.0042);
}

export function decayEnvelope(age: number, tauSlow: number): number {
  return 0.18 * Math.exp(-age / 3.6) + 0.82 * Math.exp(-age / tauSlow);
}

/**
 * Calibrated afterglow model. The six archived curves are sampled from this
 * empirical fit, with deterministic measurement noise in createMeasuredCurve.
 * r is normalized camera-visible residual luminance.
 */
export function residualValue(options: {
  age: number;
  intensity: number;
  direction: number;
  cloth?: ClothId;
  distribution?: number;
  gain?: number;
  dose?: number;
}): number {
  const {
    age,
    intensity,
    direction,
    cloth = 'A',
    distribution,
    gain = 1,
    dose = 1,
  } = options;
  const directionClamped = clamp(direction, -70, 70);
  const initial = clamp(0.08 + 0.9 * intensity, 0, 1);
  const tau = tauFor(intensity, directionClamped);
  const side = Math.sin((directionClamped * Math.PI) / 180);
  const sideFactor = distribution ?? (cloth === 'A' ? 1 + 0.42 * side : 1 - 0.42 * side);
  const oblique = 1 - 0.08 * (1 - Math.cos((directionClamped * Math.PI) / 180));
  return clamp(initial * decayEnvelope(age, tau) * sideFactor * oblique * gain * dose, 0, 1);
}

function deterministicNoise(seed: number, index: number): number {
  const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  const fraction = x - Math.floor(x);
  return (fraction - 0.5) * 0.014;
}

export function createMeasuredCurve(input: {
  id: string;
  code: string;
  name: string;
  intensity: number;
  direction: number;
  measuredAt: string;
  operator: string;
  batch: string;
  note: string;
  source?: 'seed' | 'custom';
}): ResidualCurve {
  const seed = input.intensity * 100 + input.direction * 7 + input.name.length;
  const samples = CURVE_TIMES.map((t, index) => {
    const measured = residualValue({
      age: t,
      intensity: input.intensity,
      direction: input.direction,
      distribution: 1,
      dose: 1,
    });
    return { t, r: Math.round(clamp(measured + deterministicNoise(seed, index), 0, 1) * 1000) / 1000 };
  });
  return {
    ...input,
    source: input.source ?? 'custom',
    tauSlow: Math.round(tauFor(input.intensity, input.direction) * 10) / 10,
    samples,
  };
}

export function curveAt(curve: ResidualCurve, time: number): number {
  const samples = curve.samples;
  if (time <= samples[0].t) return samples[0].r;
  const last = samples[samples.length - 1];
  if (time >= last.t) return last.r;
  for (let i = 1; i < samples.length; i += 1) {
    const right = samples[i];
    const left = samples[i - 1];
    if (time <= right.t) {
      const ratio = (time - left.t) / (right.t - left.t);
      return left.r + (right.r - left.r) * ratio;
    }
  }
  return last.r;
}

export function directionShearMm(direction: number): number {
  return Math.abs(direction) * 0.17;
}

export function alignmentQuality(errorMm: number): number {
  return clamp(1 - errorMm / 12, 0.08, 1);
}

export function mergeReadability(a: number, b: number, alignment: number): number {
  const qa = clamp(a / DETECTION_LIMIT, 0, 1);
  const qb = clamp(b / DETECTION_LIMIT, 0, 1);
  const shapeEvidence = 0.5 * qa + 0.5 * qb;
  const closureEvidence = clamp((a + b) / (2 * DETECTION_LIMIT), 0, 1);
  const evidence = 0.58 * shapeEvidence + 0.42 * closureEvidence;
  return clamp(evidence * (0.35 + 0.65 * alignment), 0, 1);
}

export function findEnd(predicate: (time: number) => boolean, max = TIME_MAX, step = 0.25): number {
  let end = 0;
  for (let time = 0; time <= max + 0.001; time += step) {
    if (predicate(time)) end = time;
    else if (end > 0) break;
  }
  return Math.round(end * 100) / 100;
}

const LEGACY_FIRST_IDS = ['h-a', 'h-b', 'ri-frame', 'ri-mid'] as const;
const SECOND_FIRST_IDS = ['ren-l', 'ren-r', 'xing-left', 'xing-right'] as const;
const MERGE_PAIR: Record<ScenarioConfig['order'], [string, string]> = {
  'legacy-first': ['h-a', 'h-b'],
  'second-first': ['ren-l', 'ren-r'],
};

export function inheritedIdsFor(order: ScenarioConfig['order']): string[] {
  return order === 'legacy-first' ? [...LEGACY_FIRST_IDS] : [...SECOND_FIRST_IDS];
}

function activeDirectValue(segment: BoardSegment, config: ScenarioConfig): number {
  const gain = segment.cloth === 'A' ? config.gainA : config.gainB;
  return clamp((0.35 + 0.65 * config.intensity) * segment.dose * (0.86 + 0.14 * gain), 0, 1);
}

function contributionFor(
  segment: BoardSegment,
  config: ScenarioConfig,
  age: number,
  inherited: boolean,
  cleanAge: number | null,
): SegmentContribution {
  const cleaned = cleanAge !== null && age >= cleanAge && inherited;
  const gain = segment.cloth === 'A' ? config.gainA : config.gainB;
  let value: number;
  let opticalKind: SegmentContribution['opticalKind'];
  if (!inherited) {
    value = activeDirectValue(segment, config);
    opticalKind = 'active';
  } else if (cleaned) {
    value = 0.012;
    opticalKind = 'cleaned';
  } else {
    value = residualValue({
      age,
      intensity: config.intensity,
      direction: config.direction,
      cloth: segment.cloth,
      gain,
      dose: segment.dose,
    });
    opticalKind = 'residual';
  }

  const survivalEnd = inherited && !cleaned
    ? findEnd((t) => residualValue({
        age: t,
        intensity: config.intensity,
        direction: config.direction,
        cloth: segment.cloth,
        gain,
        dose: segment.dose,
      }) >= DETECTION_LIMIT)
    : value >= DETECTION_LIMIT
      ? TIME_MAX
      : 0;
  const windowEnd = inherited && !cleaned
    ? findEnd((t) => residualValue({
        age: t,
        intensity: config.intensity,
        direction: config.direction,
        cloth: segment.cloth,
        gain,
        dose: segment.dose,
      }) >= REUSE_FLOOR)
    : 0;

  const status: SegmentContribution['status'] = opticalKind === 'active'
    ? 'active'
    : opticalKind === 'cleaned'
      ? 'cleaned'
      : value >= DETECTION_LIMIT
        ? 'visible'
        : value >= REUSE_FLOOR
          ? 'sub-threshold'
          : 'lost';

  return { segment, value, opticalKind, status, survivalEnd, windowEnd };
}

function ruleStatus(rule: TransitionRule | undefined, value: number): ScenarioAnalysis['rule1Status'] {
  if (!rule) return 'ok';
  if (value < rule.min) return 'low';
  if (value > rule.max) return 'high';
  return 'ok';
}

export function analyzeScenario(
  config: ScenarioConfig,
  segments: BoardSegment[],
  rules: TransitionRule[] = [],
  cleanAge: number | null = null,
): ScenarioAnalysis {
  const age = Math.round((config.gap + config.probe) * 100) / 100;
  const inheritedIds = inheritedIdsFor(config.order);
  const contributions = segments.map((segment) =>
    contributionFor(segment, config, age, inheritedIds.includes(segment.id), cleanAge),
  );
  const byId = new Map(contributions.map((item) => [item.segment.id, item]));
  const [idA, idB] = MERGE_PAIR[config.order];
  const a = byId.get(idA)!;
  const b = byId.get(idB)!;

  const shearMm = directionShearMm(config.direction);
  // The slider records the measured registration error of the two cloth pieces.
  // Directional phase shear is reported separately and also shifts the board
  // preview; the archived R-07/R-08 trials carry their own measured errors.
  const alignmentErrorMm = config.registerOffsetMm;
  const alignment = alignmentQuality(alignmentErrorMm);
  const score = mergeReadability(a.value, b.value, alignment);
  const readable = score >= MERGE_READABLE;

  const mergeEndRaw = findEnd((time) => {
    const va = residualValue({
      age: time,
      intensity: config.intensity,
      direction: config.direction,
      cloth: a.segment.cloth,
      gain: a.segment.cloth === 'A' ? config.gainA : config.gainB,
      dose: a.segment.dose,
    });
    const vb = residualValue({
      age: time,
      intensity: config.intensity,
      direction: config.direction,
      cloth: b.segment.cloth,
      gain: b.segment.cloth === 'A' ? config.gainA : config.gainB,
      dose: b.segment.dose,
    });
    return mergeReadability(va, vb, alignment) >= MERGE_READABLE;
  });
  const mergeEnd = cleanAge === null ? mergeEndRaw : Math.min(mergeEndRaw, cleanAge);
  const operationalStart = config.gap;
  const operationalEnd = mergeEnd;
  const operationalDuration = Math.max(0, Math.round((operationalEnd - operationalStart) * 10) / 10);

  let verdict: string;
  if (!readable && alignment < 0.55) {
    verdict = '方向剪切或布幅对齐误差过大，两段残影不能稳定合字';
  } else if (!readable) {
    verdict = '至少一段余光低于跨片证据下限，合字不成立';
  } else if (operationalDuration <= 0) {
    verdict = '合字窗已在第二条到场前关闭，当前留空不可复用';
  } else {
    verdict = '两段残影对齐后，可与新「人」合成可读的「大」（仅作条件解读）';
  }

  const merge: MergeAnalysis = {
    age,
    inheritedIds: [idA, idB],
    a,
    b,
    alignment: Math.round(alignment * 1000) / 1000,
    alignmentErrorMm,
    shearMm: Math.round(shearMm * 10) / 10,
    score: Math.round(score * 1000) / 1000,
    readable,
    mergeEndRaw,
    mergeEnd: Math.round(mergeEnd * 10) / 10,
    operationalStart,
    operationalEnd: Math.round(operationalEnd * 10) / 10,
    operationalDuration,
    longestWindow: { start: 0, end: Math.round(mergeEnd * 10) / 10, duration: Math.round(mergeEnd * 10) / 10 },
    verdict,
  };

  const rule1 = rules.find((rule) => rule.id === 'scene-1');
  const rule2 = rules.find((rule) => rule.id === 'scene-2');
  return {
    age,
    contributions,
    merge,
    rule1Status: ruleStatus(rule1, config.gap),
    rule2Status: ruleStatus(rule2, rule2?.actual ?? config.probe),
  };
}

export function segmentSeries(segment: BoardSegment, config: ScenarioConfig, step = 2): { t: number; v: number }[] {
  return Array.from({ length: Math.floor(TIME_MAX / step) + 1 }, (_, index) => {
    const t = index * step;
    return {
      t,
      v: residualValue({
        age: t,
        intensity: config.intensity,
        direction: config.direction,
        cloth: segment.cloth,
        gain: segment.cloth === 'A' ? config.gainA : config.gainB,
        dose: segment.dose,
      }),
    };
  });
}

export function formatSeconds(value: number): string {
  return `${value.toFixed(1)}s`;
}

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
