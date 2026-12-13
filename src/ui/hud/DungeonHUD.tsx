import { CityDamage, CityDialog, CityMission } from './CityHUD';
import { cityGoals } from './cityNavigation';
import { memo, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Clock3, Crosshair, Lock, MapPin, Pause, Radio,
  Skull, Sparkles, Volume2, VolumeX,
} from 'lucide-react';
import { ANOMALIES } from '@/core/systems/ExpeditionSystem';
import { BOSS_WARNING } from '@/core/systems/EnemyAISystem';
import { isSealed, localEffect, routeProgress, trackedRoute } from '@/core/systems/RouteSystem';
import { PURGE_RADIUS } from '@/core/systems/HiveLockdown';
import { PERFECT_WINDOW_END, PERFECT_WINDOW_START } from '@/core/systems/CombatSystem';
import type { WorldSnapshot } from '@/core/types';
import { getEnemy, RULE_MAP } from '@/data/index';
import { gameWorld, useGameStore } from '../store';
import { GodWatchOverlay } from '../watch/GodWatchOverlay';
import { Equipment, Gauge, Vitals } from './Equipment';
import { ExpeditionOverlay, togglePause } from './ExpeditionOverlay';
import { NoteDialog } from './FieldDialog';
import { MiniRadar, RouteLabel, type Navigation } from './MiniRadar';
import { clockText, milestones, missionCopy, planRoute, type Destination } from './navigation';

function useNavigation(snapshot: WorldSnapshot): Navigation {
  const [selection, pin] = useState<string | Destination | null>(null);
  const pinId = typeof selection === 'string' ? selection : selection?.id ?? null;
  const waypoint = typeof selection === 'object' ? selection : null;
  const { nav, player, dungeon, interactables, city } = gameWorld;
  const { echo, quest } = snapshot;
  const point = city && pinId && !waypoint ? city.points.find(t => !t.completed && t.id === pinId) : null;
  const atCityPin = point && player && Math.hypot(point.x - player.x, point.z - player.z) < 2.3
    && nav?.hasLineOfSight(point.x, point.z, player.x, player.z);
  const arrived = atCityPin || (waypoint && player && Math.hypot(waypoint.x - player.x, waypoint.z - player.z) <= 1.2);
  useEffect(() => {
    if (arrived) pin(null);
  }, [arrived, pinId]);
  // On committing to a scan, a chase or a duel, discard the old detour.
  useEffect(() => { pin(null); }, [dungeon, city?.active, quest?.committedRoute, quest?.trackedRoute]);
  const boss = quest?.committedRoute === 'hunt' && gameWorld.enemies.find(e => getEnemy(e.defId).tier === 'boss');
  const bossCell = boss ? nav?.worldToGrid(boss.x, boss.z) : null;
  const cart = city?.active?.cart;
  const cartCell = cart && nav?.worldToGrid(cart.x, cart.z);
  const done = city ? city.revision : interactables.filter(i => i.completed).map(i => i.id).join();
  const targets = useMemo(() => {
    if (city && player) {
      const options = cityGoals(city, player, pinId);
      if (waypoint) options.push(waypoint);
      return options;
    }
    const goals = quest ? milestones(interactables, echo, quest, boss || undefined) : [];
    const supply = interactables.find(i => !i.completed && i.id === pinId &&
      (i.kind === 'supply_crate' || i.kind === 'altar' || (i.kind === 'resonator' && !quest?.committedRoute)));
    if (supply && !goals.some(g => g.id === supply.id)) goals.push({ ...supply, type: 'supply' });
    if (waypoint) goals.push(waypoint);
    return goals;
  }, [interactables, done, city, cartCell?.gx, cartCell?.gz, quest?.committedRoute, quest?.trackedRoute, quest?.extractionActive,
    quest?.lockdown?.active, bossCell?.gx, bossCell?.gz, echo?.status, echo?.progress, pinId, waypoint]);
  const pinned = targets.some(t => t.id === pinId) ? pinId : null;
  const canExit = !!quest?.mainReadyToExtract;
  const doors = city ? nav?.doorRevision : interactables.filter(item => item.kind === 'door' && !item.doorOpen).map(i => i.id).join();
  const cell = player && nav?.worldToGrid(player.x, player.z);

  // Replan only after passing a tile boundary, a door change, or a new goal.
  const route = useMemo(() => nav && dungeon && player &&
    planRoute(nav, dungeon, player, targets, canExit, pinned),
    [nav, dungeon, player, cell?.gx, cell?.gz, doors, targets, canExit, pinned]);
  return { route, targets, pinned, pin };
}

