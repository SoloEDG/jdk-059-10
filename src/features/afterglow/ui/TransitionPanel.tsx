import { Clock3, ShieldCheck, TriangleAlert } from 'lucide-react';
import type { TransitionRule } from '../model/types';

function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 600,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label className="ag-number-field">
      <span>{label}</span>
      <input type="number" min={min} max={max} step={1} value={value}
        onChange={(event) => {
          const next = event.currentTarget.valueAsNumber;
          if (Number.isFinite(next)) onChange(Math.max(min, Math.min(max, next)));
        }} />
    </label>
  );
}

export function TransitionPanel({
  rules,
  gap,
  onUpdate,
  onSyncFirstActual,
}: {
  rules: TransitionRule[];
  gap: number;
  onUpdate: (id: TransitionRule['id'], patch: Partial<TransitionRule>) => void;
  onSyncFirstActual: () => void;
}) {
  return (
    <section className="ag-panel" aria-labelledby="ag-transition-heading">
      <div className="ag-section-heading">
        <div>
          <h2 id="ag-transition-heading"><Clock3 size={17} />两次换场允许间隔</h2>
          <p>录入节拍边界；物理复用窗另由余光曲线计算，二者同时满足才排演。</p>
        </div>
      </div>

      <div className="ag-rule-list">
        {rules.map((rule) => {
          const observed = rule.id === 'scene-1' ? gap : rule.actual;
          const status = observed < rule.min ? 'low' : observed > rule.max ? 'high' : 'ok';
          return (
            <article key={rule.id} className={`ag-rule-card is-${status}`}>
              <header>
                <div>
                  <strong>{rule.name}</strong>
                  <span>{rule.short}</span>
                </div>
                <span className={`ag-rule-status ${status}`}>
                  {status === 'ok' ? <ShieldCheck size={14} /> : <TriangleAlert size={14} />}
                  {status === 'ok' ? '间隔合规' : status === 'low' ? '短于下限' : '超过上限'}
                </span>
              </header>
              <div className="ag-rule-fields">
                <NumberField label="允许最短" value={rule.min} max={300}
                  onChange={(min) => onUpdate(rule.id, { min })} />
                <NumberField label="允许最长" value={rule.max} max={600}
                  onChange={(max) => onUpdate(rule.id, { max })} />
                <NumberField label="记录间隔" value={rule.actual} max={600}
                  onChange={(actual) => onUpdate(rule.id, { actual })} />
              </div>
              <div className="ag-rule-observed">
                当前推演 {rule.id === 'scene-1' ? `留空 ${gap.toFixed(0)}s` : `记录 ${rule.actual.toFixed(0)}s`}
                {rule.id === 'scene-1' && (
                  <button type="button" className="ag-text-button" onClick={onSyncFirstActual}>同步到记录</button>
                )}
              </div>
              <p>{rule.note}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
