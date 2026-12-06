import { useMemo } from 'react';
import { ArrowLeftRight, Compass, Timer, Zap } from 'lucide-react';
import { boardSegments, directionTrials } from '../model/data';
import { analyzeScenario, percent } from '../lib/afterglow';
import type { ScenarioAnalysis, ScenarioConfig, TransitionRule } from '../model/types';

type Row = {
  key: string;
  label: string;
  detail: string;
  a: number;
  b: number;
  score: number;
  windowEnd: number;
  duration: number;
  pass: boolean;
};

function rowFromAnalysis(key: string, label: string, detail: string, analysis: ScenarioAnalysis): Row {
  return {
    key,
    label,
    detail,
    a: analysis.merge.a.value,
    b: analysis.merge.b.value,
    score: analysis.merge.score,
    windowEnd: analysis.merge.mergeEnd,
    duration: analysis.merge.operationalDuration,
    pass: analysis.merge.readable && analysis.merge.operationalDuration > 0,
  };
}

function CompareTable({ title, icon, rows, highlightKey }: {
  title: string;
  icon: React.ReactNode;
  rows: Row[];
  highlightKey?: string;
}) {
  return (
    <div className="ag-compare-block">
      <h3>{icon}{title}</h3>
      <div className="ag-table-scroll">
        <table className="ag-compare-table">
          <thead>
            <tr><th>方案</th><th>A/B 贡献</th><th>合字分</th><th>复用窗</th><th>结论</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className={row.key === highlightKey ? 'is-highlight' : ''}>
                <td>
                  <strong>{row.label}</strong>
                  <small>{row.detail}</small>
                </td>
                <td className="ag-numeric">{row.a.toFixed(2)} / {row.b.toFixed(2)}</td>
                <td>
                  <span className={`ag-score-pill ${row.pass ? 'good' : 'bad'}`}>{percent(row.score)}</span>
                </td>
                <td className="ag-numeric">{row.windowEnd.toFixed(1)}s<br /><small>可用 {row.duration.toFixed(1)}s</small></td>
                <td><span className={`ag-verdict ${row.pass ? 'good' : 'bad'}`}>{row.pass ? '可复用' : '不成立'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ComparisonPanel({
  config,
  rules,
  current,
  onLoadTrial,
}: {
  config: ScenarioConfig;
  rules: TransitionRule[];
  current: ScenarioAnalysis;
  onLoadTrial: (sessionId: string) => void;
}) {
  const orderRows = useMemo<Row[]>(() => [
    rowFromAnalysis('order-legacy', '旧「一」→ 新「人」', '上午实际提示顺序',
      analyzeScenario({ ...config, order: 'legacy-first' }, boardSegments, rules)),
    rowFromAnalysis('order-second', '新「人」→ 旧「一」', '对调提示顺序的反事实',
      analyzeScenario({ ...config, order: 'second-first' }, boardSegments, rules)),
  ], [config, rules]);

  const gapRows = useMemo<Row[]>(() => [0, 6, 24, 60].map((gap) =>
    rowFromAnalysis(
      `gap-${gap}`,
      `留空 ${gap}s`,
      gap === config.gap ? '当前滑块工况' : `第二条在余光年龄 ${gap + config.probe}s 观察`,
      analyzeScenario({ ...config, gap }, boardSegments, rules),
    )), [config, rules]);

  const intensityRows = useMemo<Row[]>(() => [0.45, 0.92, 1.12].map((intensity) =>
    rowFromAnalysis(
      `intensity-${intensity}`,
      `投射强度 ${intensity.toFixed(2)}`,
      intensity === config.intensity ? '当前强度' : '区域等比变化',
      analyzeScenario({ ...config, intensity }, boardSegments, rules),
    )).concat([rowFromAnalysis(
      'gain-current',
      `区域增益 A×${config.gainA.toFixed(2)} / B×${config.gainB.toFixed(2)}`,
      'A/B 不对称区域投射',
      current,
    )]), [config, rules, current]);

  return (
    <section className="ag-panel ag-comparison-panel" aria-labelledby="ag-compare-heading">
      <div className="ag-section-heading">
        <div>
          <h2 id="ag-compare-heading"><ArrowLeftRight size={17} />顺序、间隔与区域强度对照</h2>
          <p>所有方案使用同一套实测曲线与限值；表中“可用”指第二条到场后仍落在跨片合字窗内。</p>
        </div>
      </div>

      <div className="ag-compare-grid">
        <CompareTable title="改变提示顺序" icon={<ArrowLeftRight size={15} />} rows={orderRows}
          highlightKey={config.order === 'legacy-first' ? 'order-legacy' : 'order-second'} />
        <CompareTable title="改变留空间隔" icon={<Timer size={15} />} rows={gapRows}
          highlightKey={gapRows.find((row) => row.label.includes(`${config.gap}s`))?.key} />
        <CompareTable title="改变区域投射强度" icon={<Zap size={15} />} rows={intensityRows}
          highlightKey={intensityRows.some((row) => row.key === 'gain-current') ? 'gain-current' : undefined} />
      </div>

      <div className="ag-direction-heading">
        <h3><Compass size={16} />两次排练：同量暗光，不同入射方向</h3>
        <p>结束前末端总暗光均归一为 <strong>0.18</strong>；方向改变布幅分配与对齐误差，复用结论不同。</p>
      </div>
      <div className="ag-direction-grid">
        {directionTrials.map((trial) => (
          <article key={trial.id} className={`ag-direction-card ${trial.positive ? 'is-good' : 'is-bad'}`}>
            <header>
              <div>
                <span className="ag-trial-id">{trial.id}</span>
                <strong>{trial.directionLabel}</strong>
              </div>
              <span className={`ag-verdict ${trial.positive ? 'good' : 'bad'}`}>{trial.conclusion}</span>
            </header>
            <div className="ag-direction-metrics">
              <div><span>总暗光</span><strong>{trial.totalDim.toFixed(2)}</strong></div>
              <div><span>查看年龄</span><strong>{trial.age}s</strong></div>
              <div><span>对齐误差</span><strong>{trial.alignmentErrorMm}mm</strong></div>
              <div><span>合字评分</span><strong>{Math.round(trial.score * 100)}</strong></div>
            </div>
            <div className="ag-dual-bars">
              <div>
                <span>A 段 {trial.a.toFixed(3)}</span>
                <div className="ag-bar-track"><i style={{ width: `${Math.min(100, trial.a * 100)}%` }} /></div>
              </div>
              <div>
                <span>B 段 {trial.b.toFixed(3)}</span>
                <div className="ag-bar-track"><i style={{ width: `${Math.min(100, trial.b * 100)}%` }} /></div>
              </div>
            </div>
            <p>{trial.note}</p>
            <div className="ag-trial-window">最长复用窗：{trial.windowEnd === 0 ? '无有效跨片窗' : `0–${trial.windowEnd.toFixed(1)}s`}</div>
            <button type="button" className="ag-button subtle" onClick={() => onLoadTrial(trial.sessionId)}>
              回看 {trial.id} 继承的照射历史
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
