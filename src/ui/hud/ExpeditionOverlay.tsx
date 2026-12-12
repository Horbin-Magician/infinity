import { useState } from 'react';
import { AlertTriangle, Clock3, MapPin, Pause, Play, Radio, Volume2, VolumeX } from 'lucide-react';
import { ANOMALIES } from '@/core/systems/ExpeditionSystem';
import { DEATH_REVIVE_FEE } from '@/core/systems/SettlementSystem';
import { FullscreenButton } from '../components/Menu';
import { RealmArt } from '../components/RealmArt';
import { audioManager, gameWorld, useGameStore } from '../store';
import { FieldDialog } from './FieldDialog';
import { MiniRadar, RouteLabel, type Navigation } from './MiniRadar';
import { clockText, missionCopy } from './navigation';
import { CONTROLS as controls } from '../gameControls';

const intel: Record<string, string> = {
  abyss_hive: '枪声会引来感染者。按住 Shift 潜行，绕开东侧毒雾。',
  huaiyin_manor: '红烛熄灭时立刻停步、停手。收齐三封书信可和平超度。',
  zero_express: '甲板有逆风。按 F 开关车厢门，阻断视线。',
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
  const { expedition, quest, echo } = snapshot;
  const { dungeon } = gameWorld;
  if (!snapshot.paused || !expedition || !dungeon || !quest) return null;
  const anomaly = ANOMALIES[expedition.anomalyIndex]!;
  const brief = quest.timeRemainingSec === dungeon.timeLimitSec;
  const mission = missionCopy(dungeon, quest);
  const dismiss = () => setConfirmAbort(false);

  return (
    <FieldDialog mode="pause" label={brief ? '远征简报' : '暂停菜单'} onCancel={confirmAbort ? dismiss : undefined}>
      <RealmArt id={dungeon.id} />
      <header>
        <Pause size={15} fill="currentColor" /> {brief ? '远征简报' : '已暂停'} · 时间冻结
        <span>第 {snapshot.save.runCount + 1} 次轮回</span>
        <FullscreenButton />
        <button onClick={toggleMute} title="M">
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          {muted ? '开启声音' : '静音'}
        </button>
      </header>
      <div className="field-pause-body">
        <div>
          <div className="field-title">
            <h2>{dungeon.name}</h2>
            <samp><Clock3 size={16} /> {clockText(quest.timeRemainingSec)}</samp>
          </div>
          <h3>{mission.title}</h3>
          <p>{mission.description}</p>
          <p>{intel[dungeon.id]}</p>
          <p><strong>{anomaly.name}</strong>　{anomaly.description}</p>
          {echo && echo.status === 'available' && !quest.extractionActive && (
            <p className="field-echo"><Radio size={15} /> 出发后按 Tab 打开腕表，可接取限时回声追迹。</p>
          )}
          {echo?.status === 'active' && <p className="field-echo">
            <Radio size={15} /> 回声追迹　{echo.progress}/{echo.stages.length}　{clockText(echo.remainingSec)}
          </p>}
        </div>
        <div className="field-preview">
          <div className="field-location">
            <MapPin size={15} /> {snapshot.currentRoomName}
            <RouteLabel route={navigation.route} />
          </div>
          <MiniRadar detailed navigation={navigation} />
        </div>
      </div>
      <div className="field-guide">
        {controls.map(([key, action]) => <span key={key}><kbd>{key}</kbd>{action}</span>)}
      </div>
      {confirmAbort ? (
        <footer className="field-abandon">
          <p><AlertTriangle size={16} /> 复活扣 {DEATH_REVIVE_FEE} 点，仅保留 35% 战斗和搜刮点。支线、回声奖励与任务物品无法带回。
            {snapshot.debtModeActive && snapshot.save.debtStrikes >= 1 && '若结算后仍欠债，将重置装备与货币。'}
          </p>
          <button data-initial onClick={dismiss}>取消 <kbd>Esc</kbd></button>
          <button className="field-danger" onClick={abortRun}>确认放弃本局</button>
        </footer>
      ) : (
        <footer>
          <button className="field-action" data-initial onClick={() => togglePause(false)}>
            <Play size={16} fill="currentColor" /> {brief ? '开始远征' : '继续远征'} <kbd>Esc</kbd>
          </button>
          <span>靠近目标按 F 交互 · 腕表可切换导航</span>
          <button className="field-abort" onClick={() => setConfirmAbort(true)}>放弃远征并紧急复活</button>
        </footer>
      )}
    </FieldDialog>
  );
}
