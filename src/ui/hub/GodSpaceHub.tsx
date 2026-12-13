import { useEffect, useRef, useState, type RefObject } from 'react';
import { ArrowLeftRight, ChevronRight, CircleDollarSign, Focus, Pause, Play, Rotate3D, RotateCcw, Settings2, ShieldAlert, X } from 'lucide-react';
import type { TravellerView } from '@/render/ThreeViewport';
import { getBloodline, getWeapon, SIDE_QUEST_RANKS } from '@/data';
import { FullscreenButton, MuteButton, Settings } from '../components/Menu';
import { audioManager, useGameStore } from '../store';
import { useReducedMotion } from '../useReducedMotion';
import { HubDeployTab } from './HubDeployTab';
import { HubExchangeTab } from './HubExchangeTab';
import { HubRepairTab } from './HubRepairTab';
import { HubOverviewTab } from './HubOverviewTab';
import { HUB_FUNCTIONS, type HubTab, type Category } from './hubNavigation';
import './hub.css';

function Notifications() {
  const toasts = useGameStore(s => s.snapshot.toasts);
  return (
    <div className="hub-feed" role="status">
      {toasts.slice(-2).map(t => <p key={t.id} data-tone={t.level}>{t.text}</p>)}
    </div>
  );
}

export function GodSpaceHub({ travellerView }: { travellerView: RefObject<TravellerView | null> }) {
  const save = useGameStore(s => s.snapshot.save);
  const [tab, setTab] = useState<HubTab>('deploy');
  const [settings, showSettings] = useState(false);
  const [view, inspect] = useState<TravellerView | null>(null);
  const { reduced } = useReducedMotion();
  const drag = useRef(0);
  const turntable = useRef<HTMLDivElement>(null);
  const inspectButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const equipment = save.equippedWeaponIds;
  const slot = view?.slot === 1 && equipment[1] ? 1 : 0;
  const item = getWeapon(view?.previewId ?? equipment[slot]!);
  const enterView = (previewId?: string) => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    const angle = previewId ? (getWeapon(previewId).slotType === 'melee' ? .97 : -.5) : 0;
    inspect({ angle, close: false, slot: 0, previewId,
      pose: previewId ? 'ready' : 'idle', paused: reduced });
    requestAnimationFrame(() => turntable.current?.focus({ preventScroll: true }));
  };
  const leaveView = () => {
    inspect(null);
    requestAnimationFrame(() => {
      const previous = returnFocus.current;
      (previous?.isConnected && previous !== document.body ? previous : inspectButton.current)?.focus({ preventScroll: true });
    });
  };
  const adjust = (changes: Partial<TravellerView>) => {
    const current = travellerView.current;
    if (current) inspect({ ...current, ...changes });
  };
  useEffect(() => {
    // Keep continuous pointer input off the React render path. The mutable
    // camera belongs to the renderer, never mutate the React state object.
    travellerView.current = view ? { ...view } : null;
    return () => { travellerView.current = null; };
  }, [travellerView, view]);
  useEffect(() => {
    if (!view) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      leaveView();
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [view]);
  useEffect(() => {
    // Hold once when motion is reduced. Explicit playback is still allowed.
    if (reduced && travellerView.current) adjust({ paused: true });
  }, [reduced]);
  const [category, setCategory] = useState<Category>('supplies');
  const navigate = (id: HubTab) => {
    audioManager.playUiSound('click');
    setTab(id);
  };
  return (
    <>
      <header className="hub-header">
        <div className="hub-identity">
          <img src="/eclipse.svg" alt="" />
          <h1>主神空间</h1>
          <span>第 {save.cycle.number} 次轮回</span>
          <button ref={inspectButton} className="hub-inspect" aria-pressed={!!view}
            aria-label={view ? '退出近览' : '近览旅人'} title={view ? '退出近览 (Esc)' : '近览旅人'}
            onClick={() => view ? leaveView() : enterView()}>
            {view ? <X size={17} /> : <Rotate3D size={17} />}
            <b>{view ? '退出近览' : '近览旅人'}</b>
          </button>
        </div>
        <div className="hub-wallet">
          <strong className={save.points < 0 ? 'warn' : ''}>
            <CircleDollarSign size={19} /><span>奖励点</span> {save.points.toLocaleString()}
          </strong>
          <div className="hub-ranks" title="支线剧情可在兑换时自动拆分，1 个高阶可抵 3 个低阶">
            <span>支线剧情</span>
            {SIDE_QUEST_RANKS.map(rank => <b key={rank} data-empty={!save.sideQuests[rank]}>
              {rank} <em>{save.sideQuests[rank]}</em>
            </b>)}
          </div>
          <MuteButton /><FullscreenButton />
          <button aria-label="游戏设置" title="游戏设置" className="icon-btn" onClick={() => showSettings(true)}>
            <Settings2 size={19} />
          </button>
        </div>
      </header>
      {view ? <section className="hub-model" aria-label="旅人近览">
        <div ref={turntable} className="hub-turntable" tabIndex={0} role="group"
          aria-label="拖动或按左右方向键旋转旅人，双击切换特写"
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            drag.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={e => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId) || !travellerView.current) return;
            travellerView.current.angle += (e.clientX - drag.current) * .012;
            drag.current = e.clientX;
          }}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (!e.repeat) adjust({ close: !view.close });
              return;
            }
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            if (travellerView.current) travellerView.current.angle += e.key === 'ArrowRight' ? .18 : -.18;
          }}
          onDoubleClick={() => adjust({ close: !view.close })} />
        <footer>
          <span className="hub-rotate-hint"><Rotate3D size={15} />拖动旋转</span>
          <div className="hub-poses" role="group" aria-label="动作预览">
            {([['idle', '待机'], ['run', '跑动'], ['ready', item.slotType === 'melee' ? '格挡' : '瞄准'],
              ['strike', '出招']] as const).map(([pose, label]) =>
              <button key={pose} aria-pressed={view.pose === pose} onClick={() => adjust({ pose })}>{label}</button>)}
            <button aria-label={view.paused ? '播放动作' : '定格动作'} title={view.paused ? '播放动作' : '定格动作'}
              onClick={() => adjust({ paused: !view.paused })}>
              {view.paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
          </div>
          <div className="hub-gear">
            <button title="重置视角" aria-label="重置视角" onClick={() => adjust({ angle: 0, close: false })}>
              <RotateCcw size={17} />
            </button>
            <button disabled={!view.previewId && !equipment[1]}
              title={view.previewId ? '返回当前装备' : '切换展示装备，不更改出战配置'}
              onClick={() => adjust({ slot: view.previewId || slot ? 0 : 1, previewId: undefined })}>
              {view.previewId ? <small>预览</small> : equipment[1] && <ArrowLeftRight size={16} />} {item.name}
            </button>
            <button title={view.close ? '查看全身' : '面部特写'} aria-label={view.close ? '查看全身' : '面部特写'}
              aria-pressed={view.close} onClick={() => adjust({ close: !view.close })}>
              <Focus size={18} />
            </button>
          </div>
        </footer>
      </section> : <button className="hub-profile" onClick={() => navigate('overview')}>
        <span>{save.reincarnatorName}<i />已撤离 {save.expeditionRecord.extractions} 次<ChevronRight size={15} /></span>
        <small>{getBloodline(save.equippedBloodlineId).name}　·　{save.equippedWeaponIds.filter(Boolean).map(id => getWeapon(id!).name).join(' / ')}</small>
      </button>}
      <main className="hub-terminal">
        <nav className="hub-dock" aria-label="主神空间功能">
          {HUB_FUNCTIONS.map(({ id, label, icon: Icon }) => (
            <button key={id} aria-pressed={tab === id} aria-controls="hub-content"
              onClick={() => navigate(id)} onMouseEnter={() => audioManager.playUiSound('hover')}>
              <Icon size={18} />{label}
              {id === 'repair' && save.activeTraumas.length > 0 && <sup>{save.activeTraumas.length}</sup>}
            </button>
          ))}
        </nav>
        {save.points < 0 && (
          <div className="debt-alert"><ShieldAlert size={16} />
            旧档欠款 · 撤离收益翻倍，若无法支付复活费用则本轮结束
          </div>
        )}
        <section id="hub-content" key={tab} aria-label={HUB_FUNCTIONS.find(f => f.id === tab)?.label}>
          {tab === 'deploy' && <HubDeployTab save={save} />}
          {tab === 'overview' && <HubOverviewTab save={save} onNavigate={navigate} exchange={id => { setCategory(id); navigate('exchange'); }} />}
          {tab === 'exchange' && <HubExchangeTab save={save} initial={category} previewId={view?.previewId}
            preview={id => view?.previewId === id ? leaveView() : enterView(id)} />}
          {tab === 'repair' && <HubRepairTab save={save} />}
        </section>
      </main>
      <Notifications />
      {settings && <Settings onClose={() => showSettings(false)} />}
    </>
  );
}
