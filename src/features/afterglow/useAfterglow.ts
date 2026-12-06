import { useEffect, useMemo, useState } from 'react';
import {
  defaultConfig,
  defaultRules,
  measuredCurves,
  seedSessions,
  boardSegments,
} from './model/data';
import { analyzeScenario, createMeasuredCurve } from './lib/afterglow';
import type {
  CleanRecord,
  IlluminationEvent,
  ResidualCurve,
  ScenarioConfig,
  SessionRecord,
  TransitionRule,
} from './model/types';

const STORAGE_KEY = 'theater-afterglow-sessions-v1';
const CURVES_STORAGE_KEY = 'theater-afterglow-custom-curves-v1';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function formatFull(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function loadSessions(): SessionRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) return seedSessions;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedSessions;
    const parsed = JSON.parse(raw) as SessionRecord[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return seedSessions;
  } catch {
    return seedSessions;
  }
}

function loadCustomCurves(): ResidualCurve[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CURVES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ResidualCurve[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useAfterglow() {
  const [config, setConfig] = useState<ScenarioConfig>({ ...defaultConfig });
  const [rules, setRules] = useState<TransitionRule[]>(defaultRules.map((rule) => ({ ...rule })));
  const [customCurves, setCustomCurves] = useState<ResidualCurve[]>(loadCustomCurves);
  const [curves, setCurves] = useState<ResidualCurve[]>(() => [...measuredCurves, ...customCurves]);
  const [visibleCurveIds, setVisibleCurveIds] = useState<string[]>([
    'curve-am-092-left18',
    'curve-low-042-front',
    'curve-high-100-front',
    'curve-r08-086-right28',
  ]);
  const [sessions, setSessions] = useState<SessionRecord[]>(loadSessions);
  const [activeId, setActiveId] = useState<string>('session-am-20261206');
  const [selectedSegmentId, setSelectedSegmentId] = useState<string>('h-a');
  const [message, setMessage] = useState('已载入上午场真实照射历史、6 条实测曲线和两次换场规则。');

  const activeSession = sessions.find((session) => session.id === activeId) ?? sessions[0];
  const activeClean = activeSession?.clean ?? activeSession?.events.find((event) => event.kind === 'clean')?.clean ?? null;
  const cleanAge = activeClean?.effectiveAge ?? null;
  const analysis = useMemo(
    () => analyzeScenario(config, boardSegments, rules, cleanAge),
    [config, rules, cleanAge],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // Storage may be unavailable in private mode; the in-memory session still works.
    }
  }, [sessions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CURVES_STORAGE_KEY, JSON.stringify(customCurves));
    } catch {
      // Custom curves remain available for the current session if storage is blocked.
    }
  }, [customCurves]);

  function updateConfig(patch: Partial<ScenarioConfig>) {
    setConfig((current) => ({ ...current, ...patch }));
  }

  function resetConfig() {
    setConfig({ ...defaultConfig });
    setMessage('推演条件已重置为上午实际工况。');
  }

  function updateRule(id: TransitionRule['id'], patch: Partial<TransitionRule>) {
    setRules((current) => current.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)));
  }

  function syncFirstActual() {
    setRules((current) => current.map((rule) => (rule.id === 'scene-1' ? { ...rule, actual: Math.round(config.gap) } : rule)));
    setMessage(`第一次换场记录间隔已同步为 ${config.gap.toFixed(0)}s。`);
  }

  function toggleCurve(id: string) {
    setVisibleCurveIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function addCurve(input: { name: string; intensity: number; direction: number }) {
    const now = new Date();
    const curve = createMeasuredCurve({
      id: `curve-custom-${Date.now()}`,
      code: `UC-${String(curves.filter((item) => item.source === 'custom').length + 1).padStart(2, '0')}`,
      name: input.name,
      intensity: input.intensity,
      direction: input.direction,
      measuredAt: formatFull(now),
      operator: '现场录入',
      batch: '用户补录布面工况',
      note: `补录工况：投射强度 ${input.intensity.toFixed(2)}，方向 ${input.direction > 0 ? '+' : ''}${input.direction}°。`,
      source: 'custom',
    });
    setCustomCurves((current) => [...current, curve]);
    setCurves((current) => [...current, curve]);
    setVisibleCurveIds((current) => [...current, curve.id]);
    setMessage(`已录入实测曲线「${curve.name}」，并加入对比图。`);
  }

  function loadSession(id: string) {
    const session = sessions.find((item) => item.id === id);
    if (!session) return;
    setActiveId(id);
    setConfig({ ...session.config });
    setRules(session.rules.map((rule) => ({ ...rule })));
    setSelectedSegmentId(session.config.order === 'legacy-first' ? 'h-a' : 'ren-l');
    setMessage(`已回到「${session.title}」：恢复其真实照射事件、参数与清理生效记录。`);
  }

  function registerCleaningInput(input: { method: string; delaySec: number; effectiveAge: number }) {
    if (!activeSession) return;
    const now = new Date();
    const effective = new Date(now.getTime() + input.delaySec * 1000);
    const clean: CleanRecord = {
      id: `clean-${Date.now()}`,
      method: input.method,
      cleanedAt: formatFull(now),
      effectiveAt: formatFull(effective),
      delaySec: input.delaySec,
      effectiveAge: input.effectiveAge,
      cloths: ['A', 'B'],
    };
    const event: IlluminationEvent = {
      id: `ev-clean-${Date.now()}`,
      timeLabel: formatTime(now),
      relativeSec: 24 + input.effectiveAge,
      kind: 'clean',
      title: '登记并执行布面清理',
      cloths: ['A', 'B'],
      clean,
      detail: `${input.method}；登记时刻 ${clean.cleanedAt}，按 ${input.delaySec}s 延迟于 ${clean.effectiveAt} 生效。`,
    };
    const updated: SessionRecord = {
      ...activeSession,
      config: { ...config },
      rules: rules.map((rule) => ({ ...rule })),
      clean,
      events: [...activeSession.events, event],
      summary: `${activeSession.summary} 已登记清理，生效年龄 ${input.effectiveAge}s。`,
    };
    setSessions((current) => current.map((session) => (session.id === updated.id ? updated : session)));
    setMessage('清理布面与生效时刻已写入当前场次历史；到达生效年龄后余光贡献清零。');
  }

  function saveCurrentSession() {
    if (!activeSession) return;
    const now = new Date();
    const id = `session-saved-${Date.now()}`;
    const record: SessionRecord = {
      id,
      title: `推演存档 · ${formatTime(now)}`,
      dateLabel: formatFull(now),
      kind: 'archive',
      summary: `顺序 ${config.order === 'legacy-first' ? '旧→新' : '新→旧'}；留空 ${config.gap}s；强度 ${config.intensity.toFixed(2)}；方向 ${config.direction}°；合字评分 ${analysis.merge.score.toFixed(2)}。`,
      config: { ...config },
      rules: rules.map((rule) => ({ ...rule })),
      events: [
        ...activeSession.events,
        {
          id: `ev-save-${Date.now()}`,
          timeLabel: formatTime(now),
          relativeSec: Math.round(24 + analysis.age),
          kind: 'session',
          title: '存档当前推演条件',
          detail: `A/B 增益 ${config.gainA.toFixed(2)}/${config.gainB.toFixed(2)}，对齐误差 ${config.registerOffsetMm.toFixed(1)}mm；最长复用窗 ${analysis.merge.mergeEnd.toFixed(1)}s。`,
        },
      ],
      clean: activeSession.clean ?? null,
      inheritedCleaning: activeSession.inheritedCleaning ?? null,
      createdAt: now.getTime(),
    };
    setSessions((current) => [record, ...current]);
    setActiveId(id);
    setMessage('当前推演已保存为可回看的场次，包含照射条件与历史事件。');
  }

  function startNextRehearsal() {
    if (!activeSession) return;
    const carried = activeSession.clean ?? activeSession.inheritedCleaning ?? null;
    const now = new Date();
    const id = `session-next-${Date.now()}`;
    const inheritEvent: IlluminationEvent = {
      id: `ev-next-inherit-${Date.now()}`,
      timeLabel: formatTime(now),
      relativeSec: 0,
      kind: 'inherit',
      title: '创建下一次演练并继承历史',
      cloths: ['A', 'B'],
      clean: carried ?? undefined,
      detail: carried
        ? `带入清理记录：${carried.method}；清理登记 ${carried.cleanedAt}，生效时刻 ${carried.effectiveAt}。同时继承上一场提示顺序、间隔、强度与方向档案。`
        : '上一场没有可携带的清理记录；请先登记清理布面及生效时刻。',
    };
    const record: SessionRecord = {
      id,
      title: `下一次演练 · ${formatTime(now)}`,
      dateLabel: formatFull(now),
      kind: 'next',
      summary: carried
        ? '由上一场真实照射历史创建；清理布面及生效时刻已带入继承事件。'
        : '由上一场创建，但缺少清理记录。',
      config: { ...config },
      rules: rules.map((rule) => ({ ...rule })),
      events: [inheritEvent],
      clean: null,
      inheritedCleaning: carried,
      createdAt: now.getTime(),
    };
    setSessions((current) => [record, ...current]);
    setActiveId(id);
    setMessage(carried
      ? '已创建下一次演练：清理布面与生效时刻已进入继承历史。'
      : '已创建下一次演练，但未找到清理记录。');
  }

  return {
    config,
    rules,
    curves,
    visibleCurveIds,
    sessions,
    activeSession,
    activeId,
    analysis,
    selectedSegmentId,
    message,
    setSelectedSegmentId,
    updateConfig,
    resetConfig,
    updateRule,
    syncFirstActual,
    toggleCurve,
    addCurve,
    loadSession,
    registerCleaningInput,
    saveCurrentSession,
    startNextRehearsal,
  };
}
