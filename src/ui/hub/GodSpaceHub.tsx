import { useState } from 'react';
import { ChevronRight, CircleDollarSign, Settings2, ShieldAlert } from 'lucide-react';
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

export function GodSpaceHub() {
  const save = useGameStore(s => s.snapshot.save);
  const last = useGameStore(s => s.snapshot.lastRunResult);
  const [tab, setTab] = useState<HubTab>('deploy');
  const [selected, select] = useState(last?.dungeonId ?? VALIDATED_DUNGEONS[0]!.id);
  const [settings, showSettings] = useState(false);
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
      <button className="hub-profile" onClick={() => navigate('overview')}>
        <span>{save.reincarnatorName}<i />已撤离 {save.expeditionRecord.extractions} 次<ChevronRight size={15} /></span>
        <small>{getBloodline(save.equippedBloodlineId).name}　·　{save.equippedWeaponIds.filter(Boolean).map(id => getWeapon(id!).name).join(' / ')}</small>
      </button>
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
