import { useMemo, useState } from 'react';

export type ChartPoint = { t: number; v: number };
export type ChartSeries = {
  id: string;
  label: string;
  color: string;
  values: ChartPoint[];
  dashed?: boolean;
};
export type ChartBand = { start: number; end: number; color: string; label?: string };

function valueAt(values: ChartPoint[], time: number): number {
  if (values.length === 0) return 0;
  if (time <= values[0].t) return values[0].v;
  const last = values[values.length - 1];
  if (time >= last.t) return last.v;
  for (let i = 1; i < values.length; i += 1) {
    const right = values[i];
    const left = values[i - 1];
    if (time <= right.t) {
      const ratio = (time - left.t) / Math.max(0.0001, right.t - left.t);
      return left.v + (right.v - left.v) * ratio;
    }
  }
  return last.v;
}

export function LineChart({
  series,
  threshold,
  thresholdLabel = '可见限值',
  cursor,
  bands = [],
  xMax = 180,
  yMax = 1.05,
  ariaLabel,
}: {
  series: ChartSeries[];
  threshold?: number;
  thresholdLabel?: string;
  cursor?: number | null;
  bands?: ChartBand[];
  xMax?: number;
  yMax?: number;
  ariaLabel?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const width = 760;
  const height = 280;
  const margin = { left: 48, right: 18, top: 18, bottom: 40 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;
  const x = (t: number) => margin.left + (t / xMax) * plotW;
  const y = (v: number) => margin.top + plotH - (v / yMax) * plotH;
  const activeTime = hover ?? cursor ?? null;

  const paths = useMemo(() => series.map((item) => {
    const d = item.values.map((point, index) =>
      `${index === 0 ? 'M' : 'L'}${x(point.t).toFixed(2)},${y(point.v).toFixed(2)}`,
    ).join(' ');
    return { ...item, d };
  }), [series, xMax, yMax]);

  const tooltipX = activeTime === null ? 0 : x(activeTime);
  const tooltipWidth = 154;
  const tooltipHeight = 30 + series.length * 17;
  const tooltipLeft = Math.min(width - tooltipWidth - 8, Math.max(margin.left + 4, tooltipX + 12));
  const tooltipTop = margin.top + 8;

  return (
    <svg
      className="ag-line-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel ?? '余光随时间变化曲线'}
      onPointerMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const svgX = ((event.clientX - rect.left) / rect.width) * width;
        const time = ((svgX - margin.left) / plotW) * xMax;
        setHover(Math.max(0, Math.min(xMax, time)));
      }}
      onPointerLeave={() => setHover(null)}
    >
      <rect x={0} y={0} width={width} height={height} fill="transparent" />
      {[0, 0.2, 0.4, 0.6, 0.8, 1].map((tick) => (
        <g key={tick}>
          <line x1={margin.left} x2={width - margin.right} y1={y(tick)} y2={y(tick)}
            stroke="#3a343c" strokeWidth={1} strokeDasharray={tick === 0 ? undefined : '3 5'} />
          <text x={margin.left - 8} y={y(tick) + 3.5} textAnchor="end" className="ag-axis-text">
            {tick.toFixed(1)}
          </text>
        </g>
      ))}
      {[0, 30, 60, 90, 120, 150, 180].map((tick) => (
        <g key={tick}>
          <line x1={x(tick)} x2={x(tick)} y1={margin.top} y2={height - margin.bottom}
            stroke="#2f2a31" strokeWidth={1} />
          <text x={x(tick)} y={height - margin.bottom + 20} textAnchor="middle" className="ag-axis-text">
            {tick}s
          </text>
        </g>
      ))}

      {bands.map((band, index) => (
        <rect key={`${band.start}-${band.end}-${index}`}
          x={x(band.start)} y={margin.top} width={Math.max(0, x(band.end) - x(band.start))}
          height={plotH} fill={band.color} opacity={0.13} />
      ))}

      {threshold !== undefined && (
        <g>
          <line x1={margin.left} x2={width - margin.right} y1={y(threshold)} y2={y(threshold)}
            stroke="#ff5d7a" strokeWidth={1.4} strokeDasharray="7 5" />
          <text x={width - margin.right} y={y(threshold) - 6} textAnchor="end"
            className="ag-threshold-text">
            {thresholdLabel} {threshold.toFixed(2)}
          </text>
        </g>
      )}

      {paths.map((item) => (
        <path key={item.id} d={item.d} fill="none" stroke={item.color} strokeWidth={2.4}
          strokeLinecap="round" strokeLinejoin="round"
          strokeDasharray={item.dashed ? '6 5' : undefined} />
      ))}

      {activeTime !== null && (
        <g pointerEvents="none">
          <line x1={x(activeTime)} x2={x(activeTime)} y1={margin.top} y2={height - margin.bottom}
            stroke="#ffd1ad" strokeWidth={1} opacity={0.75} />
          {series.map((item) => {
            const value = valueAt(item.values, activeTime);
            return <circle key={item.id} cx={x(activeTime)} cy={y(value)} r={3.6}
              fill={item.color} stroke="#171417" strokeWidth={1.5} />;
          })}
          <g>
            <rect x={tooltipLeft} y={tooltipTop} width={tooltipWidth} height={tooltipHeight}
              rx={5} fill="#171417" opacity={0.94} stroke="#57494f" />
            <text x={tooltipLeft + 10} y={tooltipTop + 18} className="ag-tooltip-title">
              t = {activeTime.toFixed(1)}s
            </text>
            {series.map((item, index) => {
              const value = valueAt(item.values, activeTime);
              return (
                <text key={item.id} x={tooltipLeft + 10} y={tooltipTop + 36 + index * 17}
                  className="ag-tooltip-text" fill={item.color}>
                  {item.label.length > 13 ? `${item.label.slice(0, 13)}…` : item.label} · {value.toFixed(3)}
                </text>
              );
            })}
          </g>
        </g>
      )}
    </svg>
  );
}
