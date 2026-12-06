import { useState } from 'react';
import { BOARD_HEIGHT, BOARD_WIDTH, guardZones } from '../model/data';
import type { Point, ScenarioAnalysis, ScenarioConfig, SegmentContribution } from '../model/types';

function pathD(paths: Point[][]): string {
  return paths
    .map((path) => path.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' '))
    .join(' ');
}

const keyCompositeIds = new Set(['h-a', 'h-b', 'ren-l', 'ren-r']);

export function ClothBoard({
  config,
  analysis,
  selectedId,
  onSelectSegment,
}: {
  config: ScenarioConfig;
  analysis: ScenarioAnalysis;
  selectedId: string;
  onSelectSegment: (id: string) => void;
}) {
  const [activeGuard, setActiveGuard] = useState<string | null>('guard-central-composite');
  const shiftUnits = config.registerOffsetMm * 0.22 + Math.sign(config.direction) * analysis.merge.shearMm * 0.12;

  const renderSegment = (item: SegmentContribution) => {
    const { segment } = item;
    const isSelected = selectedId === segment.id;
    const layerVisible = item.opticalKind === 'residual' || item.opticalKind === 'cleaned'
      ? config.showResidual
      : config.showNew;
    if (!layerVisible) return null;
    const opacity = item.opticalKind === 'active'
      ? 0.96
      : item.opticalKind === 'cleaned'
        ? 0.1
        : 0.16 + Math.min(1, item.value) * 0.84;
    const color = item.opticalKind === 'active'
      ? isSelected ? '#ffffff' : '#bfe9ff'
      : item.opticalKind === 'cleaned'
        ? '#777078'
        : isSelected ? '#ffe0b8' : '#ffb36b';
    const width = segment.id.startsWith('xing') ? 3.5 : 5.1;
    const groupTransform = segment.cloth === 'B' ? `translate(${shiftUnits.toFixed(2)} 0)` : undefined;

    return (
      <g key={segment.id} transform={groupTransform} className="ag-segment-group" onClick={() => onSelectSegment(segment.id)}>
        {isSelected && segment.paths.map((path, index) => (
          <path key={`sel-${index}`} d={pathD([path])} fill="none" stroke="#fff1d8"
            strokeWidth={width + 3.2} strokeLinecap="round" strokeLinejoin="round" opacity={0.22} />
        ))}
        {segment.paths.map((path, index) => (
          <path key={`vis-${index}`} d={pathD([path])} fill="none" stroke={color}
            strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"
            opacity={opacity}
            filter={item.opticalKind === 'residual' && item.value > 0.22 ? 'url(#ag-glow)' : undefined}>
            <title>{`${segment.label} · 贡献 ${item.value.toFixed(3)} · ${item.status}`}</title>
          </path>
        ))}
        {segment.paths.map((path, index) => (
          <path key={`hit-${index}`} d={pathD([path])} fill="none" stroke="transparent"
            strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </g>
    );
  };

  return (
    <div className="ag-board-block">
      <div className="ag-board-wrap">
        <svg className="ag-board-svg" viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`} role="img"
          aria-label="两块舞台布上的第一轮余光、第二条文字与禁补区域">
          <defs>
            <linearGradient id="ag-cloth-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2a2230" />
              <stop offset="55%" stopColor="#211c27" />
              <stop offset="100%" stopColor="#17151c" />
            </linearGradient>
            <linearGradient id="ag-cloth-b" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2b2431" />
              <stop offset="55%" stopColor="#221d28" />
              <stop offset="100%" stopColor="#17151c" />
            </linearGradient>
            <pattern id="ag-weave" width="7" height="7" patternUnits="userSpaceOnUse">
              <path d="M0 3.5 H7 M3.5 0 V7" stroke="#ffffff" strokeOpacity="0.035" strokeWidth="0.7" />
            </pattern>
            <filter id="ag-glow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <rect x={0} y={0} width={120} height={BOARD_HEIGHT} fill="url(#ag-cloth-a)" />
          <rect x={120} y={0} width={120} height={BOARD_HEIGHT} fill="url(#ag-cloth-b)" />
          <rect x={0} y={0} width={240} height={BOARD_HEIGHT} fill="url(#ag-weave)" />
          <line x1={120} y1={0} x2={120} y2={BOARD_HEIGHT} stroke="#d8b4a0" strokeOpacity={0.34}
            strokeWidth={1} strokeDasharray="2 5" />
          <rect x={0.5} y={0.5} width={239} height={149} fill="none" stroke="#6b5558" strokeWidth={1} />
          <text x={12} y={145} className="ag-board-cloth-label">A 幅 · 左布</text>
          <text x={128} y={145} className="ag-board-cloth-label">B 幅 · 右布</text>

          {analysis.contributions.map(renderSegment)}

          {config.showMerge && keyCompositeIds.size > 0 && (
            <g pointerEvents="none" opacity={0.22 + analysis.merge.score * 0.72}>
              {analysis.contributions
                .filter((item) => keyCompositeIds.has(item.segment.id))
                .flatMap((item) => item.segment.paths.map((path, index) => (
                  <path key={`merge-${item.segment.id}-${index}`} d={pathD([path])} fill="none"
                    stroke="#83f0bd" strokeWidth={1.7} strokeDasharray="4 3" strokeLinecap="round" />
                )))}
            </g>
          )}

          {config.showGuards && guardZones.map((guard) => {
            const active = activeGuard === guard.id;
            const markerX = guard.id === 'guard-seam-join' ? guard.x + guard.width / 2 : guard.x + 7;
            const markerY = guard.id === 'guard-seam-join' ? guard.y + guard.height - 6 : guard.y + 8;
            return (
              <g key={guard.id} className="ag-guard-zone" onClick={() => setActiveGuard(guard.id)}>
                <rect x={guard.x} y={guard.y} width={guard.width} height={guard.height} rx={3}
                  fill={active ? 'rgba(255,93,122,0.16)' : 'rgba(255,93,122,0.07)'}
                  stroke={active ? '#ff8aa0' : '#ff5d7a'}
                  strokeWidth={active ? 1.8 : 1.2}
                  strokeDasharray="5 3" />
                <circle cx={markerX} cy={markerY} r={7.2} fill="#ff5d7a" />
                <text x={markerX} y={markerY + 3.2} textAnchor="middle"
                  className="ag-guard-index">{guard.index.replace('禁', '')}</text>
              </g>
            );
          })}
        </svg>

        <div className={`ag-board-badge ${analysis.merge.readable ? 'is-good' : 'is-warn'}`}>
          合字评分 {Math.round(analysis.merge.score * 100)} · {analysis.merge.readable ? '条件可读「大」' : '合字不成立'}
        </div>
        <div className="ag-board-time">余光年龄 {analysis.age.toFixed(1)}s</div>
      </div>

      <div className="ag-guard-legend">
        {guardZones.map((guard) => (
          <button key={guard.id} type="button"
            className={`ag-guard-card ${activeGuard === guard.id ? 'is-active' : ''}`}
            aria-pressed={activeGuard === guard.id}
            onClick={() => setActiveGuard(activeGuard === guard.id ? null : guard.id)}>
            <span className="ag-guard-tag">{guard.index}</span>
            <span><strong>{guard.label}</strong><small>{guard.description}</small></span>
          </button>
        ))}
      </div>
    </div>
  );
}