function Mission({ snapshot }: { snapshot: WorldSnapshot }) {
  const { quest, echo, expedition } = snapshot;
  const dungeon = gameWorld.dungeon;
  if (!quest || !dungeon || !expedition) return null;
  if (gameWorld.city) return <CityMission city={gameWorld.city} />;
  const anomaly = ANOMALIES[expedition.anomalyIndex]!;
  const lock = quest.lockdown;
  const pillar = lock?.active && gameWorld.interactables.find(i => i.id === lock.active);
  return (
    <aside className="field-corner field-mission" aria-label="任务进度">
      <div className="field-row">
        <strong>{dungeon.name}</strong>
        <samp className={quest.timeRemainingSec <= 90 ? 'field-danger' : ''}>
          <Clock3 size={15} /> {clockText(quest.timeRemainingSec)}
        </samp>
      </div>
      <div className="field-row field-main">
        {missionCopy(dungeon, quest).title}
        <samp>{lock && (isSealed(quest) || pillar) ? lock.broken + (lock.broken >= 2 ? '/3' : '/2')
          : routeProgress(dungeon, quest, trackedRoute(quest))}</samp>
      </div>
      {lock && pillar && <div className="field-row field-echo">
        {pillar.label}　{lock.hits[pillar.id] ?? 0}/{lock.layers}
        {!lock.pulse && <samp>锁定前 {lock.delay.toFixed(1)} s</samp>}
      </div>}
      <p className="field-rules">{anomaly.name} · {snapshot.activeRules.map(id => RULE_MAP.get(id)?.shortLabel).join(' · ')}</p>
      {(quest.mainObjectiveProgress > 0 || quest.flags.emergencyVent) && <p className="field-success">{localEffect(dungeon, quest)}</p>}
      <div className="field-score">
        <Crosshair size={13} />{quest.kills}
        <Sparkles size={13} />+{quest.pointsEarnedInRun}
        {!!quest.completedSideQuestIds.length && '　支线 ' + quest.completedSideQuestIds.length}
        {quest.flags.cinnabar && '　朱砂附着'}
      </div>
      {echo?.status === 'active' && <div className="field-row field-echo">
        <Radio size={14} /> 回声 {echo.progress}/{echo.stages.length} · {echo.stages[echo.progress]?.roomName}
        <samp className={echo.remainingSec <= 10 ? 'field-danger' : ''}>{clockText(echo.remainingSec)}</samp>
      </div>}
      {echo?.status === 'complete' && <div className="field-echo">回声已收录 · +{echo.rewardPoints} 点、D ×1</div>}
    </aside>
  );
}

