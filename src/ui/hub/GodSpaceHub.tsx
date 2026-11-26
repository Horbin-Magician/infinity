import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Biohazard,
  Check,
  ChevronRight,
  Clock,
  Compass,
  Database,
  Dna,
  Download,
  Flame,
  HeartPulse,
  Radio,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BLOODLINE_MAP,
  CONSUMABLE_MAP,
  RULE_MAP,
  SIDE_QUEST_RANKS,
  TRAUMA_MAP,
  VALIDATED_BLOODLINES,
  VALIDATED_CONSUMABLES,
  VALIDATED_DUNGEONS,
  VALIDATED_WEAPONS,
  WEAPON_MAP,
} from '@/data/index';
import { canAffordCost } from '@/core/systems/EconomySystem';
import {
  BRANCH_META,
  CornerBrackets,
  DAMAGE_TYPE_META,
  formatGodCost,
  ItemEmblem,
  KeyCap,
  RANK_STYLE,
  StatBar,
} from '../components/GamePrimitives';
import { audioManager, useGameStore } from '../store';

type HubTab = 'deploy' | 'exchange' | 'repair';
type ExchangeFilter = 'all' | 'bloodlines' | 'weapons' | 'consumables';

export function GodSpaceHub() {
  const snapshot = useGameStore((s) => s.snapshot);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const startDungeon = useGameStore((s) => s.startDungeon);
  const buyBloodline = useGameStore((s) => s.buyBloodline);
  const equipBloodline = useGameStore((s) => s.equipBloodline);
  const buyWeapon = useGameStore((s) => s.buyWeapon);
  const equipWeapon = useGameStore((s) => s.equipWeapon);
  const buyConsumable = useGameStore((s) => s.buyConsumable);
  const repairTrauma = useGameStore((s) => s.repairTrauma);
  const repairAllTraumas = useGameStore((s) => s.repairAllTraumas);
  const exportSave = useGameStore((s) => s.exportSave);
  const importSave = useGameStore((s) => s.importSave);

  const [tab, setTab] = useState<HubTab>('deploy');
  const [exchangeFilter, setExchangeFilter] = useState<ExchangeFilter>('all');
  const [selectedDungeonId, setSelectedDungeonId] = useState(VALIDATED_DUNGEONS[0]!.id);
  const [saveBoxText, setSaveBoxText] = useState('');
  const [showSaveIO, setShowSaveIO] = useState(false);

  const { save, debtModeActive, toasts } = snapshot;
  const selectedDungeon =
    VALIDATED_DUNGEONS.find((d) => d.id === selectedDungeonId) ?? VALIDATED_DUNGEONS[0]!;
  const equippedBloodline = BLOODLINE_MAP.get(save.equippedBloodlineId);
  const primaryWep = WEAPON_MAP.get(save.equippedWeaponIds[0]);
  const secondaryWep = save.equippedWeaponIds[1] ? WEAPON_MAP.get(save.equippedWeaponIds[1]) : null;
  const totalRepairCost = save.activeTraumas.reduce(
    (sum, id) => sum + (TRAUMA_MAP.get(id)?.repairCost ?? 0),
    0
  );

  const switchTab = (next: HubTab) => {
    audioManager.playUiSound('click');
    setTab(next);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-3.5 md:p-5 pointer-events-none">
      {/* Subtle perimeter vignette so 3D God Sphere pops */}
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
          {/* Reward Points */}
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

          {/* Side Quest Rank Tokens */}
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

      {/* MAIN HUB STAGE (Left Rail + Open 3D God Sphere Center + Right Terminal) */}
      <div className="relative z-10 flex-1 flex flex-col md:flex-row items-stretch justify-between gap-4 my-3 min-h-0">
        {/* LEFT RAIL: Game Navigation & Live Combat Loadout */}
        <aside className="pointer-events-auto md:w-64 flex flex-col gap-3 shrink-0">
          {/* Primary Nav */}
          <nav className="hud-panel clip-chamfer-sm p-2 backdrop-blur-md flex md:flex-col gap-1.5">
            {(
              [
                { id: 'deploy', idx: '01', label: '副本出征', sub: 'DEPLOY', icon: Compass },
                { id: 'exchange', idx: '02', label: '主神兑换', sub: 'ARMORY', icon: ShoppingBag },
                { id: 'repair', idx: '03', label: '光柱修复', sub: 'MED-BAY', icon: HeartPulse },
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
          <div className="hidden md:flex flex-col gap-3 hud-panel clip-chamfer-sm p-3.5 backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-slate-800/90 pb-2">
              <span className="text-[10px] font-mono-tech tracking-[0.22em] text-sky-400 uppercase font-bold">
                // CURRENT LOADOUT
              </span>
              <span className="text-[10px] font-mono-tech text-slate-500">当前配装</span>
            </div>

            {/* Active Bloodline */}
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
                  <div className="text-[10px] font-mono-tech text-slate-500 uppercase">血统</div>
                  <div className="text-xs font-bold text-white truncate">
                    {equippedBloodline.name}
                  </div>
                </div>
              </div>
            )}

            {/* Primary & Secondary Weapons */}
            <div className="space-y-1.5">
              {[
                { label: '主手', wep: primaryWep },
                { label: '副手', wep: secondaryWep },
              ].map((entry) => (
                <div
                  key={entry.label}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-950/75 border border-slate-800/90"
                >
                  <div className="flex items-center gap-2 min-w-0">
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

            {/* 4-Slot Consumables Quick Grid */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-mono-tech text-slate-400 mb-1.5">
                <span>战术底牌栏</span>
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
                className="p-2.5 bg-rose-950/70 border border-rose-500/60 bg-hazard-crimson text-left text-xs text-rose-100 flex items-start gap-2 cursor-pointer hover:brightness-110 transition"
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

          {/* ================= DEPLOY TAB ================= */}
          {tab === 'deploy' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                <div className="flex items-center justify-between border-b border-slate-800/90 pb-2.5">
                  <div>
                    <div className="text-[10px] font-mono-tech tracking-[0.26em] text-sky-400 uppercase">
                      // DIMENSIONAL RIFT SELECTOR
                    </div>
                    <h2 className="font-display text-lg font-black text-white tracking-wider mt-0.5">
                      选择传送位面副本
                    </h2>
                  </div>
                  <div className="text-[11px] font-mono-tech text-slate-300 bg-slate-950/85 border border-slate-800 px-2.5 py-1 hidden sm:block">
                    支线兑换：1 高阶 = 3 低阶
                  </div>
                </div>

                {/* Visual Dungeon Dossier Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {VALIDATED_DUNGEONS.map((d) => {
                    const selected = d.id === selectedDungeon.id;
                    const isOccult = d.id === 'huaiyin_manor';
                    const accentBar = isOccult
                      ? 'from-rose-600 via-amber-500 to-rose-700'
                      : 'from-emerald-500 via-sky-400 to-cyan-500';
                    const selectedCls = isOccult
                      ? 'bg-rose-950/40 border-rose-400/85 shadow-[0_0_28px_rgba(244,63,94,0.22)]'
                      : 'bg-sky-950/45 border-sky-400/85 shadow-[0_0_28px_rgba(56,189,248,0.22)]';

                    return (
                      <button
                        key={d.id}
                        onClick={() => {
                          audioManager.playUiSound('click');
                          setSelectedDungeonId(d.id);
                        }}
                        onMouseEnter={() => audioManager.playUiSound('hover')}
                        className={`relative text-left clip-chamfer-sm border overflow-hidden transition cursor-pointer ${
                          selected
                            ? selectedCls
                            : 'bg-slate-950/75 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        {/* Top atmospheric strip */}
                        <div className={`h-1 w-full bg-gradient-to-r ${accentBar}`} />

                        <div className="p-4">
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2">
                              {isOccult ? (
                                <Flame className="w-4 h-4 text-rose-400 shrink-0" />
                              ) : (
                                <Biohazard className="w-4 h-4 text-emerald-400 shrink-0" />
                              )}
                              <span className="font-display font-black text-lg text-white tracking-wide">
                                {d.name}
                              </span>
                            </div>
                            <span
                              className={`text-[10px] font-mono-tech font-bold px-2 py-0.5 border ${
                                isOccult
                                  ? 'bg-rose-950/80 border-rose-500/45 text-rose-200'
                                  : 'bg-emerald-950/80 border-emerald-500/45 text-emerald-200'
                              }`}
                            >
                              {d.genreTag}
                            </span>
                          </div>

                          <div className="text-xs text-slate-400 mb-3">{d.subtitle}</div>

                          <div className="flex items-center justify-between text-[11px] font-mono-tech pt-2.5 border-t border-slate-800/80">
                            <span className="text-amber-300 font-bold">{d.difficultyLabel}</span>
                            <span className="text-slate-300">
                              主线{' '}
                              <strong className="text-amber-300">+{d.mainQuest.rewardPoints}</strong>
                              点
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Dungeon Tactical Briefing */}
                <div className="bg-slate-950/80 border border-slate-800 clip-chamfer-sm p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                    <span className="text-[11px] font-mono-tech tracking-[0.2em] text-sky-400 uppercase font-bold">
                      // MISSION BRIEFING · 《{selectedDungeon.name}》
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech font-bold text-amber-300 bg-amber-950/45 border border-amber-500/40 px-2.5 py-0.5">
                      <Clock className="w-3.5 h-3.5" />
                      抹杀时限 {Math.round(selectedDungeon.timeLimitSec / 60)}:00
                    </span>
                  </div>

                  <p className="text-sm text-slate-200 leading-relaxed">
                    {selectedDungeon.briefingTeaser}
                  </p>

                  {/* World Rules Grid */}
                  <div>
                    <div className="text-[11px] font-mono-tech uppercase tracking-widest text-rose-300/90 font-bold mb-2">
                      WORLD RULES // 副本强制规则
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {selectedDungeon.ruleIds.map((rId) => {
                        const rule = RULE_MAP.get(rId);
                        if (!rule) return null;
                        const tone =
                          rule.severity === 'lethal'
                            ? 'bg-rose-950/55 border-rose-500/50 border-l-rose-400 text-rose-100'
                            : rule.severity === 'danger'
                              ? 'bg-amber-950/45 border-amber-500/40 border-l-amber-400 text-amber-100'
                              : 'bg-slate-900/75 border-slate-700 border-l-sky-400 text-slate-200';
                        return (
                          <div key={rId} className={`p-2.5 border border-l-4 text-xs ${tone}`}>
                            <div className="font-bold flex items-center justify-between gap-1 mb-1">
                              <span>{rule.name}</span>
                              {rule.severity === 'lethal' && (
                                <span className="text-[9px] font-mono-tech px-1 bg-rose-500 text-white">
                                  即死
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] opacity-85 leading-snug">
                              {rule.description}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Side Quest Bounties */}
                  <div>
                    <div className="text-[11px] font-mono-tech uppercase tracking-widest text-purple-300 font-bold mb-2">
                      HIDDEN BOUNTIES // 隐藏支线线索
                    </div>
                    <div className="space-y-1.5">
                      {selectedDungeon.sideQuests.map((sq) => {
                        const doneBefore = save.completedSideQuestIds.includes(sq.id);
                        const rankStyle = RANK_STYLE[sq.rewardSideQuest.rank];
                        return (
                          <div
                            key={sq.id}
                            className="flex items-center justify-between gap-3 text-xs px-3 py-2 bg-slate-900/75 border border-purple-500/25"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-purple-100 font-bold">{sq.name}</span>
                                {doneBefore && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-mono-tech">
                                    <Check className="w-2.5 h-2.5" /> 历史达成
                                  </span>
                                )}
                              </div>
                              <p className="text-slate-400 text-[11px] mt-0.5">{sq.description}</p>
                            </div>
                            <div className="shrink-0 flex items-center gap-1.5 font-mono-tech">
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-extrabold border ${rankStyle.active}`}
                              >
                                {sq.rewardSideQuest.count}×{sq.rewardSideQuest.rank}
                              </span>
                              <span className="text-amber-300 font-bold text-[11px]">
                                +{sq.rewardPoints}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Wisdom Tactical Channel */}
                  <div className="p-3 bg-sky-950/40 border border-sky-500/35 border-l-4 border-l-sky-400 text-xs text-sky-100 leading-relaxed flex items-start gap-2.5">
                    <Radio className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <span>{selectedDungeon.wisdomHint}</span>
                  </div>
                </div>
              </div>

              {/* Sticky Launch Bar */}
              <div className="px-5 py-3.5 bg-slate-950/95 border-t border-sky-500/30 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-400 flex items-center gap-2">
                  <span className="w-2 h-2 bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
                  <span>传送光柱充能完毕 · 点击立即降临位面</span>
                </div>
                <button
                  onClick={() => startDungeon(selectedDungeon.id)}
                  onMouseEnter={() => audioManager.playUiSound('hover')}
                  className="btn-game-shine relative overflow-hidden clip-chamfer-sm px-7 py-2.5 bg-gradient-to-r from-sky-400 via-cyan-300 to-sky-400 text-slate-950 font-black text-sm tracking-[0.14em] flex items-center gap-2 cursor-pointer shadow-[0_0_28px_rgba(56,189,248,0.45)] hover:brightness-110 active:scale-[0.98] transition"
                >
                  <span>踏入光柱 · 降临《{selectedDungeon.name}》</span>
                  <ChevronRight className="w-4 h-4 stroke-[3]" />
                </button>
              </div>
            </div>
          )}

          {/* ================= EXCHANGE ARMORY TAB ================= */}
          {tab === 'exchange' && (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Sub-category filter bar */}
              <div className="px-5 pt-4 pb-3 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-slate-950/60">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: '全部清单' },
                      { id: 'bloodlines', label: '血统强化' },
                      { id: 'weapons', label: '跨体系武器' },
                      { id: 'consumables', label: '战术底牌' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => {
                        audioManager.playUiSound('click');
                        setExchangeFilter(f.id);
                      }}
                      className={`clip-chamfer-sm px-3.5 py-1.5 text-xs font-bold tracking-wider border transition cursor-pointer ${
                        exchangeFilter === f.id
                          ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                          : 'bg-slate-900/75 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] font-mono-tech text-slate-400">
                  局内按 <KeyCap size="xs">X</KeyCap> 切换主副手 · <KeyCap size="xs">1-4</KeyCap> 底牌
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-6">
                {/* BLOODLINES */}
                {(exchangeFilter === 'all' || exchangeFilter === 'bloodlines') && (
                  <div>
                    <h3 className="text-xs font-mono-tech tracking-[0.2em] uppercase text-rose-300 font-bold flex items-center gap-2 mb-3">
                      <Dna className="w-4 h-4" />
                      <span>GENETIC & OCCULT BLOODLINES // 血统强化</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {VALIDATED_BLOODLINES.map((b) => {
                        const owned = save.unlockedBloodlineIds.includes(b.id);
                        const equipped = save.equippedBloodlineId === b.id;
                        const affordable = canAffordCost(save, b.cost);
                        const meta = BRANCH_META[b.branch];

                        return (
                          <div
                            key={b.id}
                            className={`relative clip-chamfer-sm border overflow-hidden flex flex-col justify-between bg-slate-950/80 ${
                              equipped ? meta.glowBorder : 'border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className={`h-1 w-full ${meta.stripeCls}`} />
                            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                              <div>
                                <div className="flex items-start justify-between gap-2 mb-2">
                                  <div className="flex items-center gap-2.5">
                                    <div
                                      className={`w-9 h-9 flex items-center justify-center border ${meta.badgeCls}`}
                                    >
                                      <ItemEmblem id={b.id} className="w-5 h-5" />
                                    </div>
                                    <div>
                                      <div className="font-bold text-sm text-white leading-tight">
                                        {b.name}
                                      </div>
                                      <div className="text-[10px] font-mono-tech text-slate-400">
                                        TIER {b.tier} · {meta.label}体系
                                      </div>
                                    </div>
                                  </div>
                                  {equipped && (
                                    <span className="text-[10px] font-mono-tech font-bold px-2 py-0.5 bg-sky-500/25 border border-sky-400/60 text-sky-200">
                                      EQUIPPED
                                    </span>
                                  )}
                                </div>

                                {/* Stat Bonus Chips */}
                                <div className="flex flex-wrap gap-1 mb-2 text-[10px] font-mono-tech">
                                  {b.maxHpBonus > 0 && (
                                    <span className="px-1.5 py-0.5 bg-rose-950/60 border border-rose-500/35 text-rose-200">
                                      HP +{b.maxHpBonus}
                                    </span>
                                  )}
                                  {b.moveSpeedMult > 1 && (
                                    <span className="px-1.5 py-0.5 bg-sky-950/60 border border-sky-500/35 text-sky-200">
                                      移速 +{Math.round((b.moveSpeedMult - 1) * 100)}%
                                    </span>
                                  )}
                                  {b.maxSpiritBonus > 0 && (
                                    <span className="px-1.5 py-0.5 bg-emerald-950/60 border border-emerald-500/35 text-emerald-200">
                                      灵力 +{b.maxSpiritBonus}
                                    </span>
                                  )}
                                  {b.maxSanityBonus > 0 && (
                                    <span className="px-1.5 py-0.5 bg-purple-950/60 border border-purple-500/35 text-purple-200">
                                      理智 +{b.maxSanityBonus}
                                    </span>
                                  )}
                                  {b.dashOverride !== 'roll' && (
                                    <span className="px-1.5 py-0.5 bg-amber-950/60 border border-amber-500/35 text-amber-200">
                                      {b.dashOverride === 'blood_mist' ? '血雾瞬移' : '缩地灵步'}
                                    </span>
                                  )}
                                </div>

                                <p className="text-xs text-slate-400 leading-relaxed">
                                  {b.description}
                                </p>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-800/80">
                                <span className="text-xs font-mono-tech font-bold text-amber-300">
                                  {owned ? '已解锁' : formatGodCost(b.cost)}
                                </span>
                                {equipped ? (
                                  <span className="text-[11px] font-bold text-sky-300">
                                    ● 当前激活
                                  </span>
                                ) : owned ? (
                                  <button
                                    onClick={() => equipBloodline(b.id)}
                                    className="clip-chamfer-sm text-xs px-3.5 py-1.5 bg-slate-800 hover:bg-sky-400 hover:text-slate-950 text-slate-100 font-bold transition cursor-pointer"
                                  >
                                    激活血统
                                  </button>
                                ) : (
                                  <button
                                    disabled={!affordable}
                                    onClick={() => buyBloodline(b.id)}
                                    className={`clip-chamfer-sm text-xs px-3.5 py-1.5 font-black transition ${
                                      affordable
                                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                        : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                                    }`}
                                  >
                                    兑换强化
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* WEAPONS */}
                {(exchangeFilter === 'all' || exchangeFilter === 'weapons') && (
                  <div>
                    <h3 className="text-xs font-mono-tech tracking-[0.2em] uppercase text-sky-300 font-bold flex items-center gap-2 mb-3">
                      <Swords className="w-4 h-4" />
                      <span>CROSS-SYSTEM ARSENAL // 跨体系武器与法器</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {VALIDATED_WEAPONS.map((w) => {
                        const owned = save.ownedWeaponIds.includes(w.id);
                        const isPrimary = save.equippedWeaponIds[0] === w.id;
                        const isSecondary = save.equippedWeaponIds[1] === w.id;
                        const affordable = canAffordCost(save, w.cost);
                        const meta = BRANCH_META[w.branch];
                        const dmgMeta = DAMAGE_TYPE_META[w.damageType];
                        const totalDmg = w.baseDamage * w.pellets;

                        return (
                          <div
                            key={w.id}
                            className={`relative clip-chamfer-sm border overflow-hidden flex flex-col justify-between bg-slate-950/80 ${
                              isPrimary || isSecondary
                                ? meta.glowBorder
                                : 'border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className={`h-1 w-full ${meta.stripeCls}`} />
                            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                              <div>
                                <div className="flex items-start justify-between gap-2 mb-2.5">
                                  <div className="flex items-center gap-2.5">
                                    <div
                                      className={`w-9 h-9 flex items-center justify-center border ${meta.badgeCls}`}
                                    >
                                      <ItemEmblem id={w.id} className="w-5 h-5" />
                                    </div>
                                    <div>
                                      <div className="font-bold text-sm text-white leading-tight">
                                        {w.name}
                                      </div>
                                      <div className="flex items-center gap-1.5 mt-0.5">
                                        <span
                                          className={`text-[9px] font-mono-tech px-1.5 py-0.5 border ${dmgMeta.cls}`}
                                        >
                                          {dmgMeta.label}
                                        </span>
                                        <span className="text-[10px] font-mono-tech text-slate-400">
                                          {w.slotType === 'melee' ? '近战' : `弹匣 ${w.magazineSize}`}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                  {(isPrimary || isSecondary) && (
                                    <span className="text-[10px] font-mono-tech font-bold px-2 py-0.5 bg-sky-500/25 border border-sky-400/60 text-sky-200">
                                      {isPrimary ? '主手' : '副手'}
                                    </span>
                                  )}
                                </div>

                                {/* Visual Weapon Stat Bars */}
                                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mb-2.5 bg-slate-900/65 border border-slate-800/80 p-2">
                                  <StatBar
                                    label="威力"
                                    valueText={
                                      w.pellets > 1
                                        ? `${w.baseDamage}×${w.pellets}`
                                        : `${w.baseDamage}`
                                    }
                                    percent={(totalDmg / 90) * 100}
                                    color={w.damageType === 'occult' ? 'emerald' : 'gold'}
                                  />
                                  <StatBar
                                    label="射速"
                                    valueText={`${w.fireRate}/s`}
                                    percent={(w.fireRate / 4) * 100}
                                    color="cyan"
                                  />
                                  <StatBar
                                    label="射程"
                                    valueText={`${w.range}m`}
                                    percent={(w.range / 20) * 100}
                                    color="slate"
                                  />
                                  <StatBar
                                    label="噪音"
                                    valueText={`${w.noiseRadius}m`}
                                    percent={(w.noiseRadius / 20) * 100}
                                    color={w.noiseRadius >= 14 ? 'crimson' : 'emerald'}
                                  />
                                </div>

                                <div className="flex flex-wrap gap-1 mb-2">
                                  {w.specialTags.map((tag) => (
                                    <span
                                      key={tag}
                                      className="text-[10px] px-1.5 py-0.5 bg-slate-900 border border-slate-700/80 text-slate-300"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>

                                <p className="text-[11px] text-slate-400 leading-snug">
                                  {w.description}
                                </p>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-800/80">
                                <span className="text-xs font-mono-tech font-bold text-amber-300">
                                  {owned ? '已入库' : formatGodCost(w.cost)}
                                </span>
                                {owned ? (
                                  <div className="flex gap-1.5">
                                    <button
                                      onClick={() => equipWeapon(w.id, 0)}
                                      className={`clip-chamfer-sm text-xs px-2.5 py-1 font-bold cursor-pointer transition ${
                                        isPrimary
                                          ? 'bg-sky-400 text-slate-950'
                                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                      }`}
                                    >
                                      {isPrimary ? '主手中' : '装主手'}
                                    </button>
                                    <button
                                      onClick={() => equipWeapon(w.id, 1)}
                                      className={`clip-chamfer-sm text-xs px-2.5 py-1 font-bold cursor-pointer transition ${
                                        isSecondary
                                          ? 'bg-sky-400 text-slate-950'
                                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                      }`}
                                    >
                                      {isSecondary ? '副手中' : '装副手'}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    disabled={!affordable}
                                    onClick={() => buyWeapon(w.id)}
                                    className={`clip-chamfer-sm text-xs px-3.5 py-1.5 font-black transition ${
                                      affordable
                                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                        : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                                    }`}
                                  >
                                    兑换军械
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* CONSUMABLES */}
                {(exchangeFilter === 'all' || exchangeFilter === 'consumables') && (
                  <div>
                    <h3 className="text-xs font-mono-tech tracking-[0.2em] uppercase text-emerald-300 font-bold flex items-center gap-2 mb-3">
                      <Shield className="w-4 h-4" />
                      <span>TACTICAL CONSUMABLES // 一次性底牌道具</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {VALIDATED_CONSUMABLES.map((c) => {
                        const affordable = canAffordCost(save, c.cost);
                        const held = save.equippedConsumables.reduce(
                          (sum, s) => (s && s.id === c.id ? sum + s.count : sum),
                          0
                        );
                        const meta = BRANCH_META[c.branch];
                        const isPassive = c.effectType === 'substitute_death';

                        return (
                          <div
                            key={c.id}
                            className={`relative clip-chamfer-sm border overflow-hidden flex flex-col justify-between bg-slate-950/80 ${
                              isPassive
                                ? 'border-purple-500/45'
                                : 'border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div
                              className={`h-1 w-full ${
                                isPassive ? 'bg-purple-400' : meta.stripeCls
                              }`}
                            />
                            <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                              <div>
                                <div className="flex items-start justify-between gap-2 mb-2">
                                  <div className="flex items-center gap-2.5">
                                    <div
                                      className={`w-9 h-9 flex items-center justify-center border ${
                                        isPassive
                                          ? 'bg-purple-500/15 text-purple-300 border-purple-400/45'
                                          : meta.badgeCls
                                      }`}
                                    >
                                      <ItemEmblem id={c.id} className="w-5 h-5" />
                                    </div>
                                    <div>
                                      <div className="font-bold text-sm text-white leading-tight">
                                        {c.name}
                                      </div>
                                      <div className="text-[10px] font-mono-tech text-slate-400 mt-0.5">
                                        {isPassive ? '被动保命底牌' : `上限 ×${c.maxStack}`}
                                      </div>
                                    </div>
                                  </div>
                                  <span
                                    className={`text-[11px] font-mono-tech font-bold px-2 py-0.5 border ${
                                      held > 0
                                        ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                                        : 'bg-slate-900 border-slate-800 text-slate-500'
                                    }`}
                                  >
                                    {held}/{c.maxStack}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-400 leading-snug">
                                  {c.description}
                                </p>
                              </div>

                              <div className="flex items-center justify-between pt-2.5 border-t border-slate-800/80">
                                <span className="text-xs font-mono-tech font-bold text-amber-300">
                                  {formatGodCost(c.cost)}
                                </span>
                                <button
                                  disabled={!affordable || held >= c.maxStack}
                                  onClick={() => buyConsumable(c.id)}
                                  className={`clip-chamfer-sm text-xs px-3.5 py-1.5 font-black transition ${
                                    affordable && held < c.maxStack
                                      ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                                      : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                                  }`}
                                >
                                  {held >= c.maxStack ? '已满载' : '采购 ×1'}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= REPAIR & SAFEBOX TAB ================= */}
          {tab === 'repair' && (
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Light Pillar Bio-Repair */}
              <div className="bg-slate-950/80 border border-slate-800 clip-chamfer-sm p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <div className="text-[10px] font-mono-tech tracking-[0.22em] text-sky-400 uppercase">
                      // MAIN GOD LIGHT PILLAR
                    </div>
                    <h3 className="font-display text-lg font-black text-white tracking-wide">
                      主神全身光柱修复
                    </h3>
                  </div>
                  {save.activeTraumas.length > 0 && (
                    <button
                      onClick={repairAllTraumas}
                      disabled={save.points < totalRepairCost}
                      className={`clip-chamfer-sm px-4 py-2 text-xs font-black tracking-wider transition ${
                        save.points >= totalRepairCost
                          ? 'bg-sky-400 hover:bg-sky-300 text-slate-950 cursor-pointer shadow-[0_0_22px_rgba(56,189,248,0.45)]'
                          : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      召唤光柱 · 一键修复 ({totalRepairCost} 点)
                    </button>
                  )}
                </div>

                {save.activeTraumas.length === 0 ? (
                  <div className="p-4 bg-emerald-950/35 border border-emerald-500/40 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <HeartPulse className="w-6 h-6 text-emerald-400" />
                      <div>
                        <div className="text-sm font-bold text-emerald-200">
                          生命体征 100% 完好
                        </div>
                        <div className="text-xs text-emerald-300/75">
                          无任何副本残留创伤，状态处于巅峰。
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tech text-xs font-bold text-emerald-300 border border-emerald-500/40 px-2 py-0.5">
                      OPTIMAL
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {save.activeTraumas.map((id) => {
                      const def = TRAUMA_MAP.get(id);
                      if (!def) return null;
                      return (
                        <div
                          key={id}
                          className="flex items-center justify-between p-3 bg-rose-950/45 border border-rose-500/50 bg-hazard-crimson"
                        >
                          <div>
                            <div className="font-bold text-sm text-rose-100">{def.name}</div>
                            <div className="text-xs text-rose-300 font-mono-tech">
                              减益：{def.penaltySummary}
                            </div>
                          </div>
                          <button
                            onClick={() => repairTrauma(id)}
                            disabled={save.points < def.repairCost}
                            className={`clip-chamfer-sm px-3.5 py-1.5 text-xs font-black ${
                              save.points >= def.repairCost
                                ? 'bg-sky-400 hover:bg-sky-300 text-slate-950 cursor-pointer'
                                : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            修复 ({def.repairCost} 点)
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Storage Ring 4-Slot Vault */}
              <div className="bg-slate-950/80 border border-slate-800 clip-chamfer-sm p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-[10px] font-mono-tech tracking-[0.22em] text-amber-400 uppercase">
                      // DIMENSIONAL SAFE BOX
                    </div>
                    <h3 className="font-display text-base font-black text-white">
                      主神储物戒 · 4 格绝密安全箱
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-400">阵亡不掉落</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[0, 1, 2, 3].map((idx) => {
                    const item = save.safeBoxItemIds[idx];
                    return (
                      <div
                        key={idx}
                        className={`relative aspect-[4/3] flex flex-col items-center justify-center p-2.5 border ${
                          item
                            ? 'bg-amber-950/30 border-amber-400/55 shadow-[inset_0_0_16px_rgba(245,158,11,0.12)]'
                            : 'bg-slate-900/60 border-slate-800'
                        }`}
                      >
                        <CornerBrackets color={item ? 'gold' : 'slate'} size="xs" />
                        <span className="absolute top-1.5 left-2 text-[9px] font-mono-tech text-slate-500">
                          0{idx + 1}
                        </span>
                        <div
                          className={`text-xs font-bold text-center px-1 ${
                            item ? 'text-amber-200' : 'text-slate-600 font-mono-tech'
                          }`}
                        >
                          {item ?? 'EMPTY'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Collapsible Archive Terminal (keeps technical JSON out of sight until needed) */}
              <div className="bg-slate-950/65 border border-slate-800/80 clip-chamfer-sm p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Database className="w-3.5 h-3.5 text-slate-500" />
                    <span>本地轮回档案（自动保存）</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        audioManager.playUiSound('click');
                        setSaveBoxText(exportSave());
                        setShowSaveIO(true);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-slate-700 hover:border-sky-400 text-[11px] font-mono-tech text-slate-300 cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> 导出
                    </button>
                    <button
                      onClick={() => {
                        audioManager.playUiSound('click');
                        setShowSaveIO((v) => !v);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-slate-700 hover:border-sky-400 text-[11px] font-mono-tech text-slate-300 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" /> 导入
                    </button>
                  </div>
                </div>
                {showSaveIO && (
                  <div className="mt-3 space-y-2">
                    <textarea
                      value={saveBoxText}
                      onChange={(e) => setSaveBoxText(e.target.value)}
                      rows={4}
                      placeholder="粘贴 SaveDataV1 JSON..."
                      className="w-full bg-slate-950 border border-slate-700 p-2.5 text-xs font-mono-tech text-slate-200 focus:outline-none focus:border-sky-400"
                    />
                    <button
                      onClick={() => {
                        if (importSave(saveBoxText)) setShowSaveIO(false);
                      }}
                      className="clip-chamfer-sm px-4 py-1.5 bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-black cursor-pointer"
                    >
                      校验并恢复存档
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
