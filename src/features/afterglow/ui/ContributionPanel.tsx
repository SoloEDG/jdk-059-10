import { BarChart3, MousePointerClick } from 'lucide-react';
import { DETECTION_LIMIT } from '../lib/afterglow';
import { segmentSeries } from '../lib/afterglow';
import type { ScenarioAnalysis, ScenarioConfig } from '../model/types';
import { LineChart } from './LineChart';

const statusText = {
  visible: '高于限值',
  'sub-threshold': '单独低于限值',
  lost: '余光消失',
  active: '新字投影',
  cleaned: '已清理',
} as const;

const statusClass = {
  visible: 'is-visible',
  'sub-threshold': 'is-low',
  lost: 'is-lost',
  active: 'is-active',
  cleaned: 'is-cleaned',
} as const;

export function ContributionPanel({
  analysis,
  config,
  selectedId,
  onSelect,
}: {
  analysis: ScenarioAnalysis;
  config: ScenarioConfig;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const selected = analysis.contributions.find((item) => item.segment.id === selectedId) ?? analysis.contributions[0];
  const series = [{
    id: selected.segment.id,
    label: selected.segment.label,
    color: selected.opticalKind === 'active' ? '#bfe9ff' : '#ffb36b',
    values: segmentSeries(selected.segment, config),
  }];

  return (
    <section className="ag-panel" aria-labelledby="ag-contrib-heading">
      <div className="ag-section-heading">
        <div>
          <h2 id="ag-contrib-heading"><BarChart3 size={17} />各段留光贡献与最长复用窗</h2>
          <p>条形为当前查看时刻的归一化光贡献；红色刻线是单段可见限值 0.12。</p>
        </div>
        <span className="ag-hint"><MousePointerClick size={13} />点选布面或行</span>
      </div>

      <div className="ag-contrib-list">
        {analysis.contributions.map((item) => {
          const active = selected.segment.id === item.segment.id;
          return (
            <button key={item.segment.id} type="button"
              className={`ag-contrib-row ${active ? 'is-selected' : ''}`}
              aria-pressed={active} onClick={() => onSelect(item.segment.id)}>
              <div className="ag-contrib-top">
                <span className="ag-segment-name">
                  <i className={`ag-cloth-dot cloth-${item.segment.cloth}`} />
                  {item.segment.label}
                  <em>{item.segment.cloth} 幅</em>
                </span>
                <span className={`ag-status-badge ${statusClass[item.status]}`}>
                  {statusText[item.status]}
                </span>
              </div>
              <div className="ag-bar-track">
                <div className={`ag-bar-fill ${statusClass[item.status]}`}
                  style={{ width: `${Math.min(100, item.value * 100)}%` }} />
                <span className="ag-threshold-tick" style={{ left: `${DETECTION_LIMIT * 100}%` }} title="限值 0.12" />
              </div>
              <div className="ag-contrib-meta">
                <strong>r={item.value.toFixed(3)}</strong>
                <span>
                  {item.opticalKind === 'residual'
                    ? `可见窗 0–${item.survivalEnd.toFixed(1)}s · 证据窗至 ${item.windowEnd.toFixed(1)}s`
                    : item.opticalKind === 'active'
                      ? '当前第二条直接投影，不计入继承余光'
                      : '清理生效时刻后不参与复用'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="ag-selected-chart">
        <div className="ag-selected-chart-head">
          <strong>{selected.segment.label} · {selected.segment.role}</strong>
          <span>当前年龄 {analysis.age.toFixed(1)}s</span>
        </div>
        <LineChart
          series={series}
          threshold={DETECTION_LIMIT}
          cursor={analysis.age}
          bands={selected.opticalKind === 'residual' ? [{
            start: 0,
            end: selected.survivalEnd,
            color: '#ffb36b',
            label: '单段可见窗',
          }] : []}
          ariaLabel={`${selected.segment.label}的留光贡献曲线和可复用时间窗`}
        />
      </div>

      <div className="ag-window-summary">
        <div>
          <span>跨片最长可复用时段</span>
          <strong>{analysis.merge.longestWindow.start.toFixed(1)}–{analysis.merge.longestWindow.end.toFixed(1)}s</strong>
          <small>时长 {analysis.merge.longestWindow.duration.toFixed(1)}s</small>
        </div>
        <div>
          <span>第二条实际可用段</span>
          <strong>
            {analysis.merge.operationalDuration > 0
              ? `${analysis.merge.operationalStart.toFixed(1)}–${analysis.merge.operationalEnd.toFixed(1)}s`
              : '无有效区间'}
          </strong>
          <small>
            {analysis.merge.operationalDuration > 0
              ? `留空后剩余 ${analysis.merge.operationalDuration.toFixed(1)}s`
              : `第二条 ${analysis.merge.operationalStart.toFixed(1)}s 到场，窗端 ${analysis.merge.mergeEnd.toFixed(1)}s`}
          </small>
        </div>
        <div>
          <span>跨幅对齐误差</span>
          <strong>{analysis.merge.alignmentErrorMm.toFixed(1)}mm</strong>
          <small>方向剪切 {analysis.merge.shearMm.toFixed(1)}mm · 系数 {analysis.merge.alignment.toFixed(2)}</small>
        </div>
      </div>
    </section>
  );
}
