import { EchoArchive } from '../components/EchoArchive';
import { ArrowRight, Clock, Radio, RotateCcw, Skull, Trophy } from 'lucide-react';
import type { RunResult } from '@/core/types';
import { TRAUMA_MAP } from '@/data';
import { RealmArt } from '../components/RealmArt';
import { clockText } from '../hud/navigation';
import { gameWorld, useGameStore } from '../store';
import './result.css';

const outcomes = { extracted: '成功撤离', died: '紧急复活', timeout: '时限已尽' };

function rank(r: RunResult) {
  if (r.outcome !== 'extracted') return 'F';
  const bonus = r.sideQuestsCompleted.length + Number(r.echoRewardPoints > 0);
  if (bonus >= 2) return 'S';
  return bonus || r.netPointsDelta >= 1800 ? 'A' : 'B';
}

function EchoReceipt({ echo, echoRewardPoints }: RunResult) {
  if (!echo || echo.status === 'available') return null;
  const status = echoRewardPoints ? '已带回' : echo.status === 'expired' ? '信号消散' : '未带回';
  return (
    <section className="result-echo">
      <h3><Radio size={16} />{echo.title} · {status}　{echo.progress}/{echo.stages.length}</h3>
      {echo.stages.slice(0, echo.progress).map(stage => <p key={stage.id}>{stage.fragment}</p>)}
    </section>
  );
}

export function RunResultScreen() {
  const { snapshot, returnToHub, startDungeon } = useGameStore();
  const { lastRunResult: r, save } = snapshot;
  if (!r) return null;
  const success = r.outcome === 'extracted';
  const stored = success ? snapshot.quest?.pendingSafeBoxLoots.slice(0,
    snapshot.quest.pendingSafeBoxLoots.length - r.safeBoxOverflow.length) : [];
  return (
    <main className={'receipt' + (success ? '' : ' failed')}>
      <div className="result-poster">
        <RealmArt id={r.dungeonId} />
        <div>
          <p>{r.dungeonName}　·　{r.anomalyName}</p>
          <h1>{outcomes[r.outcome]}</h1>
          <div className="result-stats">
            <span><Clock size={17} />{clockText(r.durationSec)}</span>
            <span><Skull size={17} />击败 {r.kills}</span>
            {r.newBestTime && <strong><Trophy size={16} />最快纪录</strong>}
          </div>
        </div>
      </div>
      <div className="report">
        <header>
          <div><h2>远征结算</h2><small>位面编号　{r.seed.toString(16).toUpperCase()}</small></div>
          <strong aria-label={'评级 ' + rank(r)} className="grade">{rank(r)}</strong>
        </header>
        <div className="report-body">
          <dl>
            <dt>主线奖励</dt><dd>+{r.mainRewardPoints}</dd>
            <dt>战斗与搜刮{!success && ' · 保留 35%'}</dt><dd>+{r.combatAndLootPoints}</dd>
            {r.sideQuestsCompleted.map(q => (
              <div key={q.id}>
                <dt>{q.name.replace('隐藏支线：', '')}　{q.rank} 级支线 ×{q.count}</dt><dd>+{q.points}</dd>
              </div>
            ))}
            {!!r.echoRewardPoints && <><dt>回声追迹</dt><dd>+{r.echoRewardPoints}</dd></>}
            {r.debtMultiplier > 1 && <><dt>偿债加成</dt><dd>×{r.debtMultiplier}</dd></>}
            {!!r.deathPenaltyPoints && <><dt>紧急复活</dt><dd className="warn">−{r.deathPenaltyPoints}</dd></>}
          </dl>
          <div className="report-sum">
            <span>本局净收益 <small>当前余额 {save.points.toLocaleString()} 点</small></span>
            <strong className={r.netPointsDelta < 0 ? 'warn' : ''}>{r.netPointsDelta >= 0 ? '+' : ''}{r.netPointsDelta}</strong>
          </div>
          <EchoReceipt {...r} />
          {!!r.echoRewardPoints && <EchoArchive dungeonId={r.dungeonId} result />}
          {!!stored?.length && <p>已存入储物戒　{stored.join('、')}</p>}
          {!!r.safeBoxOverflow.length && <p className="warn">储物戒已满，未能带回 {r.safeBoxOverflow.join('、')}。</p>}
          {r.reincarnationReset ? <p className="warn">连续两次偿债失败。装备和货币已重置，保留支线历史和撤离纪录。</p>
            : <>
              {!!r.newTraumas.length && <p className="warn">遗留创伤　{r.newTraumas.map(t => TRAUMA_MAP.get(t)?.name).join('、')}。可返回主神空间修复。</p>}
              {r.triggeredDebtMode && <p className="warn">已进入偿债模式，撤离收益翻倍。{save.debtStrikes ? '再失败一次会重置装备和货币。' : '连续两次偿债失败会重置装备和货币。'}</p>}
            </>}
          {!success && <p>本局支线奖励和任务物品未能带回。</p>}
          <p>{gameWorld.canPersistSave() ? '进度已保存到本机。' : '仅本次会话有效，可返回主神空间导出存档。'}</p>
        </div>
        <footer>
          <button className="quiet" onClick={() => startDungeon(r.dungeonId)}><RotateCcw size={15} />再战此位面</button>
          <button className="action" onClick={returnToHub}>返回主神空间<ArrowRight size={17} /></button>
        </footer>
      </div>
    </main>
  );
}
