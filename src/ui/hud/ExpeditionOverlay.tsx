import { CityPause } from './CityHUD';
import { useRef, useState } from 'react';
import { AlertTriangle, Clock3, MapPin, Pause, Play, Radio, Settings2, Volume2, VolumeX } from 'lucide-react';
import { ANOMALIES } from '@/core/systems/ExpeditionSystem';
import { DEATH_REVIVE_FEE, previewRevival } from '@/core/systems/SettlementSystem';
import { FullscreenButton, Settings } from '../components/Menu';
import { RealmArt } from '../components/RealmArt';
import { audioManager, gameWorld, useGameStore } from '../store';
import { FieldDialog } from './FieldDialog';
import { RoutePicker } from './RoutePicker';
import { MiniRadar, RouteLabel, type Navigation } from './MiniRadar';
import { clockText, missionCopy } from './navigation';
import { CONTROLS as controls } from '../gameControls';

const intel: Record<string, string> = {
  abyss_hive: '按住 Shift 潜行，关门后换路能甩开感染者。',
  huaiyin_manor: '烛灭时停步停手。门房香炉能给凡铁附上朱砂。',
  zero_express: '甲板风向朝西，按 F 关门能阻断视线。',
};

export function togglePause(paused: boolean) {
  audioManager.playUiSound('confirm');
  gameWorld.togglePause(paused);
  useGameStore.getState().syncSnapshot();
}

export function ExpeditionOverlay({ navigation }: { navigation: Navigation }) {
  const snapshot = useGameStore(s => s.snapshot);
  const muted = useGameStore(s => s.muted);
  const toggleMute = useGameStore(s => s.toggleMute);
  const abortRun = useGameStore(s => s.abortRun);
  const [confirmAbort, setConfirmAbort] = useState(false);
  const [settings, showSettings] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const { expedition, quest, echo } = snapshot;
  const { dungeon, city } = gameWorld;
  if (!snapshot.paused || !expedition || !dungeon || !quest) return null;
  const anomaly = ANOMALIES[expedition.anomalyIndex]!;
  const { retained, shortfall } = previewRevival(snapshot.save.points, quest.pointsEarnedInRun);
  const brief = !city && quest.timeRemainingSec === dungeon.timeLimitSec;
  const mission = missionCopy(dungeon, quest);
  const dismiss = () => setConfirmAbort(false);

  return (<>
    <FieldDialog mode="pause" label={brief ? '远征简报' : '暂停菜单'} onCancel={confirmAbort ? dismiss : undefined}>
      <RealmArt id={dungeon.id} />
      <header>
        <Pause size={15} fill="currentColor" /> {brief ? '远征简报' : '已暂停'} · 时间冻结
        <span>第 {snapshot.save.cycle.number} 次轮回 · 难度 {dungeon.difficulty}</span>
        <FullscreenButton />
        <button onClick={toggleMute} title="M">
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          {muted ? '开启声音' : '静音'}
        </button>
        <button ref={settingsButton} onClick={() => showSettings(true)}
          title="游戏设置" aria-label="游戏设置"><Settings2 size={17} /></button>
      </header>
      <div className="field-pause-body">
        <div>
          <div className="field-title">
            <h2>{city ? '临湾市' : dungeon.name}</h2>
            <samp><Clock3 size={16} /> {clockText(quest.timeRemainingSec)}</samp>
          </div>
          {city ? <CityPause city={city} /> : <>
          {brief && <p className="field-story">{dungeon.briefingTeaser}</p>}
          <RoutePicker dungeon={dungeon} quest={quest} navigation={navigation} />
          {!brief && <h3>{mission.title}</h3>}
          <p>{mission.description}</p>
          <p>{intel[dungeon.id]}</p>
          </>}
          <p><strong>{anomaly.name}</strong>　{anomaly.description}</p>
          {echo && echo.status === 'available' && !quest.committedRoute && (
            <p className="field-echo"><Radio size={15} /> 锁定路线前按 Tab，可接取限时回声追迹。</p>
          )}
          {echo?.status === 'active' && <p className="field-echo">
            <Radio size={15} /> 回声追迹　{echo.progress}/{echo.stages.length}　{clockText(echo.remainingSec)}
          </p>}
        </div>
        <div className="field-preview">
          <div className="field-location">
            <MapPin size={15} /> {snapshot.currentRoomName}
            {navigation.route && <RouteLabel route={navigation.route} />}
          </div>
          <MiniRadar detailed navigation={navigation} />
        </div>
      </div>
      <div className="field-guide">
        {controls.map(([key, action]) => <span key={key}><kbd>{key}</kbd>{action}</span>)}
      </div>
      {confirmAbort ? (
        <footer className="field-abandon">
          <p><AlertTriangle size={16} /> 保留 35% 战斗和搜刮点（{retained} 点），失去本局支线、回声奖励与任务物品。
            {shortfall > 0 ? `复活还差 ${shortfall} 点，放弃将结束本轮并重置装备和货币。`
              : `支付 ${DEATH_REVIVE_FEE} 点复活，返回主神空间重新抽取同难度位面。`}
          </p>
          <button data-initial onClick={dismiss}>取消 <kbd>Esc</kbd></button>
          <button className="field-danger" onClick={abortRun}>确认放弃本局</button>
        </footer>
      ) : (
        <footer>
          <button className="field-action" data-initial onClick={() => togglePause(false)}>
            <Play size={16} fill="currentColor" /> {brief ? '开始远征' : '继续远征'} <kbd>Esc</kbd>
          </button>
          <span>{city ? '靠近柜台或电话按 F 交互' : '靠近目标按 F 交互 · 锁定前可随时换路线'}</span>
          <button className="field-abort" onClick={() => setConfirmAbort(true)}>放弃远征</button>
        </footer>
      )}
    </FieldDialog>
    {settings && <Settings onClose={() => {
      showSettings(false);
      requestAnimationFrame(() => settingsButton.current?.focus({ preventScroll: true }));
    }} />}
  </>);
}
