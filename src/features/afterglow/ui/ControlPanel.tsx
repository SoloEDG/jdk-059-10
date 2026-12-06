import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { ScenarioConfig, OrderMode } from '../model/types';

function SliderField({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="ag-slider-field">
      <span><strong>{label}</strong><output>{display}</output></span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

export function ControlPanel({
  config,
  onChange,
  onReset,
}: {
  config: ScenarioConfig;
  onChange: (patch: Partial<ScenarioConfig>) => void;
  onReset: () => void;
}) {
  const orders: { id: OrderMode; title: string; desc: string }[] = [
    { id: 'legacy-first', title: '旧→新（实际）', desc: '「一日」残影 + 新「人」' },
    { id: 'second-first', title: '新→旧（对调）', desc: '「人」残影 + 旧「一」' },
  ];

  return (
    <section className="ag-panel" aria-labelledby="ag-control-heading">
      <div className="ag-section-heading">
        <div>
          <h2 id="ag-control-heading"><SlidersHorizontal size={17} />推演条件录入</h2>
          <p>参数会实时重算曲线年龄、段贡献与合字窗口。</p>
        </div>
        <button type="button" className="ag-icon-button" onClick={onReset} aria-label="重置推演条件">
          <RotateCcw size={15} />
        </button>
      </div>

      <div className="ag-order-switch" role="group" aria-label="提示顺序">
        {orders.map((order) => (
          <button key={order.id} type="button" className={config.order === order.id ? 'is-active' : ''}
            aria-pressed={config.order === order.id}
            onClick={() => onChange({ order: order.id })}>
            <strong>{order.title}</strong>
            <small>{order.desc}</small>
          </button>
        ))}
      </div>

      <div className="ag-slider-stack">
        <SliderField label="第一次换场留空" value={config.gap} min={0} max={120} step={1}
          display={`${config.gap.toFixed(0)}s`} onChange={(gap) => onChange({ gap })} />
        <SliderField label="第二条开始后观察" value={config.probe} min={0} max={30} step={1}
          display={`${config.probe.toFixed(0)}s`} onChange={(probe) => onChange({ probe })} />
        <SliderField label="继承轮区域投射强度" value={config.intensity} min={0.2} max={1.2} step={0.01}
          display={config.intensity.toFixed(2)} onChange={(intensity) => onChange({ intensity })} />
        <SliderField label="照射方向（+偏 A 左）" value={config.direction} min={-60} max={60} step={1}
          display={config.direction > 0 ? `+${config.direction}°` : `${config.direction}°`}
          onChange={(direction) => onChange({ direction })} />
        <SliderField label="A 幅区域强度增益" value={config.gainA} min={0.2} max={1.2} step={0.01}
          display={`×${config.gainA.toFixed(2)}`} onChange={(gainA) => onChange({ gainA })} />
        <SliderField label="B 幅区域强度增益" value={config.gainB} min={0.2} max={1.2} step={0.01}
          display={`×${config.gainB.toFixed(2)}`} onChange={(gainB) => onChange({ gainB })} />
        <SliderField label="跨幅对齐误差" value={config.registerOffsetMm} min={0} max={10} step={0.1}
          display={`${config.registerOffsetMm.toFixed(1)}mm`}
          onChange={(registerOffsetMm) => onChange({ registerOffsetMm })} />
      </div>

      <div className="ag-layer-toggles" role="group" aria-label="布面图层开关">
        {([
          ['showResidual', '余光层'],
          ['showNew', '第二条新字'],
          ['showGuards', '禁补标记'],
          ['showMerge', '条件合字轮廓'],
        ] as const).map(([key, label]) => (
          <label key={key}>
            <input type="checkbox" checked={config[key]}
              onChange={(event) => onChange({ [key]: event.target.checked })} />
            {label}
          </label>
        ))}
      </div>
    </section>
  );
}
