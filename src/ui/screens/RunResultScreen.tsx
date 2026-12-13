import { ENTRANCES } from '@/data/dungeons/city';
import { EchoArchive } from '../components/EchoArchive';
import { ArrowRight, Clock, Radio, RotateCcw, Skull, Trophy } from 'lucide-react';
import type { QuestRuntimeState, RunResult } from '@/core/types';
import { routeProgress, trackedRoute } from '@/core/systems/RouteSystem';
import { getDungeon, TRAUMA_MAP } from '@/data';
import { RealmArt } from '../components/RealmArt';
import { clockText } from '../hud/navigation';
import { gameWorld, useGameStore } from '../store';
import './result.css';

const outcomes = { extracted: '成功撤离', died: '阵亡', timeout: '时限已尽', abandoned: '主动放弃' };

const tactics: Record<string, string> = {
  zombie_normal: '穿过门框后按 F 关门，按住 Shift 换路，等追兵停止搜寻。',
  zombie_stalker: '爬行者跑得很快。留意背后的声波，等它扑近再按空格闪避。',
  tyrant_zero: '看见红色冲锋线就往侧面闪。走复电乘梯时可以离开电梯周旋，等光柱开启再回来。',
  hive_purge: '锁定前靠近共振柱，红圈出现后再走出去。让第三座柱子过载可以关闭终局消杀。',
  viral_air: '绿色地面会积累尸毒。每重启一台机组，毒素积累速度就降低三分之一。离开毒区后毒槽会回落。',
  paper_wraith: '纸人没有脚步声。开局向西进入门房取朱砂，可以让普通装备对付灵体。',
  ghost_bride: '红圈是新娘移形的落点。也可以集齐三封书信，选择焚信还名避开这场战斗。',
  red_candle: '红烛将熄时松开移动和攻击键。烛灭的四秒内敌人也会停步，守约能恢复理智。',
  steam_automaton: '每解开一道制动锁，警卫就减速 8%。车厢被堵住时，可以从两侧甲板绕行。',
  rival_wolf_k: 'K 的瞄准线会在开火前锁定。横移避开，或关门阻断视线。广播黑匣子的录音可以避战。',
};

function Debrief({ result, quest, room }: { result: RunResult; quest: QuestRuntimeState; room: string }) {
  const dungeon = getDungeon(result.dungeonId);
  const route = trackedRoute(quest);
  const hit = quest.fatalHit;
  if (quest.cityRecord && !quest.cityRecord.entrance) return (
    <section className="result-ending">
      <h3>临湾市<small>{room}</small></h3>
      <p>{hit ? hit.name + ' · 最后一击 ' + hit.damage + ' 点伤害' : outcomes[result.outcome]}</p>
      <p className="result-tip">潜行启动引导车可获得近距离掩护。也可以切换电话委托，稍后再来。</p>
    </section>
  );
  const tip = result.outcome === 'timeout'
    ? '世界时限结束前必须完成撤离。按 Esc 暂停规划路线，腕表开启时仍会消耗时间。'
    : hit ? tactics[hit.id] ?? dungeon.wisdomHint : null;
  return (
    <section className="result-ending">
      <h3>{dungeon.routes[route].name}<small>{routeProgress(dungeon, quest, route)} · {room}</small></h3>
      <p>{hit ? `${hit.name} · 最后一击 ${hit.damage} 点伤害` : outcomes[result.outcome]}</p>
      {tip && <p className="result-tip">{tip}</p>}
    </section>
  );
}

