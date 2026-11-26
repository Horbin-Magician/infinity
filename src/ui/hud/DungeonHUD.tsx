import {
  AlertOctagon,
  Clock,
  Eye,
  Flame,
  Heart,
  Shield,
  Skull,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  BLOODLINE_MAP,
  CONSUMABLE_MAP,
  getDungeon,
  RULE_MAP,
  TRAUMA_MAP,
  WEAPON_MAP,
} from '@/data/index';
import { useGameStore } from '../store';
import { MiniRadar } from './MiniRadar';

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function DungeonHUD() {
  const snapshot = useGameStore((s) => s.snapshot);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const toggleWatch = useGameStore((s) => s.toggleWatch);
  const closeNoteModal = useGameStore((s) => s.closeNoteModal);

  if (snapshot.phase !== 'dungeon' || !snapshot.player || !snapshot.quest || !snapshot.dungeonId) {
    return null;
  }

  const dungeon = getDungeon(snapshot.dungeonId);
  const { player, quest, redCandle, activeBoss, nearbyInteractable, activeNoteModal, toasts } =
    snapshot;

  const bloodline = BLOODLINE_MAP.get(player.bloodlineId);
  const activeWeaponRt = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
  const activeWeaponDef = WEAPON_MAP.get(activeWeaponRt.weaponId);
  const secondaryWeaponRt = player.weapons[player.activeWeaponSlot === 0 ? 1 : 0];
  const secondaryWeaponDef = secondaryWeaponRt ? WEAPON_MAP.get(secondaryWeaponRt.weaponId) : null;

  const lowHp = player.hp / player.maxHp <= 0.32;
  const lowSanity = player.sanity < 30;
  const geneReady = player.geneCharge >= 100 && player.geneActiveSec <= 0;
  const geneActive = player.geneActiveSec > 0;
  const showOccultBars =
    dungeon.id === 'huaiyin_manor' ||
    bloodline?.branch === 'occult' ||
    player.sanity < player.maxSanity;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Screen atmospheric edge vignettes */}
      {lowHp && (
        <div className="fixed inset-0 shadow-[inset_0_0_120px_rgba(220,38,38,0.55)] animate-pulse pointer-events-none" />
      )}
      {geneActive && (
        <div className="fixed inset-0 shadow-[inset_0_0_95px_rgba(250,204,21,0.45)] border-2 border-amber-400/50 pointer-events-none" />
      )}
      {redCandle.phase === 'active' && (
        <div className="fixed inset-0 bg-rose-950/25 shadow-[inset_0_0_160px_rgba(127,29,29,0.75)] pointer-events-none" />
      )}
      {lowSanity && (
        <div className="fixed inset-0 shadow-[inset_0_0_110px_rgba(147,51,234,0.45)] pointer-events-none" />
      )}

      {/* TOP ROW */}
      <div className="fixed top-4 left-4 right-4 flex items-start justify-between gap-4">
        {/* Top-Left: Mission + Countdown + Rules */}
        <div className="w-72 space-y-2">
          <div className="bg-slate-950/82 border border-slate-700/80 rounded-xl p-3 backdrop-blur-md shadow-lg">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-bold text-sky-300 tracking-wide">
                {dungeon.name} · {snapshot.currentRoomName}
              </span>
              <span
                className={`flex items-center gap-1 font-mono text-xs font-bold px-2 py-0.5 rounded ${
                  quest.timeRemainingSec < 90
                    ? 'bg-rose-500/25 text-rose-300 animate-pulse'
                    : 'bg-slate-800 text-amber-300'
                }`}
              >
                <Clock className="w-3 h-3" />
                {formatClock(quest.timeRemainingSec)}
              </span>
            </div>

            <div className="text-xs font-semibold text-white">
              {quest.mainReadyToExtract
                ? quest.extractionActive
                  ? quest.extractionRemainingSec > 0
                    ? `坚守撤离点：剩余 ${Math.ceil(quest.extractionRemainingSec)} 秒`
                    : '光柱已降临！踏入撤离区回归'
                  : '主线条件达成！返回撤离点启动'
                : `${dungeon.mainQuest.title} (${quest.mainObjectiveProgress}/${quest.mainObjectiveTarget})`}
            </div>

            {/* Active Rules Chips */}
            <div className="flex flex-wrap gap-1 mt-2">
              {snapshot.activeRules.map((rId) => {
                const rule = RULE_MAP.get(rId);
                if (!rule) return null;
                return (
                  <span
                    key={rId}
                    className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${
                      rule.severity === 'lethal'
                        ? 'bg-rose-950/75 border-rose-500/50 text-rose-200'
                        : rule.severity === 'danger'
                          ? 'bg-amber-950/70 border-amber-500/40 text-amber-200'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    {rule.shortLabel}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Live Run Earnings */}
          <div className="inline-flex items-center gap-3 px-3 py-1.5 rounded-lg bg-slate-950/75 border border-slate-800 text-[11px] font-mono text-slate-300 backdrop-blur-sm">
            <span>击杀: {quest.kills}</span>
            <span className="text-amber-300">局内点数: +{quest.pointsEarnedInRun}</span>
            {quest.completedSideQuestIds.length > 0 && (
              <span className="text-purple-300">支线: {quest.completedSideQuestIds.length}✓</span>
            )}
          </div>
        </div>

        {/* Top-Center: Rule Alerts, Boss HP, Extraction Holdout, Toasts */}
        <div className="flex-1 max-w-xl flex flex-col items-center gap-2">
          {/* Red Candle Alert */}
          {redCandle.phase !== 'calm' && (
            <div
              className={`w-full px-5 py-3 rounded-xl border-2 text-center backdrop-blur-md shadow-2xl ${
                redCandle.phase === 'active'
                  ? 'bg-rose-950/92 border-rose-400 text-rose-100 animate-pulse-danger'
                  : 'bg-amber-950/90 border-amber-400 text-amber-100'
              }`}
            >
              <div className="flex items-center justify-center gap-2 font-black text-sm tracking-wider">
                <AlertOctagon className="w-5 h-5" />
                {redCandle.phase === 'warning'
                  ? `阴风唢呐将至！${redCandle.timer.toFixed(1)} 秒后立刻停止移动与开火！`
                  : `【红烛熄灭 · 严禁移动与攻击】剩余 ${redCandle.timer.toFixed(1)} 秒`}
              </div>
            </div>
          )}

          {/* Extraction Holdout Banner */}
          {quest.extractionActive && (
            <div className="w-full px-5 py-2.5 rounded-xl bg-sky-950/88 border border-sky-400/70 text-center backdrop-blur-md">
              <div className="text-xs font-mono text-sky-300 uppercase tracking-widest">
                {quest.extractionRemainingSec > 0
                  ? '主神回归光柱充能中 · 请守住阵地'
                  : '主神光柱已就绪 · 立即进入蓝光撤离区！'}
              </div>
              {quest.extractionRemainingSec > 0 && (
                <div className="text-2xl font-black font-mono text-white mt-0.5">
                  {quest.extractionRemainingSec.toFixed(1)}s
                </div>
              )}
            </div>
          )}

          {/* Boss HP Bar */}
          {activeBoss && (
            <div className="w-full px-4 py-2.5 rounded-xl bg-slate-950/88 border border-rose-500/60 backdrop-blur-md shadow-xl">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-black text-rose-300 flex items-center gap-1.5">
                  <Skull className="w-4 h-4" />
                  {activeBoss.name}
                </span>
                <span className="font-mono text-rose-200">
                  {Math.ceil(activeBoss.hp)} / {activeBoss.maxHp}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-900 overflow-hidden border border-rose-950">
                <div
                  className="h-full bg-gradient-to-r from-rose-700 via-rose-500 to-amber-400 transition-all duration-100"
                  style={{ width: `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Live Toasts */}
          <div className="flex flex-col items-center gap-1.5 w-full">
            {toasts.slice(-3).map((t) => (
              <div
                key={t.id}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border backdrop-blur-md shadow ${
                  t.level === 'success'
                    ? 'bg-emerald-950/85 border-emerald-400/50 text-emerald-100'
                    : t.level === 'danger'
                      ? 'bg-rose-950/88 border-rose-400/60 text-rose-100'
                      : t.level === 'warning'
                        ? 'bg-amber-950/85 border-amber-400/50 text-amber-100'
                        : 'bg-slate-950/82 border-sky-400/40 text-sky-100'
                }`}
              >
                {t.text}
              </div>
            ))}
          </div>
        </div>

        {/* Top-Right: Tactical MiniRadar + Watch/Audio Controls */}
        <div className="flex flex-col items-end gap-2">
          <MiniRadar />
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              onClick={() => toggleWatch()}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950/85 border border-sky-500/40 hover:border-sky-400 text-[11px] font-semibold text-sky-200 cursor-pointer backdrop-blur-md"
            >
              [Tab] 主神腕表
            </button>
            <button
              onClick={toggleMute}
              className="p-1.5 rounded-lg bg-slate-950/85 border border-slate-700 hover:border-sky-400 text-slate-300 cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* CENTER-BOTTOM CONTEXTUAL INTERACT PROMPT & RELOAD/HEAL BAR */}
      <div className="fixed bottom-36 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        {player.reloadProgress > 0 && (
          <div className="w-56 bg-slate-950/90 border border-slate-700 rounded-lg p-2 backdrop-blur-md">
            <div className="flex justify-between text-[10px] font-mono text-slate-300 mb-1">
              <span>换弹中...</span>
              <span className={player.inPerfectReloadWindow ? 'text-amber-300 font-bold' : 'text-slate-400'}>
                {player.inPerfectReloadWindow ? '按 R 完美换弹！' : 'R 精准区间'}
              </span>
            </div>
            <div className="relative h-2 rounded bg-slate-800 overflow-hidden">
              {/* Perfect reload sweet spot 48%-72% */}
              <div
                className="absolute top-0 bottom-0 bg-amber-400/55"
                style={{ left: '48%', width: '24%' }}
              />
              <div
                className="absolute top-0 bottom-0 w-1.5 bg-white shadow-[0_0_8px_#fff]"
                style={{ left: `${Math.min(98, player.reloadProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {player.useItemProgress > 0 && (
          <div className="w-48 bg-slate-950/90 border border-emerald-500/50 rounded-lg p-2 backdrop-blur-md">
            <div className="text-[10px] font-mono text-emerald-300 mb-1 text-center">
              使用止血喷雾中...
            </div>
            <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-400"
                style={{ width: `${player.useItemProgress * 100}%` }}
              />
            </div>
          </div>
        )}

        {nearbyInteractable && !activeNoteModal && (
          <div
            className={`px-4 py-2 rounded-xl border backdrop-blur-md shadow-xl text-xs font-bold tracking-wide ${
              nearbyInteractable.locked
                ? 'bg-slate-950/88 border-amber-500/50 text-amber-200'
                : 'bg-sky-950/90 border-sky-400 text-white shadow-[0_0_20px_rgba(56,189,248,0.3)]'
            }`}
          >
            {nearbyInteractable.hint}
          </div>
        )}
      </div>

      {/* BOTTOM-LEFT: VITALS + GENE LOCK */}
      <div className="fixed bottom-4 left-4 w-80 bg-slate-950/85 border border-slate-700/80 rounded-2xl p-3.5 backdrop-blur-md shadow-xl space-y-2.5">
        {/* HP & Shield */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="flex items-center gap-1.5 font-bold text-slate-200">
              <Heart className="w-3.5 h-3.5 text-rose-400" />
              生命值
              {player.isSneaking && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                  潜行中
                </span>
              )}
            </span>
            <span className="font-mono font-bold text-white">
              {player.hp}/{player.maxHp}
              {player.shield > 0 && (
                <span className="text-sky-300 ml-1.5">+{player.shield} 盾</span>
              )}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-900 overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-all duration-100 ${
                lowHp ? 'bg-rose-500' : 'bg-gradient-to-r from-rose-600 to-emerald-400'
              }`}
              style={{ width: `${Math.max(0, (player.hp / player.maxHp) * 100)}%` }}
            />
          </div>
          {player.shield > 0 && (
            <div className="h-1 w-full rounded-full bg-slate-900 overflow-hidden mt-1">
              <div
                className="h-full bg-sky-400"
                style={{ width: `${Math.min(100, player.shield)}%` }}
              />
            </div>
          )}
        </div>

        {/* Stamina & Viral Toxin / Occult Spirit & Sanity */}
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div>
            <div className="flex justify-between text-slate-400 mb-0.5">
              <span>体力 [Space]</span>
              <span className="font-mono">{player.stamina}</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-sky-400"
                style={{ width: `${(player.stamina / player.maxStamina) * 100}%` }}
              />
            </div>
          </div>

          {player.viralToxin > 0 ? (
            <div>
              <div className="flex justify-between text-emerald-300 mb-0.5">
                <span>尸毒值</span>
                <span className="font-mono">{player.viralToxin}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-emerald-400"
                  style={{ width: `${player.viralToxin}%` }}
                />
              </div>
            </div>
          ) : showOccultBars ? (
            <div>
              <div className="flex justify-between text-purple-300 mb-0.5">
                <span>理智 / 灵力</span>
                <span className="font-mono">
                  {player.sanity} / {player.spirit}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-purple-400"
                  style={{ width: `${(player.sanity / player.maxSanity) * 100}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-end text-[10px] text-slate-400 font-mono">
              {bloodline?.name}
            </div>
          )}
        </div>

        {/* GENE LOCK GAUGE */}
        <div
          className={`p-2 rounded-xl border ${
            geneActive
              ? 'bg-amber-950/60 border-amber-400'
              : geneReady
                ? 'bg-amber-950/40 border-amber-400/80 animate-pulse'
                : player.geneBacklashSec > 0
                  ? 'bg-rose-950/50 border-rose-500/40'
                  : 'bg-slate-900/80 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="font-bold flex items-center gap-1 text-amber-300">
              <Zap className="w-3.5 h-3.5" />
              {geneActive
                ? `一阶基因锁爆发 (${player.geneActiveSec}s)`
                : player.geneBacklashSec > 0
                  ? `基因锁反噬疲劳 (${player.geneBacklashSec}s)`
                  : geneReady
                    ? '按 [G] 解开一阶基因锁！'
                    : '基因锁潜能 [G]'}
            </span>
            <span className="font-mono text-amber-200">
              {geneActive ? 'ACTIVE' : `${player.geneCharge}%`}
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-950 overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                geneActive
                  ? 'bg-gradient-to-r from-amber-300 to-rose-400'
                  : player.geneBacklashSec > 0
                    ? 'bg-rose-600'
                    : 'bg-gradient-to-r from-amber-500 to-yellow-300'
              }`}
              style={{
                width: `${
                  geneActive
                    ? (player.geneActiveSec / 6) * 100
                    : player.geneBacklashSec > 0
                      ? (player.geneBacklashSec / 8) * 100
                      : player.geneCharge
                }%`,
              }}
            />
          </div>
        </div>

        {/* Active Traumas badges */}
        {player.traumas.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {player.traumas.map((tId) => (
              <span
                key={tId}
                className="text-[10px] px-1.5 py-0.5 rounded bg-rose-950/80 border border-rose-500/40 text-rose-200"
              >
                创伤：{TRAUMA_MAP.get(tId)?.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* BOTTOM-RIGHT: WEAPONS + CONSUMABLES + ACTIVE SKILL */}
      <div className="fixed bottom-4 right-4 flex flex-col items-end gap-2">
        {/* Active Bloodline Skill (Maoshan Eye of Heaven) */}
        {bloodline?.activeSkillId && (
          <div className="px-3 py-1.5 rounded-xl bg-emerald-950/85 border border-emerald-400/50 backdrop-blur-md flex items-center gap-2 text-xs">
            <Eye className="w-3.5 h-3.5 text-emerald-300" />
            <span className="font-bold text-emerald-100">[Q] {bloodline.activeSkillName}</span>
            <span className="font-mono text-emerald-300">
              {player.eyeOfHeavenSec > 0
                ? `生效 ${player.eyeOfHeavenSec}s`
                : player.activeSkillCooldown > 0
                  ? `${player.activeSkillCooldown}s`
                  : '就绪 (15灵)'}
            </span>
          </div>
        )}

        {/* Active Weapon Card */}
        <div className="w-72 bg-slate-950/85 border border-slate-700/80 rounded-2xl p-3.5 backdrop-blur-md shadow-xl">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div>
              <div className="text-sm font-black text-white flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-sky-400" />
                {activeWeaponDef?.name}
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                伤害类型：{activeWeaponDef?.damageType} · 噪音 {activeWeaponDef?.noiseRadius}m
              </div>
            </div>
            <div className="text-right">
              {activeWeaponDef && activeWeaponDef.magazineSize > 0 ? (
                <div className="font-mono">
                  <span
                    className={`text-2xl font-black ${
                      activeWeaponRt.ammoInMag === 0 ? 'text-rose-400' : 'text-white'
                    }`}
                  >
                    {activeWeaponRt.ammoInMag}
                  </span>
                  <span className="text-xs text-slate-400"> / {activeWeaponRt.reserveAmmo}</span>
                </div>
              ) : (
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-sky-300">
                  {activeWeaponDef?.spiritCost ? `耗 ${activeWeaponDef.spiritCost} 灵力` : '近战'}
                </span>
              )}
            </div>
          </div>

          {secondaryWeaponDef && (
            <div className="text-[11px] text-slate-400 border-t border-slate-800 pt-1.5 mt-1.5 flex items-center justify-between">
              <span>[X / 滚轮] 切换副手：{secondaryWeaponDef.name}</span>
              <Sparkles className="w-3 h-3 text-slate-500" />
            </div>
          )}
        </div>

        {/* 4 Consumables Hotbar */}
        <div className="grid grid-cols-4 gap-1.5 w-72">
          {player.consumables.map((slot, idx) => {
            const def = slot ? CONSUMABLE_MAP.get(slot.id) : null;
            const isPassive = def?.effectType === 'substitute_death';
            return (
              <div
                key={idx}
                className={`p-2 rounded-xl border backdrop-blur-md text-center ${
                  def
                    ? isPassive
                      ? 'bg-purple-950/75 border-purple-400/50'
                      : 'bg-slate-950/85 border-slate-700'
                    : 'bg-slate-950/50 border-slate-800/70 opacity-55'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span className="px-1 rounded bg-slate-800 text-slate-200">{idx + 1}</span>
                  <span>{slot ? `×${slot.count}` : ''}</span>
                </div>
                <div className="text-[11px] font-semibold text-slate-100 truncate mt-1">
                  {def ? def.name.slice(0, 4) : '空'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* LORE NOTE MODAL */}
      {activeNoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm pointer-events-auto">
          <div className="w-full max-w-lg bg-slate-950 border border-amber-400/50 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-[11px] font-mono text-amber-400">
                  情报记录 · {activeNoteModal.roomName}
                </div>
                <h3 className="text-lg font-bold text-white mt-0.5">{activeNoteModal.title}</h3>
              </div>
              <Shield className="w-5 h-5 text-amber-400/70" />
            </div>
            <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line bg-slate-900/80 border border-slate-800 rounded-xl p-4">
              {activeNoteModal.body}
            </p>
            <div className="mt-5 flex justify-end">
              <button
                onClick={closeNoteModal}
                className="px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
              >
                记入主神腕表并关闭 [Esc / Space]
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
