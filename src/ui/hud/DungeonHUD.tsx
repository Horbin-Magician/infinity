import { memo, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Clock3, Crosshair, Lock, MapPin, Pause, Radio,
  Skull, Sparkles, Volume2, VolumeX,
} from 'lucide-react';
import { ANOMALIES } from '@/core/systems/ExpeditionSystem';
import { PERFECT_WINDOW_END, PERFECT_WINDOW_START } from '@/core/systems/CombatSystem';
import type { WorldSnapshot } from '@/core/types';
import { RULE_MAP } from '@/data/index';
import { gameWorld, useGameStore } from '../store';
import { GodWatchOverlay } from '../watch/GodWatchOverlay';
import { Equipment, Gauge, Vitals } from './Equipment';
import { ExpeditionOverlay, togglePause } from './ExpeditionOverlay';
import { NoteDialog } from './FieldDialog';
import { MiniRadar, RouteLabel, type Navigation } from './MiniRadar';
import { clockText, milestones, missionCopy, planRoute } from './navigation';

function useNavigation(snapshot: WorldSnapshot): Navigation {
  const [pinId, pin] = useState<string | null>(null);
  const { nav, player, dungeon, interactables } = gameWorld;
  const echo = snapshot.echo;
  const targets = useMemo(() => milestones(interactables, echo),
    [interactables, snapshot.quest?.mainObjectiveProgress, echo?.status, echo?.progress]);
  const pinned = targets.some(t => t.id === pinId) ? pinId : null;
  const canExit = Boolean(snapshot.quest?.mainReadyToExtract);
  const doors = interactables.filter(item => item.kind === 'door' && !item.doorOpen).map(i => i.id).join();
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
  const anomaly = ANOMALIES[expedition.anomalyIndex]!;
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
        <samp>{quest.mainObjectiveProgress}/{quest.mainObjectiveTarget}</samp>
      </div>
      <p className="field-rules">{anomaly.name} · {snapshot.activeRules.map(id => RULE_MAP.get(id)?.shortLabel).join(' · ')}</p>
      <div className="field-score">
        <Crosshair size={13} />{quest.kills}
        <Sparkles size={13} />+{quest.pointsEarnedInRun}
        {!!quest.completedSideQuestIds.length && '　支线 ' + quest.completedSideQuestIds.length}
      </div>
      {echo?.status === 'active' && <div className="field-row field-echo">
        <Radio size={14} /> 回声 {echo.progress}/{echo.stages.length} · {echo.stages[echo.progress]?.roomName}
        <samp className={echo.remainingSec <= 10 ? 'field-danger' : ''}>{clockText(echo.remainingSec)}</samp>
      </div>}
      {echo?.status === 'complete' && <div className="field-echo">回声已收录 · 撤离后 +{echo.rewardPoints} 点</div>}
    </aside>
  );
}

function Alerts({ snapshot }: { snapshot: WorldSnapshot }) {
  const { activeBoss, redCandle, quest, toasts } = snapshot;
  const priority = activeBoss || redCandle.phase !== 'calm';
  return (
    <div className="field-alerts">
      {redCandle.phase !== 'calm' && (
        <div className={'field-candle ' + (redCandle.phase === 'active' ? 'field-danger' : 'field-main')}>
          <AlertTriangle size={17} />
          {redCandle.phase === 'active' ? '红烛已熄 · 禁止移动和攻击' : '红烛将熄 · 准备停步'}
          <samp>{redCandle.timer.toFixed(1)} s</samp>
        </div>
      )}
      {quest?.extractionActive && <div className="field-countdown">
        {quest.extractionRemainingSec > 0
          ? <>坚守 <samp>{quest.extractionRemainingSec.toFixed(1)} s</samp></>
          : '回归光柱已开启'}
      </div>}
      {activeBoss && <div className="field-boss">
        <div className="field-row">
          <Skull size={17} /> {activeBoss.name}
          <samp>{Math.ceil(activeBoss.hp)} / {activeBoss.maxHp}</samp>
        </div>
        <Gauge value={activeBoss.hp} max={activeBoss.maxHp} />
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

function Feedback({ snapshot }: { snapshot: WorldSnapshot }) {
  const { player, nearbyInteractable: near } = snapshot;
  const [hit, setHit] = useState(0);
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
      bus.on('hit', e => { if (e.target === 'player') setHit(n => n + 1); }),
      bus.on('reload', e => { if (e.state === 'perfect') show('完美换弹'); }),
      bus.on('parry', e => show(e.reflected ? '弹反 · 射弹反弹' : '精准弹反')),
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
      {hit > 0 && <div key={hit} className="field-impact" />}
      <div className="field-context">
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
