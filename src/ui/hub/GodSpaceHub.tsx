import { useState } from 'react';
import {
  Award,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  SIDE_QUEST_RANKS,
  VALIDATED_DUNGEONS,
} from '@/data/index';
import {
  CornerBrackets,
  RANK_STYLE,
} from '../components/GamePrimitives';
import { audioManager, useGameStore } from '../store';
import { HubDeployTab } from './HubDeployTab';
import { HubExchangeTab } from './HubExchangeTab';
import { HubRepairTab } from './HubRepairTab';

import { HubOverviewTab } from './HubOverviewTab';
import { HUB_FUNCTIONS, type HubTab } from './hubNavigation';
import './hub.css';

export function GodSpaceHub() {
  const snapshot = useGameStore((s) => s.snapshot);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const startDungeon = useGameStore((s) => s.startDungeon);
  const buyBloodline = useGameStore((s) => s.buyBloodline);
  const equipBloodline = useGameStore((s) => s.equipBloodline);
  const buyWeapon = useGameStore((s) => s.buyWeapon);
  const equipWeapon = useGameStore((s) => s.equipWeapon);
  const buyPassiveItem = useGameStore((s) => s.buyPassiveItem);
  const equipPassiveItem = useGameStore((s) => s.equipPassiveItem);
  const buyConsumable = useGameStore((s) => s.buyConsumable);
  const hireAdvisor = useGameStore((s) => s.hireAdvisor);
  const unlockGeneLockTier2 = useGameStore((s) => s.unlockGeneLockTier2);
  const storeToSafeBox = useGameStore((s) => s.storeToSafeBox);
  const withdrawOrSellSafeBox = useGameStore((s) => s.withdrawOrSellSafeBox);
  const repairTrauma = useGameStore((s) => s.repairTrauma);
  const repairAllTraumas = useGameStore((s) => s.repairAllTraumas);
  const exportSave = useGameStore((s) => s.exportSave);
  const importSave = useGameStore((s) => s.importSave);

  const [tab, setTab] = useState<HubTab>('overview');
  const [selectedDungeonId, setSelectedDungeonId] = useState(VALIDATED_DUNGEONS[0]!.id);

  const { save, debtModeActive, toasts } = snapshot;
  const switchTab = (next: HubTab) => {
    audioManager.playUiSound('click');
    setTab(next);
  };

  return (
    <div className="hub-layout">
      <div className="hub-vignette" />

      {/* TOP COMMAND HEADER */}
      <header className="hub-header relative z-10 pointer-events-auto hud-panel clip-chamfer-sm px-4 py-2.5 backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
        <CornerBrackets color="cyan" size="xs" />

        <div className="flex items-center gap-3.5">
          <div className="w-9 h-9 clip-chamfer-sm bg-sky-500/15 border border-sky-400/50 flex items-center justify-center shadow-[0_0_16px_rgba(56,189,248,0.3)]">
            <span className="font-display font-black text-sky-200 text-base">神</span>
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-base md:text-lg font-black tracking-[0.18em] text-white">
                主神空间
              </h1>
              <span className="text-[10px] font-mono-tech font-bold px-2 py-0.5 bg-sky-500/15 border border-sky-400/40 text-sky-300 tracking-widest uppercase">
                CYCLE #{String(save.runCount + 1).padStart(2, '0')}
              </span>
              {debtModeActive && (
                <span className="text-[10px] font-mono-tech font-extrabold px-2 py-0.5 bg-rose-600/30 border border-rose-400 text-rose-100 bg-hazard-crimson animate-pulse">
                  偿债模式 · 收益 ×2 ({save.debtStrikes}/2)
                </span>
              )}
            </div>
            <div className="hub-header-subtitle text-[11px] font-mono-tech text-slate-400 tracking-wider uppercase">
              MAIN GOD SANCTUARY // READY FOR DEPLOYMENT
            </div>
          </div>
        </div>

        {/* Dual Currency Game Wallet */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="clip-chamfer-sm px-3.5 py-1.5 bg-amber-950/45 border border-amber-400/45 flex items-center gap-2 shadow-[inset_0_0_16px_rgba(245,158,11,0.12)]">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span className="text-[10px] font-mono-tech uppercase tracking-wider text-amber-200/75">
              奖励点
            </span>
            <span
              className={`font-mono-tech font-black text-lg leading-none ${
                save.points < 0
                  ? 'text-rose-400'
                  : 'text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.45)]'
              }`}
            >
              {save.points.toLocaleString()}
            </span>
          </div>

          <div className="clip-chamfer-sm px-3 py-1.5 bg-slate-950/85 border border-purple-500/40 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-purple-300 mr-0.5" />
            <span className="text-[10px] text-purple-200/80 mr-1 hidden sm:inline">支线剧情</span>
            {SIDE_QUEST_RANKS.map((rank) => {
              const count = save.sideQuests[rank];
              const style = RANK_STYLE[rank];
              return (
                <div
                  key={rank}
                  className={`px-1.5 py-0.5 border font-mono-tech text-[11px] leading-none flex items-center gap-1 ${
                    count > 0
                      ? `${style.active} ${style.glow} font-extrabold`
                      : 'bg-slate-900/70 border-slate-800 text-slate-600'
                  }`}
                >
                  <span>{rank}</span>
                  <span className="text-[10px] opacity-80">{count}</span>
                </div>
              );
            })}
          </div>

          <button
            onClick={toggleMute}
            className="clip-chamfer-sm p-2 bg-slate-950/90 border border-slate-700 hover:border-sky-400 text-slate-300 hover:text-sky-200 cursor-pointer transition"
            title={muted ? '取消静音 [M]' : '静音 [M]'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* TOAST FEED */}
      {toasts.length > 0 && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 flex flex-col gap-1.5 w-full max-w-md px-4 pointer-events-none">
          {toasts.slice(-3).map((t) => (
            <div
              key={t.id}
              className={`clip-chamfer-sm px-4 py-2 text-xs font-bold tracking-wide backdrop-blur-md border shadow-xl text-center ${
                t.level === 'success'
                  ? 'bg-emerald-950/90 border-emerald-400/70 text-emerald-100'
                  : t.level === 'danger'
                    ? 'bg-rose-950/92 border-rose-400/80 text-rose-100'
                    : t.level === 'warning'
                      ? 'bg-amber-950/90 border-amber-400/70 text-amber-100'
                      : 'bg-sky-950/90 border-sky-400/60 text-sky-100'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      )}

      <div className="hub-scene-caption" aria-label="人物与主神展示区">
        <span className="hub-status"><i /> 安全区域 · 主神空间</span>
        <span>第 {save.runCount + 1} 次轮回 · 已撤离 {save.expeditionRecord.extractions} 次</span>
      </div>

      <section id="hub-function-panel" aria-label={HUB_FUNCTIONS.find((item) => item.id === tab)?.label}
        className="hub-terminal relative hud-panel bg-tac-grid clip-chamfer-md backdrop-blur-md">
        <CornerBrackets color="cyan" size="sm" />
        <div className="hub-terminal-heading">
          <h2>{HUB_FUNCTIONS.find((item) => item.id === tab)?.label}</h2>
          {tab === 'overview' ? <span>整备终端</span> : (
            <button onClick={() => switchTab('overview')}>返回概览</button>
          )}
        </div>
        {tab === 'overview' && <HubOverviewTab save={save} onNavigate={switchTab} />}

        {tab === 'deploy' && (
          <HubDeployTab
            save={save}
            selectedDungeonId={selectedDungeonId}
            onSelectDungeon={setSelectedDungeonId}
            onLaunch={startDungeon}
          />
        )}

        {tab === 'exchange' && (
          <HubExchangeTab
            save={save}
            onBuyBloodline={buyBloodline}
            onEquipBloodline={equipBloodline}
            onBuyWeapon={buyWeapon}
            onEquipWeapon={equipWeapon}
            onBuyPassiveItem={buyPassiveItem}
            onEquipPassiveItem={equipPassiveItem}
            onBuyConsumable={buyConsumable}
            onHireAdvisor={hireAdvisor}
            onUnlockGeneLockTier2={unlockGeneLockTier2}
          />
        )}

        {tab === 'repair' && (
          <HubRepairTab
            save={save}
            onRepairTrauma={repairTrauma}
            onRepairAllTraumas={repairAllTraumas}
            onStoreToSafeBox={storeToSafeBox}
            onWithdrawOrSellSafeBox={withdrawOrSellSafeBox}
            onExportSave={exportSave}
            onImportSave={importSave}
          />
        )}
      </section>

      <nav className="hub-dock" aria-label="主神空间功能">
        {HUB_FUNCTIONS.map(({ id, label, sub, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={tab === id} aria-controls="hub-function-panel"
            onClick={() => switchTab(id)} onMouseEnter={() => audioManager.playUiSound('hover')}
            className={`hub-dock-button ${tab === id ? 'is-active' : ''}`}>
            <Icon size={22} aria-hidden="true" />
            <span><strong>{label}</strong><small>{sub}</small></span>
            {id === 'repair' && save.activeTraumas.length > 0 && (
              <b className="hub-dock-badge">{save.activeTraumas.length}</b>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
}
