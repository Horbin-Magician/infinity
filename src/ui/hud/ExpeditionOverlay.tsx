import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { ANOMALIES } from '@/core/systems/ExpeditionSystem';
import { audioManager, gameWorld, useGameStore } from '../store';

export function ExpeditionOverlay() {
  const snapshot = useGameStore((s) => s.snapshot);
  const sync = useGameStore((s) => s.syncSnapshot);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const abortRun = useGameStore((s) => s.abortRun);
  const [confirmAbort, setConfirmAbort] = useState(false);
  const run = snapshot.expedition;
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (snapshot.paused) dialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [snapshot.paused]);
  if (snapshot.phase !== 'dungeon' || !run) return null;
  const anomaly = ANOMALIES[run.anomalyIndex]!;
  const act = (fn: () => void) => {
    audioManager.playUiSound('confirm');
    fn();
    sync();
  };
  const resume = () => {
    setConfirmAbort(false);
    act(() => gameWorld.togglePause(false));
  };

  return (
    <>
      <div className="expedition-status">
        <span title={anomaly.description}>{anomaly.name}</span>
        <button onClick={() => act(() => gameWorld.togglePause(true))} aria-label="暂停菜单">
          <Pause size={13} /> ESC
        </button>
      </div>
      {snapshot.paused && (
        <div
          className="expedition-scrim"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expedition-title"
        >
          <section
            ref={dialogRef}
            onKeyDown={(e) => {
              if (e.key !== 'Tab') return;
              const buttons =
                dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
              if (!buttons?.length) return;
              const first = buttons[0]!,
                last = buttons[buttons.length - 1]!;
              if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
              }
              if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
              }
            }}
            className="expedition-dialog"
          >
            <div className="expedition-dialog-top">
              <span>主神链接 / 时间已冻结</span>
              <span>轮回 {String(snapshot.save.runCount + 1).padStart(2, '0')}</span>
            </div>
            <h2 id="expedition-title">归途尚未结束</h2>
            <p className="expedition-lead">
              {anomaly.name}：{anomaly.description}
            </p>
            <p className="expedition-lead">
              {gameWorld.dungeon?.mainQuest.description} 雷达金色圆点标记主线；靠近物件按
              F。战斗时保持移动，空弹切换消防斧。
            </p>
            <div className="control-guide">
              <span>
                <kbd>WASD</kbd> 移动
              </span>
              <span>
                <kbd>鼠标</kbd> 瞄准 / 开火
              </span>
              <span>
                <kbd>Space</kbd> 闪避
              </span>
              <span>
                <kbd>F</kbd> 交互
              </span>
              <span>
                <kbd>R</kbd> 换弹 / 完美换弹
              </span>
              <span>
                <kbd>X</kbd> 切换武器
              </span>
              <span>
                <kbd>Shift</kbd> 潜行
              </span>
              <span>
                <kbd>1–4</kbd> 消耗品
              </span>
              <span>
                <kbd>G</kbd> 基因锁
              </span>
              <span>
                <kbd>Tab</kbd> 战术腕表（慢动作）
              </span>
            </div>
            <div className="expedition-actions">
              <button className="expedition-primary" onClick={resume}>
                <Play size={16} />
                继续远征
              </button>
              <button onClick={toggleMute}>
                {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                {muted ? '开启声音' : '静音'}
              </button>
            </div>
            {confirmAbort ? (
              <div className="abort-confirm">
                <p>紧急复活将扣除 500 点，本局支线奖励与任务物品不会带回。</p>
                <button
                  onClick={() => {
                    setConfirmAbort(false);
                    abortRun();
                  }}
                >
                  确认放弃本局
                </button>
                <button onClick={() => setConfirmAbort(false)}>取消</button>
              </div>
            ) : (
              <button className="expedition-abort" onClick={() => setConfirmAbort(true)}>
                放弃远征并紧急复活
              </button>
            )}
          </section>
        </div>
      )}
    </>
  );
}
