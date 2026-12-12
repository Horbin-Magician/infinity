import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, Expand, Minimize, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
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

export function Settings({ onClose }: { onClose: () => void }) {
  const { muted, volume, setVolume, enterHub, returnToTitle, snapshot } = useGameStore();
  const [reset, setReset] = useState(false);
  const value = muted ? 0 : Math.round(volume * 100);
  const title = snapshot.phase === 'title';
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
        <h3>轮回档案</h3>
        <p>{snapshot.save.reincarnatorName}　·　已撤离 {snapshot.save.expeditionRecord.extractions} 次　·　{snapshot.save.points} 点</p>
        <p>{gameWorld.canPersistSave() ? '整备和结算后自动保存。关闭页面会丢失本局进度。' :
          '当前进度只保存在内存中。关闭页面前请在「修复与储物」导出备份。'}</p>
        <div className="menu-options">
          {title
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
      <p>每次轮回，你都要在时限内找到三个主线目标，沿腕表路线返回撤离点。按 F 启动机关，撑到光柱出现后进入光柱。</p>
      <p>首次建议前往深渊蜂巢。沿途搜刮补给箱，按 Tab 打开腕表规划路线，也可以接取限时的回声追迹。</p>
      <h3>键鼠操作</h3>
      <div className="menu-keys">
        {CONTROLS.map(([key, label]) => <span key={key}><kbd>{key}</kbd>{label}</span>)}
      </div>
      <p>腕表只会减缓时间。按 Esc 可完全暂停。死亡或超时扣除 500 点，只保留 35% 的战斗和搜刮奖励。</p>
      <div className="menu-options"><button className="action" onClick={onClose}>知道了</button></div>
    </Modal>
  );
}
