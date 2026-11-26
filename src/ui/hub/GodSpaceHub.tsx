import { useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  Compass,
  Dna,
  Download,
  HeartPulse,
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
  type GodCost,
} from '@/data/index';
import { canAffordCost } from '@/core/systems/EconomySystem';
import { useGameStore } from '../store';

type HubTab = 'deploy' | 'exchange' | 'repair';

function formatCost(cost: GodCost): string {
  const parts: string[] = [];
  if (cost.points > 0) parts.push(`${cost.points} 点`);
  if (cost.sideQuest) parts.push(`${cost.sideQuest.count}×${cost.sideQuest.rank}级支线`);
  return parts.length > 0 ? parts.join(' + ') : '免费';
}

const BRANCH_BADGE: Record<string, { label: string; cls: string }> = {
  tech: { label: '科技', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/30' },
  bloodline: { label: '基因', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/30' },
  occult: { label: '民俗', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' },
  neutral: { label: '中立', cls: 'bg-slate-500/20 text-slate-300 border-slate-400/30' },
};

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

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 md:p-6 pointer-events-none">
      {/* Top Status Bar */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 bg-slate-950/80 border border-sky-500/30 rounded-xl px-4 py-3 backdrop-blur-md shadow-lg">
        <div className="flex items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-wider text-white">主神空间</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-sky-300">
                第 {save.runCount + 1} 次轮回
              </span>
              {debtModeActive && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-600/30 border border-rose-400 text-rose-200 animate-pulse">
                  偿债模式 · 收益 ×2（失误 {save.debtStrikes}/2）
                </span>
              )}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              当前血统：<span className="text-sky-200 font-medium">{equippedBloodline?.name}</span> · 武器：
              <span className="text-slate-200">{primaryWep?.name}</span>
              {secondaryWep ? ` / ${secondaryWep.name}` : ''}
            </div>
          </div>
        </div>

        {/* Dual Currency Wallet */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-lg bg-slate-900/90 border border-amber-500/35 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span className="text-xs text-slate-400">奖励点</span>
            <span
              className={`font-mono font-bold text-base ${
                save.points < 0 ? 'text-rose-400' : 'text-amber-300'
              }`}
            >
              {save.points}
            </span>
          </div>

          <div className="px-3 py-1.5 rounded-lg bg-slate-900/90 border border-purple-500/35 flex items-center gap-2 text-xs font-mono">
            <span className="text-purple-300 font-sans">支线剧情</span>
            {SIDE_QUEST_RANKS.map((rank) => (
              <span
                key={rank}
                className={`px-1.5 py-0.5 rounded ${
                  save.sideQuests[rank] > 0
                    ? 'bg-purple-500/30 text-purple-100 font-bold'
                    : 'bg-slate-800/80 text-slate-500'
                }`}
              >
                {rank}:{save.sideQuests[rank]}
              </span>
            ))}
          </div>

          <button
            onClick={toggleMute}
            className="p-2 rounded-lg bg-slate-900/85 border border-slate-700 hover:border-sky-400 text-slate-300 cursor-pointer"
            title={muted ? '取消静音' : '静音'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Toast stack */}
      {toasts.length > 0 && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 flex flex-col gap-2 w-full max-w-lg px-4 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-2 rounded-lg text-xs font-medium backdrop-blur-md border shadow-lg text-center ${
                t.level === 'success'
                  ? 'bg-emerald-950/85 border-emerald-400/50 text-emerald-100'
                  : t.level === 'danger'
                    ? 'bg-rose-950/90 border-rose-400/60 text-rose-100'
                    : t.level === 'warning'
                      ? 'bg-amber-950/85 border-amber-400/50 text-amber-100'
                      : 'bg-sky-950/85 border-sky-400/50 text-sky-100'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      )}

      {/* Main Content Area: Left Navigation + Right Floating Terminal (leaves center-left view of 3D God Sphere visible) */}
      <div className="flex-1 flex flex-col md:flex-row items-stretch justify-between gap-4 my-3 min-h-0">
        {/* Left compact nav & active loadout summary */}
        <aside className="pointer-events-auto md:w-60 flex flex-col gap-3 shrink-0">
          <nav className="bg-slate-950/80 border border-slate-800 rounded-xl p-2 backdrop-blur-md flex md:flex-col gap-1.5">
            <button
              onClick={() => setTab('deploy')}
              className={`flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition cursor-pointer ${
                tab === 'deploy'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>副本出征终端</span>
            </button>
            <button
              onClick={() => setTab('exchange')}
              className={`flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition cursor-pointer ${
                tab === 'exchange'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>主神兑换清单</span>
            </button>
            <button
              onClick={() => setTab('repair')}
              className={`flex-1 flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-semibold transition cursor-pointer ${
                tab === 'repair'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <HeartPulse className="w-4 h-4" />
                <span>光柱修复 & 储物戒</span>
              </span>
              {save.activeTraumas.length > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-rose-500 text-white font-bold">
                  {save.activeTraumas.length}
                </span>
              )}
            </button>
          </nav>

          {/* Current Consumables Quick View */}
          <div className="hidden md:flex flex-col gap-2 bg-slate-950/75 border border-slate-800 rounded-xl p-3.5 backdrop-blur-md">
            <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Backpack className="w-3.5 h-3.5 text-sky-400" />
              <span>随身底牌快捷栏 (1-4)</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {save.equippedConsumables.map((slot, idx) => {
                const def = slot ? CONSUMABLE_MAP.get(slot.id) : null;
                return (
                  <div
                    key={idx}
                    className="p-2 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px]"
                  >
                    <div className="text-slate-500 font-mono">槽位 [{idx + 1}]</div>
                    <div className="text-slate-200 font-medium truncate mt-0.5">
                      {def ? `${def.name} ×${slot!.count}` : '空槽'}
                    </div>
                  </div>
                );
              })}
            </div>
            {save.activeTraumas.length > 0 && (
              <div className="mt-1 p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <div>
                  携带 {save.activeTraumas.length} 项战后创伤，建议出征前进行主神修复！
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Right Main Panel */}
        <section className="pointer-events-auto flex-1 max-w-3xl ml-auto bg-slate-950/82 border border-slate-800/90 rounded-2xl p-5 backdrop-blur-md overflow-y-auto shadow-2xl">
          {tab === 'deploy' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">选择传送副本</h2>
                <span className="text-xs text-slate-400">
                  1 级高阶支线可自动拆解为 3 个低一阶支线
                </span>
              </div>

              {/* Dungeon selector cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {VALIDATED_DUNGEONS.map((d) => {
                  const selected = d.id === selectedDungeon.id;
                  return (
                    <button
                      key={d.id}
                      onClick={() => setSelectedDungeonId(d.id)}
                      className={`text-left p-4 rounded-xl border transition cursor-pointer ${
                        selected
                          ? 'bg-sky-950/45 border-sky-400 shadow-[0_0_24px_rgba(56,189,248,0.2)]'
                          : 'bg-slate-900/65 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-base text-white">{d.name}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-sky-300">
                          {d.genreTag}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mb-2">{d.subtitle}</div>
                      <div className="text-xs font-mono text-amber-300/90">
                        {d.difficultyLabel} · 主线 {d.mainQuest.rewardPoints} 点
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected dungeon briefing */}
              <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-4 space-y-4">
                <div>
                  <div className="text-xs uppercase tracking-widest text-sky-400 font-mono mb-1">
                    主神任务简报 · 抹杀时限 {Math.round(selectedDungeon.timeLimitSec / 60)} 分钟
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {selectedDungeon.briefingTeaser}
                  </p>
                </div>

                {/* World rules */}
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2">副本世界规则</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    {selectedDungeon.ruleIds.map((rId) => {
                      const rule = RULE_MAP.get(rId);
                      if (!rule) return null;
                      return (
                        <div
                          key={rId}
                          className={`p-2.5 rounded-lg border text-xs ${
                            rule.severity === 'lethal'
                              ? 'bg-rose-950/50 border-rose-500/40 text-rose-100'
                              : rule.severity === 'danger'
                                ? 'bg-amber-950/40 border-amber-500/35 text-amber-100'
                                : 'bg-slate-950/60 border-slate-700 text-slate-200'
                          }`}
                        >
                          <div className="font-bold mb-1">{rule.name}</div>
                          <div className="text-[11px] opacity-85 leading-snug">
                            {rule.description}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Hidden side quests preview */}
                <div>
                  <div className="text-xs font-semibold text-purple-300 mb-1.5">
                    已知隐藏支线线索（产出硬通货支线剧情）
                  </div>
                  <div className="space-y-1.5">
                    {selectedDungeon.sideQuests.map((sq) => {
                      const doneBefore = save.completedSideQuestIds.includes(sq.id);
                      return (
                        <div
                          key={sq.id}
                          className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg bg-slate-950/65 border border-purple-500/20"
                        >
                          <div>
                            <span className="text-purple-200 font-semibold">{sq.name}</span>
                            {doneBefore && (
                              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                历史达成
                              </span>
                            )}
                            <p className="text-slate-400 text-[11px] mt-0.5">{sq.description}</p>
                          </div>
                          <span className="shrink-0 font-mono text-purple-300 font-bold">
                            {sq.rewardSideQuest.count}×{sq.rewardSideQuest.rank} + {sq.rewardPoints}点
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Wisdom comms tip */}
                <div className="p-3 rounded-lg bg-sky-950/40 border border-sky-500/30 text-xs text-sky-100 leading-relaxed">
                  {selectedDungeon.wisdomHint}
                </div>

                <div className="sticky bottom-0 -mx-4 -mb-4 px-4 py-3 bg-slate-950/92 border-t border-sky-500/25 backdrop-blur-md flex items-center justify-between rounded-b-xl">
                  <span className="text-xs text-slate-400">
                    准备就绪：点击立即传送并开启抹杀倒计时
                  </span>
                  <button
                    onClick={() => startDungeon(selectedDungeon.id)}
                    className="px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black tracking-wider transition cursor-pointer shadow-[0_0_28px_rgba(56,189,248,0.4)]"
                  >
                    踏入光柱 · 传送降临《{selectedDungeon.name}》
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'exchange' && (
            <div className="space-y-6">
              {/* Bloodlines */}
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
                  <Dna className="w-4 h-4 text-rose-400" />
                  <span>基因与神秘学血统（定义被动、移速与专属位移）</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {VALIDATED_BLOODLINES.map((b) => {
                    const owned = save.unlockedBloodlineIds.includes(b.id);
                    const equipped = save.equippedBloodlineId === b.id;
                    const affordable = canAffordCost(save, b.cost);
                    const badge = BRANCH_BADGE[b.branch]!;
                    return (
                      <div
                        key={b.id}
                        className={`p-3.5 rounded-xl border ${
                          equipped
                            ? 'bg-sky-950/35 border-sky-400/60'
                            : 'bg-slate-900/70 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-sm text-white">{b.name}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded border ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mb-3 leading-relaxed">
                          {b.description}
                        </p>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono text-amber-300">
                            {owned ? '已解锁' : formatCost(b.cost)}
                          </span>
                          {equipped ? (
                            <span className="text-xs px-3 py-1 rounded bg-sky-500/25 text-sky-200 font-semibold">
                              当前激活
                            </span>
                          ) : owned ? (
                            <button
                              onClick={() => equipBloodline(b.id)}
                              className="text-xs px-3 py-1.5 rounded bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-slate-200 font-semibold transition cursor-pointer"
                            >
                              切换血统
                            </button>
                          ) : (
                            <button
                              disabled={!affordable}
                              onClick={() => buyBloodline(b.id)}
                              className={`text-xs px-3 py-1.5 rounded font-semibold transition ${
                                affordable
                                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              兑换强化
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Weapons */}
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
                  <Swords className="w-4 h-4 text-sky-400" />
                  <span>跨体系武器与法器（主手/副手自由混搭，局内按 X 切换）</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {VALIDATED_WEAPONS.map((w) => {
                    const owned = save.ownedWeaponIds.includes(w.id);
                    const isPrimary = save.equippedWeaponIds[0] === w.id;
                    const isSecondary = save.equippedWeaponIds[1] === w.id;
                    const affordable = canAffordCost(save, w.cost);
                    const badge = BRANCH_BADGE[w.branch]!;
                    return (
                      <div
                        key={w.id}
                        className={`p-3.5 rounded-xl border ${
                          isPrimary || isSecondary
                            ? 'bg-sky-950/30 border-sky-400/50'
                            : 'bg-slate-900/70 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-sm text-white">{w.name}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded border ${badge.cls}`}>
                            {badge.label} · {w.damageType}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-300 mb-1.5">
                          伤害 {w.baseDamage}
                          {w.pellets > 1 ? `×${w.pellets}` : ''} · 射速 {w.fireRate}/s · 噪音 {w.noiseRadius}m
                        </div>
                        <p className="text-xs text-slate-400 mb-3 leading-snug">{w.description}</p>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono text-amber-300">
                            {owned ? '已拥有' : formatCost(w.cost)}
                          </span>
                          {owned ? (
                            <div className="flex gap-1.5">
                              <button
                                onClick={() => equipWeapon(w.id, 0)}
                                className={`text-xs px-2.5 py-1 rounded font-semibold cursor-pointer ${
                                  isPrimary
                                    ? 'bg-sky-500 text-slate-950'
                                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                }`}
                              >
                                {isPrimary ? '主手中' : '装主手'}
                              </button>
                              <button
                                onClick={() => equipWeapon(w.id, 1)}
                                className={`text-xs px-2.5 py-1 rounded font-semibold cursor-pointer ${
                                  isSecondary
                                    ? 'bg-sky-500 text-slate-950'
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
                              className={`text-xs px-3 py-1.5 rounded font-semibold transition ${
                                affordable
                                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              兑换
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Consumables */}
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  <span>一次性底牌消耗品（局内按 1~4 快速触发）</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {VALIDATED_CONSUMABLES.map((c) => {
                    const affordable = canAffordCost(save, c.cost);
                    const held = save.equippedConsumables.reduce(
                      (sum, s) => (s && s.id === c.id ? sum + s.count : sum),
                      0
                    );
                    const badge = BRANCH_BADGE[c.branch]!;
                    return (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-xl border bg-slate-900/70 border-slate-800"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-sm text-white">
                            {c.name}{' '}
                            {held > 0 && (
                              <span className="text-xs text-sky-300 font-mono">
                                ({held}/{c.maxStack})
                              </span>
                            )}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded border ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mb-3 leading-snug">{c.description}</p>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono text-amber-300">
                            {formatCost(c.cost)}
                          </span>
                          <button
                            disabled={!affordable}
                            onClick={() => buyConsumable(c.id)}
                            className={`text-xs px-3 py-1.5 rounded font-semibold transition ${
                              affordable
                                ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            采购 ×1
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'repair' && (
            <div className="space-y-6">
              {/* Post-run trauma repair */}
              <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-base font-bold text-white">主神全身光柱修复</h3>
                    <p className="text-xs text-slate-400">
                      副本中遗留的持久创伤会削弱下局属性，可在此花费奖励点召唤主神光柱彻底治愈。
                    </p>
                  </div>
                  {save.activeTraumas.length > 0 && (
                    <button
                      onClick={repairAllTraumas}
                      disabled={save.points < totalRepairCost}
                      className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                        save.points >= totalRepairCost
                          ? 'bg-sky-400 hover:bg-sky-300 text-slate-950 cursor-pointer shadow-[0_0_20px_rgba(56,189,248,0.4)]'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      一键全身修复 ({totalRepairCost} 点)
                    </button>
                  )}
                </div>

                {save.activeTraumas.length === 0 ? (
                  <div className="p-4 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-sm text-emerald-200">
                    当前生命体征完好，无任何战后创伤。
                  </div>
                ) : (
                  <div className="space-y-2">
                    {save.activeTraumas.map((id) => {
                      const def = TRAUMA_MAP.get(id);
                      if (!def) return null;
                      return (
                        <div
                          key={id}
                          className="flex items-center justify-between p-3 rounded-lg bg-rose-950/40 border border-rose-500/40"
                        >
                          <div>
                            <div className="font-bold text-sm text-rose-200">{def.name}</div>
                            <div className="text-xs text-rose-300/80">{def.penaltySummary}</div>
                          </div>
                          <button
                            onClick={() => repairTrauma(id)}
                            disabled={save.points < def.repairCost}
                            className={`px-3 py-1.5 rounded text-xs font-bold ${
                              save.points >= def.repairCost
                                ? 'bg-sky-400 hover:bg-sky-300 text-slate-950 cursor-pointer'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            光柱修复 ({def.repairCost} 点)
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Storage Ring Safe Box */}
              <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-4">
                <h3 className="text-base font-bold text-white mb-1">主神储物戒（安全箱 · 4 格）</h3>
                <p className="text-xs text-slate-400 mb-3">
                  存放高价值战利品与关键支线证物，即使在副本中阵亡被强制拉回也不会丢失。
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[0, 1, 2, 3].map((idx) => {
                    const item = save.safeBoxItemIds[idx];
                    return (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-center"
                      >
                        <div className="text-[10px] font-mono text-slate-500">安全格 #{idx + 1}</div>
                        <div className="text-xs font-semibold text-amber-200 mt-1">
                          {item ?? '— 空置 —'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Save Export/Import */}
              <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">本地存档 JSON 备份 / 导入</h3>
                    <p className="text-xs text-slate-400">
                      存档自动保存于浏览器 LocalStorage，支持手动导出与导入校验。
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setSaveBoxText(exportSave());
                        setShowSaveIO(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> 导出 JSON
                    </button>
                    <button
                      onClick={() => setShowSaveIO((v) => !v)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" /> 导入
                    </button>
                  </div>
                </div>
                {showSaveIO && (
                  <div className="mt-3 space-y-2">
                    <textarea
                      value={saveBoxText}
                      onChange={(e) => setSaveBoxText(e.target.value)}
                      rows={5}
                      placeholder="粘贴 SaveDataV1 JSON..."
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 p-2.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-sky-400"
                    />
                    <button
                      onClick={() => {
                        if (importSave(saveBoxText)) setShowSaveIO(false);
                      }}
                      className="px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      校验并覆盖当前存档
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
