import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock3,
  Eraser,
  Gauge,
  Lamp,
  Save,
  ScanLine,
  TimerReset,
} from 'lucide-react';
import { ClothBoard } from './ui/ClothBoard';
import { CurveLibraryPanel } from './ui/CurveLibraryPanel';
import { ContributionPanel } from './ui/ContributionPanel';
import { ControlPanel } from './ui/ControlPanel';
import { TransitionPanel } from './ui/TransitionPanel';
import { ComparisonPanel } from './ui/ComparisonPanel';
import { SessionHistoryPanel } from './ui/SessionHistoryPanel';
import { useAfterglow } from './useAfterglow';
import { DETECTION_LIMIT } from './lib/afterglow';
import './afterglow.css';

function KpiCard({ icon, label, value, detail, tone = 'neutral' }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  tone?: 'good' | 'bad' | 'neutral';
}) {
  return (
    <article className={`ag-kpi ag-kpi-${tone}`}>
      <span className="ag-kpi-icon">{icon}</span>
      <div>
        <span className="ag-kpi-label">{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </article>
  );
}

export function AfterglowWorkspace({ onOpenFacade }: { onOpenFacade: () => void }) {
  const show = useAfterglow();
  const { analysis, config, activeSession } = show;
  const pairMin = Math.min(analysis.merge.a.value, analysis.merge.b.value);
  const rule1 = show.rules.find((rule) => rule.id === 'scene-1');
  const t1Ok = rule1 ? config.gap >= rule1.min && config.gap <= rule1.max : true;
  const cleaningTime = activeSession.clean?.effectiveAt ?? activeSession.inheritedCleaning?.effectiveAt ?? '尚未登记';

  return (
    <main className="ag-app">
      <header className="ag-masthead">
        <div className="ag-brand-mark"><Lamp size={26} aria-hidden="true" /></div>
        <div className="ag-title-block">
          <p>S T A G E &nbsp; C L O T H &nbsp; A F T E R G L O W &nbsp; L A B</p>
          <h1>舞台布留光推演台 <span>实测曲线 / 禁补笔画 / 跨两片布合字 / 场次历史继承</span></h1>
          <p className="ag-lede">
            上午第一轮文字「一日」先亮过 A/B 两幅会留光的舞台布，紧接着写入第二条「人行」。
            这里归档余光随强度、方向和时间变化的曲线，标记不得被前一轮补成假笔画的位置，
            并核算两段跨布残影与新「人」合成「大」的条件和最长复用时段。
          </p>
        </div>
        <div className="ag-header-actions">
          <button type="button" className="ag-button" onClick={show.saveCurrentSession}>
            <Save size={16} />存档本场
          </button>
          <button type="button" className="ag-button filled" onClick={onOpenFacade}>
            <Building2 size={16} />建筑映射台
          </button>
        </div>
      </header>

      <section className="ag-kpi-grid" aria-label="关键推演指标">
        <KpiCard
          icon={<Gauge size={18} />}
          label="跨片合字评分"
          value={`${Math.round(analysis.merge.score * 100)} / 100`}
          detail={analysis.merge.readable ? '达到 68 分可读阈值' : '低于 68 分可读阈值'}
          tone={analysis.merge.readable ? 'good' : 'bad'}
        />
        <KpiCard
          icon={<TimerReset size={18} />}
          label="最长跨片复用窗"
          value={`${analysis.merge.longestWindow.duration.toFixed(1)}s`}
          detail={`残光年龄 0–${analysis.merge.mergeEnd.toFixed(1)}s`}
          tone="neutral"
        />
        <KpiCard
          icon={<ScanLine size={18} />}
          label="当前两段最低贡献"
          value={pairMin.toFixed(3)}
          detail={`单段限值 ${DETECTION_LIMIT.toFixed(2)}；${pairMin < DETECTION_LIMIT ? '至少一段单独低于限值' : '两段均高于单段限值'}`}
          tone={pairMin < DETECTION_LIMIT ? 'bad' : 'good'}
        />
        <KpiCard
          icon={<Clock3 size={18} />}
          label="第一次换场间隔"
          value={`${config.gap.toFixed(0)}s`}
          detail={rule1 ? `允许 ${rule1.min}–${rule1.max}s · ${t1Ok ? '合规' : '越界'}` : '未录入规则'}
          tone={t1Ok ? 'good' : 'bad'}
        />
        <KpiCard
          icon={<Eraser size={18} />}
          label="清理生效时刻"
          value={cleaningTime.length >= 19 ? cleaningTime.slice(11) : cleaningTime}
          detail={cleaningTime.length >= 19 ? cleaningTime.slice(0, 10) : '在历史面板登记后带入下一场'}
          tone={activeSession.clean || activeSession.inheritedCleaning ? 'good' : 'neutral'}
        />
      </section>

      <div className="ag-layout">
        <div className="ag-main-column">
          <section className="ag-panel ag-board-panel" aria-labelledby="ag-board-heading">
            <div className="ag-section-heading">
              <div>
                <h2 id="ag-board-heading">布面合成核验图</h2>
                <p>暖色为前轮余光，冷色为第二条新字；红色编号区是禁止补笔/自动连笔位置，绿色虚线为条件合字轮廓。</p>
              </div>
              <span className={`ag-live-pill ${analysis.merge.readable ? 'good' : 'bad'}`}>
                {analysis.merge.readable ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                {analysis.merge.verdict}
              </span>
            </div>
            <ClothBoard
              config={config}
              analysis={analysis}
              selectedId={show.selectedSegmentId}
              onSelectSegment={show.setSelectedSegmentId}
            />
          </section>

          <CurveLibraryPanel
            curves={show.curves}
            visibleIds={show.visibleCurveIds}
            onToggleCurve={show.toggleCurve}
            onAddCurve={show.addCurve}
            cursor={analysis.age}
          />

          <ContributionPanel
            analysis={analysis}
            config={config}
            selectedId={show.selectedSegmentId}
            onSelect={show.setSelectedSegmentId}
          />
        </div>

        <aside className="ag-side-column">
          <ControlPanel config={config} onChange={show.updateConfig} onReset={show.resetConfig} />
          <TransitionPanel
            rules={show.rules}
            gap={config.gap}
            onUpdate={show.updateRule}
            onSyncFirstActual={show.syncFirstActual}
          />
          <SessionHistoryPanel
            sessions={show.sessions}
            active={activeSession}
            onLoad={show.loadSession}
            onRegisterClean={show.registerCleaningInput}
            onStartNext={show.startNextRehearsal}
          />
        </aside>
      </div>

      <ComparisonPanel
        config={config}
        rules={show.rules}
        current={analysis}
        onLoadTrial={show.loadSession}
      />

      <footer className="ag-footer">
        <p className="ag-status" role="status" aria-live="polite">{show.message}</p>
        <p className="ag-method-note">
          模型说明：曲线为现场实测样点归档，贡献值采用双指数余辉拟合，并按投射强度、入射角余弦、A/B 幅方向分配与区域增益校正；
          合字评分综合单段检测证据、闭合证据与跨幅对齐系数。所有场次保存在浏览器本地，可随时回到继承的真实照射历史。
        </p>
      </footer>
    </main>
  );
}
