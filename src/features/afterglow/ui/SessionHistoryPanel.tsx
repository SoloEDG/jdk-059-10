import { useState } from 'react';
import { Eraser, History, Projector, Sparkles, FolderOpen, ArrowRight } from 'lucide-react';
import type { CleanRecord, IlluminationEvent, SessionRecord } from '../model/types';

function EventIcon({ kind }: { kind: IlluminationEvent['kind'] }) {
  if (kind === 'clean') return <Eraser size={14} />;
  if (kind === 'inherit') return <History size={14} />;
  if (kind === 'project') return <Projector size={14} />;
  return <Sparkles size={14} />;
}

export function SessionHistoryPanel({
  sessions,
  active,
  onLoad,
  onRegisterClean,
  onStartNext,
}: {
  sessions: SessionRecord[];
  active: SessionRecord;
  onLoad: (id: string) => void;
  onRegisterClean: (input: { method: string; delaySec: number; effectiveAge: number }) => void;
  onStartNext: () => void;
}) {
  const [method, setMethod] = useState('干擦 + 冷光复位');
  const [delaySec, setDelaySec] = useState(3);
  const [effectiveAge, setEffectiveAge] = useState(120);
  const inherited: CleanRecord | null = active.inheritedCleaning ?? null;
  const currentClean = active.clean ?? active.events.find((event) => event.kind === 'clean')?.clean ?? null;

  return (
    <section className="ag-panel ag-history-panel" aria-labelledby="ag-history-heading">
      <div className="ag-section-heading">
        <div>
          <h2 id="ag-history-heading"><FolderOpen size={17} />场次真实照射历史</h2>
          <p>回看任一场次会恢复其顺序、间隔、强度、方向与清理记录。</p>
        </div>
        <span className="ag-count">{sessions.length}</span>
      </div>

      <div className="ag-session-list">
        {sessions.map((session) => (
          <button key={session.id} type="button"
            className={`ag-session-row ${session.id === active.id ? 'is-active' : ''}`}
            aria-pressed={session.id === active.id}
            onClick={() => onLoad(session.id)}>
            <span className={`ag-session-kind kind-${session.kind}`} />
            <span className="ag-session-text">
              <strong>{session.title}</strong>
              <small>{session.dateLabel} · {session.kind === 'morning' ? '上午场' : session.kind === 'rehearsal' ? '排练' : session.kind === 'next' ? '下一场' : '归档'}</small>
            </span>
            <ArrowRight size={14} />
          </button>
        ))}
      </div>

      {inherited && (
        <div className="ag-inherit-banner">
          <History size={16} />
          <div>
            <strong>已继承清理：{inherited.method}</strong>
            <span>清理时刻 {inherited.cleanedAt} · 生效时刻 {inherited.effectiveAt}（延迟 {inherited.delaySec}s）· 布面 {inherited.cloths.join('/')}</span>
          </div>
        </div>
      )}
      {currentClean && !inherited && (
        <div className="ag-clean-banner">
          <Eraser size={16} />
          <div>
            <strong>本场已清理：{currentClean.method}</strong>
            <span>{currentClean.cleanedAt} 登记 · {currentClean.effectiveAt} 生效 · 相对余光计时 {currentClean.effectiveAge}s</span>
          </div>
        </div>
      )}

      <ol className="ag-event-timeline">
        {active.events.map((event) => (
          <li key={event.id} className={`ag-event event-${event.kind}`}>
            <span className="ag-event-icon"><EventIcon kind={event.kind} /></span>
            <div className="ag-event-body">
              <header>
                <strong>{event.title}</strong>
                <time>{event.timeLabel}</time>
              </header>
              {event.text && (
                <div className="ag-event-tags">
                  <span>文字「{event.text}」</span>
                  {event.intensity !== undefined && <span>强度 {event.intensity.toFixed(2)}</span>}
                  {event.direction !== undefined && <span>方向 {event.direction > 0 ? `+${event.direction}°` : `${event.direction}°`}</span>}
                  {event.cloths && <span>布幅 {event.cloths.join('/')}</span>}
                  <span>相对 {event.relativeSec >= 0 ? '+' : ''}{event.relativeSec}s</span>
                </div>
              )}
              {event.detail && <p>{event.detail}</p>}
              {event.clean && (
                <p className="ag-clean-detail">
                  清理 {event.clean.method}；登记 {event.clean.cleanedAt}，生效 {event.clean.effectiveAt}。
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>

      <div className="ag-clean-form">
        <h3><Eraser size={15} />登记清理布面</h3>
        <label>
          清理方式
          <select value={method} onChange={(event) => setMethod(event.target.value)}>
            <option>干擦 + 冷光复位</option>
            <option>微湿布擦拭 + 风干</option>
            <option>紫外复位灯 12s</option>
          </select>
        </label>
        <div className="ag-clean-inputs">
          <label>生效延迟(s)
            <input type="number" min={0} max={60} value={delaySec}
              onChange={(event) => setDelaySec(Math.max(0, Math.min(60, event.currentTarget.valueAsNumber || 0)))} />
          </label>
          <label>相对余光生效年龄(s)
            <input type="number" min={0} max={180} value={effectiveAge}
              onChange={(event) => setEffectiveAge(Math.max(0, Math.min(180, event.currentTarget.valueAsNumber || 0)))} />
          </label>
        </div>
        <button type="button" className="ag-button" onClick={() => onRegisterClean({ method, delaySec, effectiveAge })}>
          <Eraser size={15} />登记清理及生效时刻
        </button>
        <button type="button" className="ag-button filled" onClick={onStartNext}>
          <ArrowRight size={15} />把清理历史带入下一次演练
        </button>
      </div>
    </section>
  );
}