function Alerts({ snapshot }: { snapshot: WorldSnapshot }) {
  const { activeBoss, redCandle, quest, toasts } = snapshot;
  const pulse = quest?.lockdown?.pulse;
  const p = gameWorld.player;
  const danger = p && pulse && Math.hypot(p.x - pulse.x, p.z - pulse.z) <= PURGE_RADIUS;
  const priority = pulse || activeBoss || redCandle.phase !== 'calm';
  return (
    <div className="field-alerts">
      {pulse && <div className={'field-candle ' + (danger ? 'field-danger' : 'field-success')}>
        <AlertTriangle size={17} />
        {danger ? '消杀锁定 · 离开红圈' : '已离开消杀区'}
        <samp>{pulse.remaining.toFixed(1)} s</samp>
      </div>}
      {redCandle.phase !== 'calm' && (
        <div className={'field-candle ' + (redCandle.phase === 'active' ? 'field-danger' : 'field-main')}>
          <AlertTriangle size={17} />
          {redCandle.phase === 'active' ? redCandle.violatedThisCycle ? '已违约 · 敌人恢复行动' : '红烛已熄 · 停步停手' : '红烛将熄 · 准备停步'}
          <samp>{redCandle.timer.toFixed(1)} s</samp>
        </div>
      )}
      {!!quest?.branchRemainingSec && <div className="field-countdown">
        {quest.flags.broadcasting ? '守车脱钩' : quest.flags.inScanCircle ? '样本检验' : '返回检验圈'}
        {' '}<samp>{quest.branchRemainingSec.toFixed(1)} s</samp>
      </div>}
      {quest?.extractionActive && <div className="field-countdown">
        {quest.extractionRemainingSec > 0
          ? <>{quest.committedRoute === 'alternate' ? '超度' : '回归倒计时'} <samp>{quest.extractionRemainingSec.toFixed(1)} s</samp></>
          : '回归光柱已开启'}
      </div>}
      {activeBoss && <div className="field-boss">
        <div className="field-row">
          <Skull size={17} /> {activeBoss.name}
          <samp>{Math.ceil(activeBoss.hp)} / {activeBoss.maxHp}</samp>
        </div>
        <Gauge value={activeBoss.hp} max={activeBoss.maxHp} />
        {activeBoss.tell && <strong className="field-danger">
          {{ rush: '暴君冲锋 · 向侧面闪避', blink: '新娘移形 · 避开红花',
            shot: activeBoss.tell.remaining > BOSS_WARNING.lock ? 'K 正在瞄准' : 'K 已锁定 · 横移或格挡' }[activeBoss.tell.kind]}
        </strong>}
      </div>}
      <div role="status">
        {toasts.slice(priority ? -1 : -2).map(t => <p key={t.id} className={'field-' + t.level}>{t.text}</p>)}
      </div>
    </div>
  );
}

function Controls({ navigation, room }: { navigation: Navigation; room: string }) {
  const toggleWatch = useGameStore(s => s.toggleWatch);
  const muted = useGameStore(s => s.muted);
  const toggleMute = useGameStore(s => s.toggleMute);
  return (
    <aside className="field-corner field-tracker">
      <div className="field-location" key={room}><MapPin size={14} /> {room}</div>
      <MiniRadar navigation={navigation} />
      <RouteLabel route={navigation.route} />
      <div className="field-controls">
        <button onClick={() => toggleWatch(true)}><kbd>Tab</kbd> 腕表</button>
        <button aria-label="暂停菜单" onClick={() => togglePause(true)}><Pause size={13} /> Esc</button>
        <button aria-label={muted ? '开启声音' : '静音'} onClick={toggleMute}>
          {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
      </div>
    </aside>
  );
}

// A shield can break on the same tick as HP loss. The last event shows
// the final outcome once, while the shield break still has its own sound.
function useImpact() {
  type Tone = 'shield' | 'guard' | 'hurt';
  const [impact, setImpact] = useState<{ id: number; tone: Tone; maskImage?: string } | null>(null);
  useEffect(() => {
    let id = 0, timeout: number | undefined;
    function mark(tone: Tone, angle?: number) {
      // World +X points right, +Z down. The oblique view shortens Z.
      // Sweep 60 degrees to either side. A hazard lights the whole rim.
      const bearing = angle === undefined ? undefined : Math.atan2(.803 * Math.sin(angle), Math.cos(angle));
      const maskImage = bearing === undefined ? undefined :
        `conic-gradient(from ${bearing + Math.PI / 6}rad, transparent, black 47deg 73deg, transparent 120deg)`;
      setImpact({ tone, maskImage, id: ++id });
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => setImpact(null), 420);
    }
    const hit = gameWorld.events.on('hit', e => {
      if (e.target === 'player') mark(e.guarded ? 'guard' : 'hurt', e.fromAngle);
    });
    const shield = gameWorld.events.on('shield_hit', e => mark('shield', e.fromAngle));
    return () => { hit(); shield(); window.clearTimeout(timeout); };
  }, []);
  return impact;
}