function rank(r: RunResult) {
  if (r.outcome !== 'extracted') return 'F';
  const bonus = r.sideQuestsCompleted.length + Number(r.echoRewardPoints > 0) + Number(r.zeroKillRewardPoints > 0);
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
  const { snapshot, returnToHub, retryDungeon } = useGameStore();
  const { lastRunResult: r, save } = snapshot;
  if (!r) return null;
  const city = snapshot.quest?.cityRecord;
  const success = r.outcome === 'extracted';
  const story = r.route && getDungeon(r.dungeonId).routes[r.route];
  const completed = success && save.cycle.difficulty === 1;
  const stored = success ? snapshot.quest?.pendingSafeBoxLoots.slice(0,
    snapshot.quest.pendingSafeBoxLoots.length - r.safeBoxOverflow.length) : [];
  return (
    <main className={'receipt' + (success ? '' : ' failed')}>
      <div className="result-poster">
        <RealmArt id={r.dungeonId} />
        <div>
          <p>{r.dungeonName}　·　{r.anomalyName}</p>
          <h1>{r.reincarnationReset ? '本轮结束' : outcomes[r.outcome]}</h1>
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
          {!success && snapshot.quest && <Debrief result={r} quest={snapshot.quest} room={snapshot.currentRoomName} />}
          {story && <section className="result-ending">
            <h3>{story.name}{r.newEnding && <small>首次达成</small>}</h3>
            <p>{story.ending}</p>
          </section>}
          {city && <section className="result-echo">
            <h3>临湾市 {city.entrance && ' · ' + ENTRANCES.find(e => e.id === city.entrance)?.name}</h3>
            <p>署名 {city.signed}　送药 {city.deliveries}　回收巢核 {city.cores}　拆除 {city.demolished} 栋　失物 {city.finds} 件</p>
            {snapshot.quest?.lockdown && <p>街头事件 {city.incidents} 次　共振柱过载 {snapshot.quest.lockdown.broken} / 3</p>}
          </section>}
          <dl>
            <dt>主线奖励</dt><dd>+{r.mainRewardPoints}</dd>
            <dt>战斗与搜刮{!success && ' · 保留 35%'}</dt><dd>+{r.combatAndLootPoints}</dd>
            {!!r.zeroKillRewardPoints && <><dt>零击杀撤离</dt><dd>+{r.zeroKillRewardPoints}</dd></>}
            {r.sideQuestsCompleted.map(q => (
              <div key={q.id}>
                <dt>{q.name.replace('隐藏支线：', '')}　{q.rank} 级支线 ×{q.count}</dt><dd>+{q.points}</dd>
              </div>
            ))}
            {!!r.echoRewardPoints && <><dt>回声追迹　D 级支线 ×1</dt><dd>+{r.echoRewardPoints}</dd></>}
            {r.debtMultiplier > 1 && <><dt>偿债加成</dt><dd>×{r.debtMultiplier}</dd></>}
            {r.reincarnationReset ? <><dt>复活所需</dt><dd>{r.deathPenaltyPoints} 点</dd></>
              : !success && <><dt>紧急复活</dt><dd className="warn">−{r.deathPenaltyPoints}</dd></>}
          </dl>
          <div className="report-sum">
            {r.reincarnationReset ? <>
              <span>复活点数不足</span><strong className="warn">还差 {r.reviveShortfall} 点</strong>
            </> : <>
              <span>本局净收益 <small>当前余额 {save.points.toLocaleString()} 点</small></span>
              <strong className={r.netPointsDelta < 0 ? 'warn' : ''}>{r.netPointsDelta >= 0 ? '+' : ''}{r.netPointsDelta}</strong>
            </>}
          </div>
          <EchoReceipt {...r} />
          {success && <EchoArchive dungeonId={r.dungeonId} result />}
          {!!stored?.length && <p>已存入储物戒　{stored.join('、')}</p>}
          {!!r.safeBoxOverflow.length && <p className="warn">储物戒已满，未能带回 {r.safeBoxOverflow.join('、')}。</p>}
          {r.reincarnationReset && <p className="warn">下一轮从难度 1 开始。装备和货币已重置，保留支线历史、撤离纪录和回声档案。</p>}
          {!r.reincarnationReset && !!r.newTraumas.length && <p className="warn">遗留创伤　{r.newTraumas.map(t => TRAUMA_MAP.get(t)?.name).join('、')}。可返回主神空间修复。</p>}
          {!success && !r.reincarnationReset && <p>已支付复活费用。可直接重试难度 {save.cycle.difficulty}，沿用当前装备、剩余补给和创伤，或先返回主神空间整备。</p>}
          {success && <p>{completed
            ? `第 ${save.cycle.number - 1} 次轮回完成。下一轮从难度 1 开始，保留装备和奖励点。`
            : `下一站难度 ${save.cycle.difficulty}。返回主神空间后揭晓位面。`}</p>}
          {!success && <p>本局支线奖励和任务物品未能带回。</p>}
          <p>{gameWorld.canPersistSave() ? '进度已保存到本机。' : '仅本次会话有效，可返回主神空间导出存档。'}</p>
        </div>
        <footer>
          {!success && !r.reincarnationReset && (
            <button className="quiet" onClick={retryDungeon}><RotateCcw size={16} />快速重试</button>
          )}
          <button className="action" onClick={returnToHub}>返回主神空间<ArrowRight size={17} /></button>
        </footer>
      </div>
    </main>
  );
}
