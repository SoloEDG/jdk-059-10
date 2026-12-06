import { useState } from 'react';
import { Plus, Waves } from 'lucide-react';
import type { ResidualCurve } from '../model/types';
import { LineChart } from './LineChart';

export const CURVE_COLORS = ['#ffb36b', '#83a6fc', '#83f0bd', '#ff7d9c', '#d6a2ff', '#f6d365', '#6ee7f9'];

export function curveColor(curve: ResidualCurve, index: number): string {
  const paletteIndex = Math.max(0, ['curve-am-092-left18', 'curve-low-042-front', 'curve-mid-072-front', 'curve-high-100-front', 'curve-r08-086-right28', 'curve-oblique-070-left52'].indexOf(curve.id));
  return CURVE_COLORS[(paletteIndex >= 0 ? paletteIndex : index) % CURVE_COLORS.length];
}

export function CurveLibraryPanel({
  curves,
  visibleIds,
  onToggleCurve,
  onAddCurve,
  cursor,
}: {
  curves: ResidualCurve[];
  visibleIds: string[];
  onToggleCurve: (id: string) => void;
  onAddCurve: (input: { name: string; intensity: number; direction: number }) => void;
  cursor: number;
}) {
  const [name, setName] = useState('');
  const [intensity, setIntensity] = useState(0.78);
  const [direction, setDirection] = useState(12);
  const selected = curves.filter((curve) => visibleIds.includes(curve.id));
  const series = selected.map((curve, index) => ({
    id: curve.id,
    label: curve.name,
    color: curveColor(curve, curves.indexOf(curve)),
    values: curve.samples.map((sample) => ({ t: sample.t, v: sample.r })),
  }));

  return (
    <section className="ag-panel" aria-labelledby="ag-curve-heading">
      <div className="ag-section-heading">
        <div>
          <h2 id="ag-curve-heading"><Waves size={17} />实测余光曲线库</h2>
          <p>按投射强度、入射方向与关灯后时间归档；红线为单段可见限值 0.12。</p>
        </div>
        <span className="ag-count">{curves.length} 条记录</span>
      </div>

      <div className="ag-curve-chart">
        <LineChart series={series} threshold={0.12} cursor={cursor}
          ariaLabel="几种实测余光随强度、照射方向和时间变化的曲线" />
      </div>

      <div className="ag-curve-chips" role="group" aria-label="选择对比曲线">
        {curves.map((curve, index) => {
          const active = visibleIds.includes(curve.id);
          const color = curveColor(curve, index);
          return (
            <button key={curve.id} type="button" className={`ag-curve-chip ${active ? 'is-active' : ''}`}
              aria-pressed={active} onClick={() => onToggleCurve(curve.id)}
              style={{ '--curve-color': color } as React.CSSProperties}>
              <span className="ag-curve-dot" style={{ background: color }} />
              <span className="ag-curve-chip-text">
                <strong>{curve.code} · {curve.name}</strong>
                <small>τ≈{curve.tauSlow}s · {curve.measuredAt.slice(5)} · {curve.operator}</small>
              </span>
            </button>
          );
        })}
      </div>

      <form className="ag-curve-form" onSubmit={(event) => {
        event.preventDefault();
        onAddCurve({
          name: name.trim() || `补录曲线 I${intensity.toFixed(2)} D${direction > 0 ? '+' : ''}${direction}°`,
          intensity,
          direction,
        });
        setName('');
      }}>
        <div className="ag-form-title"><Plus size={14} />录入新的实测工况</div>
        <label>
          曲线名称
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：雨后布面 · 0.80 · +22°" />
        </label>
        <label className="ag-inline-number">
          强度
          <input type="range" min={0.2} max={1.2} step={0.01} value={intensity}
            onChange={(event) => setIntensity(Number(event.target.value))} />
          <output>{intensity.toFixed(2)}</output>
        </label>
        <label className="ag-inline-number">
          方向
          <input type="range" min={-60} max={60} step={1} value={direction}
            onChange={(event) => setDirection(Number(event.target.value))} />
          <output>{direction > 0 ? `+${direction}°` : `${direction}°`}</output>
        </label>
        <button className="ag-button filled" type="submit">录入曲线</button>
      </form>

      <p className="ag-note">
        悬停曲线可读取采样值；当前推演时刻 {cursor.toFixed(1)}s。曲线样点来自现场归档，补录工况按同一双指数实测拟合生成 14 个时刻。
      </p>
    </section>
  );
}
