import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Compass,
  Package,
  HeartPulse,
  Radio,
  ShoppingBag,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  BLOODLINE_MAP,
  PASSIVE_ITEM_MAP,
  CONSUMABLE_MAP,
  SIDE_QUEST_RANKS,
  VALIDATED_DUNGEONS,
  WEAPON_MAP,
} from '@/data/index';
import {
  BRANCH_META,
  CornerBrackets,
  DAMAGE_TYPE_META,
  ItemEmblem,
  RANK_STYLE,
} from '../components/GamePrimitives';
import { audioManager, useGameStore } from '../store';
import { HubDeployTab } from './HubDeployTab';
import { HubExchangeTab } from './HubExchangeTab';
import { HubRepairTab } from './HubRepairTab';

type HubTab = 'deploy' | 'exchange' | 'repair';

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

  const [tab, setTab] = useState<HubTab>('deploy');
  const [selectedDungeonId, setSelectedDungeonId] = useState(VALIDATED_DUNGEONS[0]!.id);

  const { save, debtModeActive, toasts } = snapshot;
  const equippedBloodline = BLOODLINE_MAP.get(save.equippedBloodlineId);
  const primaryWep = WEAPON_MAP.get(save.equippedWeaponIds[0]);
  const secondaryWep = save.equippedWeaponIds[1] ? WEAPON_MAP.get(save.equippedWeaponIds[1]) : null;
  const passiveItem0 = save.equippedPassiveItemIds[0] ? PASSIVE_ITEM_MAP.get(save.equippedPassiveItemIds[0]) : null;
  const passiveItem1 = save.equippedPassiveItemIds[1] ? PASSIVE_ITEM_MAP.get(save.equippedPassiveItemIds[1]) : null;

  const switchTab = (next: HubTab) => {
    audioManager.playUiSound('click');
    setTab(next);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-3.5 md:p-5 pointer-events-none">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_38%_48%,transparent_18%,rgba(3,6,12,0.58)_100%)]" />

      {/* TOP COMMAND HEADER */}
      <header className="relative z-10 pointer-events-auto hud-panel clip-chamfer-sm px-4 py-2.5 backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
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
            <div className="text-[11px] font-mono-tech text-slate-400 tracking-wider uppercase">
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

      {/* MAIN HUB STAGE */}
      <div className="relative z-10 flex-1 flex flex-col md:flex-row items-stretch justify-between gap-4 my-3 min-h-0">
        {/* LEFT RAIL */}
        <aside className="pointer-events-auto md:w-64 flex flex-col gap-3 shrink-0">
          <nav className="hud-panel clip-chamfer-sm p-2 backdrop-blur-md flex md:flex-col gap-1.5">
            {(
              [
                { id: 'deploy', idx: '01', label: '副本出征', sub: 'DEPLOY', icon: Compass },
                { id: 'exchange', idx: '02', label: '主神兑换', sub: 'ARMORY', icon: ShoppingBag },
                { id: 'repair', idx: '03', label: '修复与储物', sub: 'MED-VAULT', icon: HeartPulse },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => switchTab(item.id)}
                  onMouseEnter={() => audioManager.playUiSound('hover')}
                  className={`relative flex-1 flex items-center justify-between px-3 py-2.5 clip-chamfer-sm border text-left transition cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 border-sky-400/80 text-white shadow-[inset_3px_0_0_#38bdf8,0_0_18px_rgba(56,189,248,0.18)]'
                      : 'bg-slate-950/45 border-transparent hover:border-slate-700 hover:bg-slate-900/75 text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`font-mono-tech text-[10px] font-bold ${
                        active ? 'text-sky-300' : 'text-slate-600'
                      }`}
                    >
                      {item.idx}
                    </span>
                    <Icon className={`w-4 h-4 ${active ? 'text-sky-300' : 'text-slate-500'}`} />
                    <div>
                      <div className="text-sm font-bold leading-tight">{item.label}</div>
                      <div className="hidden md:block text-[9px] font-mono-tech tracking-widest opacity-60">
                        {item.sub}
                      </div>
                    </div>
                  </div>
                  {item.id === 'repair' && save.activeTraumas.length > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-mono-tech bg-rose-500 text-white font-black animate-pulse">
                      {save.activeTraumas.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Character Loadout Rack */}
          <div className="hidden md:flex flex-col gap-2.5 hud-panel clip-chamfer-sm p-3.5 backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-slate-800/90 pb-2">
              <span className="text-[10px] font-mono-tech tracking-[0.22em] text-sky-400 uppercase font-bold">
                // CURRENT LOADOUT
              </span>
              <div className="flex items-center gap-1">
                <span className="text-[9px] font-mono-tech px-1.5 py-0.5 bg-amber-950/70 border border-amber-500/40 text-amber-300 font-bold flex items-center gap-0.5">
                  <Zap className="w-2.5 h-2.5" /> {save.geneLockTier}阶
                </span>
                {save.advisorHired && (
                  <span
                    className="text-[9px] font-mono-tech px-1 py-0.5 bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 font-bold"
                    title="后方智者声呐在线"
                  >
                    <Radio className="w-2.5 h-2.5 inline" />
                  </span>
                )}
              </div>
            </div>

            {equippedBloodline && (
              <div className="flex items-center gap-2.5 p-2 bg-slate-950/75 border border-slate-800">
                <div
                  className={`w-8 h-8 flex items-center justify-center border ${
                    BRANCH_META[equippedBloodline.branch].badgeCls
                  }`}
                >
                  <ItemEmblem id={equippedBloodline.id} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono-tech text-slate-500 uppercase">强化</div>
                  <div className="text-xs font-bold text-white truncate">
                    {equippedBloodline.name}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <div className="text-[10px] font-mono-tech text-slate-400 mb-1">常驻道具</div>
              {[
                { label: '主手', wep: primaryWep },
                { label: '副手', wep: secondaryWep },
              ].map((entry) => (
                <div
                  key={entry.label}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 bg-slate-950/75 border border-slate-800/90"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[9px] font-mono-tech px-1 py-0.5 bg-slate-800 text-sky-300 font-bold">
                      {entry.label}
                    </span>
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {entry.wep ? entry.wep.name : '— 未装备 —'}
                    </span>
                  </div>
                  {entry.wep && (
                    <span
                      className={`text-[9px] px-1 py-0.5 border shrink-0 ${
                        DAMAGE_TYPE_META[entry.wep.damageType].cls
                      }`}
                    >
                      {DAMAGE_TYPE_META[entry.wep.damageType].label}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Passive Item Slots */}
            <div className="space-y-1">
              <div className="text-[10px] font-mono-tech text-slate-400 mb-1">常驻道具</div>
              {[
                { label: '道具1', passiveItem: passiveItem0 },
                { label: '道具2', passiveItem: passiveItem1 },
              ].map((entry) => (
                <div
                  key={entry.label}
                  className="flex items-center justify-between gap-2 px-2 py-1 bg-slate-950/75 border border-cyan-900/50"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Package className="w-3 h-3 text-cyan-400 shrink-0" />
                    <span className="text-[11px] font-semibold text-cyan-100 truncate">
                      {entry.passiveItem ? entry.passiveItem.name : '— 空道具槽 —'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* 4-Slot Consumables Quick Grid */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-mono-tech text-slate-400 mb-1">
                <span>道具快捷栏</span>
                <span>[1-4]</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {save.equippedConsumables.map((slot, idx) => {
                  const def = slot ? CONSUMABLE_MAP.get(slot.id) : null;
                  return (
                    <div
                      key={idx}
                      title={def ? `${def.name} ×${slot!.count}` : `空槽位 ${idx + 1}`}
                      className={`relative aspect-square flex flex-col items-center justify-center border p-1 ${
                        def
                          ? def.effectType === 'substitute_death'
                            ? 'bg-purple-950/55 border-purple-400/60 text-purple-200'
                            : 'bg-slate-900/90 border-sky-500/35 text-sky-200'
                          : 'bg-slate-950/60 border-slate-800/80 text-slate-700'
                      }`}
                    >
                      <span className="absolute top-0.5 left-1 text-[9px] font-mono-tech text-slate-500">
                        {idx + 1}
                      </span>
                      {def ? (
                        <>
                          <ItemEmblem id={def.id} className="w-4 h-4 mt-1" />
                          <span className="text-[9px] font-mono-tech font-bold text-white mt-0.5">
                            ×{slot!.count}
                          </span>
                        </>
                      ) : (
                        <span className="text-[10px] font-mono-tech">—</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {save.activeTraumas.length > 0 && (
              <button
                onClick={() => switchTab('repair')}
                className="p-2 bg-rose-950/70 border border-rose-500/60 bg-hazard-crimson text-left text-xs text-rose-100 flex items-start gap-2 cursor-pointer hover:brightness-110 transition"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5 animate-pulse" />
                <div>
                  <div className="font-bold text-rose-200">
                    携带 {save.activeTraumas.length} 项战后创伤
                  </div>
                  <div className="text-[10px] text-rose-300/85">点击前往光柱修复</div>
                </div>
              </button>
            )}
          </div>
        </aside>

        {/* RIGHT FLOATING HOLOGRAPHIC TERMINAL */}
        <section className="relative pointer-events-auto flex-1 max-w-[680px] ml-auto hud-panel bg-tac-grid clip-chamfer-md backdrop-blur-md flex flex-col min-h-0 overflow-hidden">
          <CornerBrackets color="cyan" size="sm" />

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
      </div>
    </div>
  );
}
