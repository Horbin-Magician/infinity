import { useEffect, useRef, useState, type RefObject } from 'react';
import { ArrowLeftRight, ChevronRight, CircleDollarSign, Focus, Rotate3D, RotateCcw, Settings2, ShieldAlert, X } from 'lucide-react';
import type { TravellerView } from '@/render/ThreeViewport';
import { getBloodline, getWeapon, SIDE_QUEST_RANKS, VALIDATED_DUNGEONS } from '@/data';
import { FullscreenButton, MuteButton, Settings } from '../components/Menu';
import { audioManager, useGameStore } from '../store';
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
  const last = useGameStore(s => s.snapshot.lastRunResult);
  const [tab, setTab] = useState<HubTab>('deploy');
  const [selected, select] = useState(last?.dungeonId ?? VALIDATED_DUNGEONS[0]!.id);
  const [settings, showSettings] = useState(false);
  const [view, inspect] = useState<TravellerView | null>(null);
  const drag = useRef(0);
  const turntable = useRef<HTMLDivElement>(null);
  const inspectButton = useRef<HTMLButtonElement>(null);
  const equipment = save.equippedWeaponIds;
  const slot = view?.slot === 1 && equipment[1] ? 1 : 0;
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
      inspect(null);
      inspectButton.current?.focus();
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [view]);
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
          <span>第 {save.runCount + 1} 次轮回</span>
          <button ref={inspectButton} className="hub-inspect" aria-pressed={!!view}
            aria-label={view ? '退出近览' : '近览旅人'} title={view ? '退出近览 (Esc)' : '近览旅人'}
            onClick={() => {
              inspect(view ? null : { angle: 0, close: false, slot: 0 });
              if (!view) requestAnimationFrame(() => turntable.current?.focus());
            }}>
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
          <small>拖动旋转</small>
          <div>
            <button title="重置视角" aria-label="重置视角" onClick={() => adjust({ angle: 0, close: false })}>
              <RotateCcw size={17} />
            </button>
            <button disabled={!equipment[1]} title="切换展示装备，不更改出战配置"
              onClick={() => adjust({ slot: slot ? 0 : 1 })}>
              {equipment[1] && <ArrowLeftRight size={16} />} {getWeapon(equipment[slot]!).name}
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
            偿债中 · 撤离收益翻倍　{save.debtStrikes ? '再次失败将重置装备与货币' : '连续失败两次将重置装备与货币'}
          </div>
        )}
        <section id="hub-content" key={tab} aria-label={HUB_FUNCTIONS.find(f => f.id === tab)?.label}>
          {tab === 'deploy' && <HubDeployTab save={save} selected={selected} select={select} />}
          {tab === 'overview' && <HubOverviewTab save={save} onNavigate={navigate} exchange={id => { setCategory(id); navigate('exchange'); }} />}
          {tab === 'exchange' && <HubExchangeTab save={save} initial={category} />}
          {tab === 'repair' && <HubRepairTab save={save} />}
        </section>
      </main>
      <Notifications />
      {settings && <Settings onClose={() => showSettings(false)} />}
    </>
  );
}