function Feedback({ snapshot }: { snapshot: WorldSnapshot }) {
  const { player, nearbyInteractable: near } = snapshot;
  const impact = useImpact();
  const [message, setMessage] = useState('');
  useEffect(() => {
    const bus = gameWorld.events;
    let timeout: number | undefined;
    function show(text: string) {
      setMessage(text);
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => setMessage(''), 1850);
    }
    const off = [
      bus.on('melee_swing', e => {
        if (e.bonus === 'interrupt') show('打断蓄力');
        if (e.bonus === 'refund') show(`命中 ${e.contacts} 名 · 灵力返还`);
      }),
      bus.on('reload', e => { if (e.state === 'perfect') show('完美换弹'); }),
      bus.on('parry', e => show(e.reflected ? '弹反 · 射弹反弹' : '精准弹反')),
      bus.on('shield_hit', e => { if (e.broken) show('护盾已破'); }),
      bus.on('enemy_death', e => show(`${e.name}　+${e.rewardPoints} 点`)),
      bus.on('rule_violation', e => show(e.mitigatedBySubstitute ? '替死纸人已生效' : '违背红烛规则')),
    ];
    return () => {
      window.clearTimeout(timeout);
      off.forEach(fn => fn());
    };
  }, []);

  if (!player) return null;
  const canReload = !player.perfectReloadUsed && player.reloadProgress <= PERFECT_WINDOW_END;
  return (
    <>
      {impact && <div key={impact.id} className="field-impact" aria-hidden="true"
        data-tone={impact.tone} style={{ maskImage: impact.maskImage }} />}
      <div className="field-context">
        {gameWorld.city && <CityDamage city={gameWorld.city} />}
        {message && <span className="field-callout">{message}</span>}
        {player.reloadProgress > 0 && <div className="field-reload">
          {canReload
            ? <span><kbd>R</kbd>{player.inPerfectReloadWindow ? '现在按下，完美换弹' : '进入金色区间再按一次'}</span>
            : <span>正在换弹</span>}
          <div className="field-slider">
            {canReload && <b style={{ left: PERFECT_WINDOW_START * 100 + '%', right: (1 - PERFECT_WINDOW_END) * 100 + '%' }} />}
            <i style={{left: player.reloadProgress * 100 + '%'}} />
          </div>
        </div>}
        {player.useItemProgress > 0 && <div className="field-reload">
          正在止血 <Gauge value={player.useItemProgress} max={1} />
        </div>}
        {near && <div className="field-prompt">
          {near.locked ? <Lock size={15} /> : near.hint.startsWith('[F]') && <kbd>F</kbd>}
          {near.hint.replace(/^\[F\]\s*/, '')}
        </div>}
      </div>
    </>
  );
}

export const DungeonHUD = memo(function DungeonHUD() {
  const snapshot = useGameStore(s => s.snapshot);
  const nav = useNavigation(snapshot);
  const { player, activeNoteModal, redCandle, paused, watchOpen } = snapshot;
  if (!player || snapshot.phase !== 'dungeon') return null;
  if (activeNoteModal && gameWorld.city && (activeNoteModal.shopId !== undefined || activeNoteModal.entrance || activeNoteModal.lostWard !== undefined))
    return <CityDialog city={gameWorld.city} note={activeNoteModal} />;
  if (activeNoteModal) return <NoteDialog note={activeNoteModal} />;
  if (paused) return <ExpeditionOverlay navigation={nav} />;
  if (watchOpen) return <GodWatchOverlay navigation={nav} />;

  const effect = redCandle.phase === 'active' ? 'candle'
    : player.hp / player.maxHp < .32 ? 'critical'
    : player.geneActiveSec > 0 ? 'gene'
    : player.sanity < 30 ? 'sanity' : '';
  return (
    <div className="field-ui field-hud" data-effect={effect}>
      <Mission snapshot={snapshot} />
      <Controls navigation={nav} room={snapshot.currentRoomName} />
      <Alerts snapshot={snapshot} />
      <Vitals player={player} occult={snapshot.dungeonId === 'huaiyin_manor'} />
      <Equipment player={player} />
      <Feedback snapshot={snapshot} />
    </div>
  );
});
