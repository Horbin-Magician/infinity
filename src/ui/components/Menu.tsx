import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, Expand, Minimize, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { DEATH_REVIVE_FEE, ZERO_KILL_REWARD } from '@/core/systems/SettlementSystem';
import { DEFAULT_MOTION } from '@/render/motionPreferences';
import { useReducedMotion } from '../useReducedMotion';
import { CONTROLS } from '../gameControls';
import { audioManager, gameWorld, useGameStore } from '../store';

export function Modal({ title, onClose, children }: {
  title: string; onClose: () => void; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog className="menu-dialog" aria-labelledby={id} ref={dialog}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <section>
        <header>
          <h2 id={id}>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="关闭"><X size={21} /></button>
        </header>
        {children}
      </section>
    </dialog>
  );
}

export function MuteButton() {
  const muted = useGameStore(s => s.muted);
  const toggle = useGameStore(s => s.toggleMute);
  const label = muted ? '开启声音' : '静音';
  return (
    <button className="icon-btn" title={label + ' (M)'} aria-label={label} onClick={toggle}>
      {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
    </button>
  );
}

export function FullscreenButton() {
  const [full, setFull] = useState(!!document.fullscreenElement);
  const [error, setError] = useState(false);
  useEffect(() => {
    const update = () => { setFull(!!document.fullscreenElement); setError(false); };
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  if (!document.fullscreenEnabled) return null;
  const label = full ? '退出全屏' : '全屏';
  return (
    <button className="icon-btn" title={label} aria-label={label} onClick={() => {
      const request = full ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      request.catch(() => setError(true));
    }}>
      {full ? <Minimize size={19} /> : <Expand size={19} />}
      {error && <span role="alert">浏览器未允许全屏</span>}
    </button>
  );
}

function MotionControls() {
  const motion = useGameStore(s => s.motion);
  const setMotion = useGameStore(s => s.setMotion);
  const { reduced, system } = useReducedMotion();
  const defaults = motion.follow === DEFAULT_MOTION.follow && motion.shake === DEFAULT_MOTION.shake && !motion.reduced;
  return (
    <div className="menu-motion" role="group" aria-label="镜头与动效">
      <div className="menu-motion-head">
        <h3>镜头与动效</h3>
        <button disabled={defaults} onClick={() => setMotion(DEFAULT_MOTION)}>
          <RotateCcw size={13} />恢复默认
        </button>
      </div>
      {([['follow', '镜头跟随准星'], ['shake', '镜头震动']] as const).map(([key, label]) => {
        const percent = reduced ? 0 : Math.round(motion[key] * 100);
        return <div className="menu-motion-row" key={key}>
          <label htmlFor={'motion-' + key}>{label}</label>
          <input type="range" id={'motion-' + key} min={0} max={100} step={5} disabled={reduced}
            value={percent} aria-valuetext={percent + '%'}
            onChange={e => setMotion({ [key]: Number(e.target.value) / 100 })} />
          <output htmlFor={'motion-' + key}>{percent}%</output>
        </div>;
      })}
      <label className="menu-motion-toggle">
        <input type="checkbox" checked={reduced} disabled={system}
          onChange={e => setMotion({ reduced: e.target.checked })} />
        减少动态效果
        {system && <small>系统已开启</small>}
      </label>
      <p>{reduced ? '镜头保持居中，关闭震动和闪避拖尾，保留招式预警。'
        : '跟随设为 0% 时角色保持居中。调低震动不会改变瞄准位置。'}</p>
    </div>
  );
}

export function Settings({ onClose }: { onClose: () => void }) {
  const { muted, volume, setVolume, enterHub, returnToTitle, snapshot } = useGameStore();
  const [reset, setReset] = useState(false);
  const value = muted ? 0 : Math.round(volume * 100);
  const title = snapshot.phase === 'title';
  const dungeon = snapshot.phase === 'dungeon';
  return (
    <Modal title={reset ? '全新轮回' : '游戏设置'} onClose={onClose}>
      {reset ? <>
        <p className="warn"><AlertTriangle size={18} />将清空本地的装备、奖励点和全部远征纪录。</p>
        <p>可先在主神空间的「修复与储物」导出备份。覆盖后无法撤销。</p>
        <div className="menu-options">
          <button className="action" autoFocus onClick={() => setReset(false)}>保留进度</button>
          <button className="warn quiet" onClick={() => enterHub(true)}>确认清空并开始</button>
        </div>
      </> : <>
        <div className="menu-sound">
          <MuteButton />
          <label htmlFor="volume">主音量</label>
          <input type="range" id="volume" min={0} max={100} value={value}
            onChange={e => setVolume(Number(e.target.value) / 100)}
            onPointerUp={() => audioManager.playUiSound('click')} />
          <output>{value}%</output>
        </div>
        <p>按 M 可快速静音。切换到其他窗口会暂停远征。</p>
        <MotionControls />
        {!dungeon && <>
          <h3>轮回档案</h3>
          <p>{snapshot.save.reincarnatorName}　·　已撤离 {snapshot.save.expeditionRecord.extractions} 次　·　{snapshot.save.points} 点</p>
          <p>{gameWorld.canPersistSave() ? '整备和结算后自动保存。关闭页面会丢失本局进度。' :
            '当前进度只保存在内存中。关闭页面前请在「修复与储物」导出备份。'}</p>
        </>}
        <div className="menu-options">
          {dungeon ? <span className="menu-frozen">远征已暂停</span> : title
            ? <button className="quiet" onClick={() => setReset(true)}><RotateCcw size={16} />全新轮回</button>
            : <button className="quiet" onClick={returnToTitle}>返回标题</button>}
          <button className="action" onClick={onClose}>完成</button>
        </div>
      </>}
    </Modal>
  );
}

export function Guide({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="轮回指南" onClose={onClose}>
      <p className="invitation">“想明白生命的意义吗？想要真正地活着吗？”</p>
      <p>每轮从难度 1 开始。出征前，主神从当前难度随机抽取一个位面。成功撤离后难度升一级，通过最高难度后进入下一轮。</p>
      <p>第一站从临湾市开始。接听市话、完成委托，在街上搜索补给，再从地面进入蜂巢。腕表里能找到街区和商店。</p>
      <p>每关有三种结局。在简报或腕表里选择路线，锁定前可以自由切换，已完成的步骤会保留。靠近目标按 F 交互。</p>
      <p>常规路线完成三个目标后启动机关，周旋到光柱开启或击败首领。也可以跟随蓝色标记避开首领，或选择红色标记直接挑战。主动引战后必须击败首领。</p>
      <p>沿途搜刮补给箱，按 Tab 打开腕表规划路线，也可以接取限时的回声追迹。</p>
      <p>按住 Shift 压低脚步，留意左下角的追击提示。跑过门框后按 F 关门，换条路走。零击杀撤离额外获得 {ZERO_KILL_REWARD} 点。</p>
      <h3>键鼠操作</h3>
      <div className="menu-keys">
        {CONTROLS.map(([key, label]) => <span key={key}><kbd>{key}</kbd>{label}</span>)}
      </div>
      <p>腕表只会减缓时间。按 Esc 可完全暂停。死亡、超时或放弃后，先保留 35% 的战斗和搜刮奖励。支付 {DEATH_REVIVE_FEE} 点复活后，返回主神空间重新抽取同难度位面。点数不足时本轮结束，重置装备和货币。</p>
      <div className="menu-options"><button className="action" onClick={onClose}>知道了</button></div>
    </Modal>
  );
}
