import {
  AlertTriangle,
  Award,
  Clock,
  FileText,
  Heart,
  Radio,
  ShieldAlert,
  X,
} from 'lucide-react';
import { BLOODLINE_MAP, getDungeon, RULE_MAP, WEAPON_MAP } from '@/data/index';
import { CornerBrackets, KeyCap, RANK_STYLE } from '../components/GamePrimitives';
import { gameWorld, useGameStore } from '../store';

export function GodWatchOverlay() {
  const snapshot = useGameStore((s) => s.snapshot);
  const toggleWatch = useGameStore((s) => s.toggleWatch);
  const syncSnapshot = useGameStore((s) => s.syncSnapshot);

  if (!snapshot.watchOpen || !snapshot.dungeonId || !snapshot.quest || !snapshot.player) {
    return null;
  }

  const dungeon = getDungeon(snapshot.dungeonId);
  const bloodline = BLOODLINE_MAP.get(snapshot.player.bloodlineId);
  const activeWep = WEAPON_MAP.get(
    (snapshot.player.weapons[snapshot.player.activeWeaponSlot] ?? snapshot.player.weapons[0])
      .weaponId
  );
  const objPct =
    snapshot.quest.mainObjectiveTarget > 0
      ? Math.min(
          100,
          (snapshot.quest.mainObjectiveProgress / snapshot.quest.mainObjectiveTarget) * 100
        )
      : 100;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#03060d]/72 backdrop-blur-sm pointer-events-auto">
      <div className="pointer-events-none fixed inset-0 bg-crt-lines opacity-35" />

      <div className="relative w-full max-w-4xl max-h-[88vh] flex flex-col hud-panel bg-tac-grid clip-chamfer-lg border-sky-400/65 shadow-[0_0_70px_rgba(14,165,233,0.3)] overflow-hidden">
        <CornerBrackets color="cyan" size="md" />

        {/* Holographic Watch Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-sky-950/55 border-b border-sky-400/35">
          <div className="flex items-center gap-3.5">
            <div className="relative w-10 h-10 rounded-full border-2 border-sky-400/75 bg-sky-950/80 flex items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.45)]">
              <Clock
                className="w-5 h-5 text-sky-300 animate-spin"
                style={{ animationDuration: '9s' }}
              />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-display text-lg font-black text-white tracking-wider">
                  主神腕表
                </span>
                <span className="text-[10px] font-mono-tech font-bold px-2 py-0.5 bg-sky-400/20 border border-sky-300/60 text-sky-200 tracking-widest">
                  TIME DILATION · 15%
                </span>
              </div>
              <div className="text-xs text-sky-300/80 font-mono-tech mt-0.5">
                位面：《{dungeon.name}》 // 区域：{snapshot.currentRoomName}
              </div>
            </div>
          </div>

          <button
            onClick={() => toggleWatch(false)}
            className="clip-chamfer-sm flex items-center gap-2 px-3.5 py-1.5 bg-slate-950/90 border border-sky-500/50 hover:border-sky-300 text-xs font-bold text-sky-100 cursor-pointer transition"
          >
            <X className="w-4 h-4" />
            <span>恢复流速</span>
            <KeyCap size="xs" accent="cyan">
              TAB
            </KeyCap>
          </button>
        </div>

        {/* Live Bio Telemetry Strip */}
        <div className="px-6 py-2.5 bg-slate-950/90 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-3 text-xs font-mono-tech">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5 text-rose-300 font-bold">
              <Heart className="w-3.5 h-3.5" /> HP {snapshot.player.hp}/{snapshot.player.maxHp}
            </span>
            <span className="text-purple-300">
              理智 {snapshot.player.sanity}/{snapshot.player.maxSanity}
            </span>
            <span className="text-emerald-300">
              灵力 {snapshot.player.spirit}/{snapshot.player.maxSpirit}
            </span>
            <span className="text-amber-300 font-bold">
              潜能 {snapshot.player.geneCharge}%
            </span>
          </div>
          <div className="text-slate-400">
            血统：<strong className="text-slate-100">{bloodline?.name}</strong> · 武器：
            <strong className="text-sky-200">{activeWep?.name}</strong>
          </div>
        </div>

        {/* Watch Body */}
        <div className="p-5 md:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left: Missions & Wisdom Channel */}
          <div className="space-y-4">
            <div className="p-4 bg-slate-950/85 border border-sky-500/35 clip-chamfer-sm">
              <div className="flex items-center justify-between text-[10px] font-mono-tech text-sky-400 uppercase tracking-widest mb-1.5">
                <span>// MAIN DIRECTIVE · 主线任务</span>
                <span className="text-emerald-300 font-bold">
                  {snapshot.quest.mainObjectiveProgress} / {snapshot.quest.mainObjectiveTarget}
                </span>
              </div>
              <div className="text-base font-bold text-white">{dungeon.mainQuest.title}</div>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {dungeon.mainQuest.description}
              </p>
              <div className="h-2 w-full bg-slate-900 border border-slate-800 mt-3 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-emerald-400"
                  style={{ width: `${snapshot.quest.mainReadyToExtract ? 100 : objPct}%` }}
                />
              </div>
              {snapshot.quest.mainReadyToExtract && (
                <div className="mt-2 text-xs font-bold text-emerald-300">
                  ✓ 主线条件已满足，请立即前往撤离点启动回归光柱！
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-950/85 border border-purple-500/35 clip-chamfer-sm">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-tech text-purple-300 uppercase tracking-widest mb-2.5">
                <Award className="w-3.5 h-3.5" />
                <span>// HIDDEN SIDE QUESTS · 隐藏支线</span>
              </div>
              <div className="space-y-2">
                {dungeon.sideQuests.map((sq) => {
                  const done = snapshot.quest!.completedSideQuestIds.includes(sq.id);
                  const rankStyle = RANK_STYLE[sq.rewardSideQuest.rank];
                  return (
                    <div
                      key={sq.id}
                      className={`p-2.5 border text-xs ${
                        done
                          ? 'bg-emerald-950/45 border-emerald-400/55 text-emerald-100'
                          : 'bg-slate-900/75 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span>{sq.name}</span>
                        {done ? (
                          <span className="font-mono-tech text-emerald-300 text-[11px]">
                            ✓ 已达成
                          </span>
                        ) : (
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-mono-tech border ${rankStyle.active}`}
                          >
                            {sq.rewardSideQuest.count}×{sq.rewardSideQuest.rank}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] opacity-80 mt-0.5">{sq.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 bg-sky-950/35 border border-sky-500/35 border-l-4 border-l-sky-400">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300 mb-1">
                <Radio className="w-3.5 h-3.5 animate-pulse" /> 后方智者加密频道
              </div>
              <p className="text-xs text-sky-100/90 leading-relaxed">{dungeon.wisdomHint}</p>
            </div>
          </div>

          {/* Right: World Rules & Discovered Lore Notes */}
          <div className="space-y-4">
            <div className="p-4 bg-slate-950/85 border border-rose-500/35 clip-chamfer-sm">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-tech text-rose-300 uppercase tracking-widest mb-2.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>// WORLD RULES · 世界强制规则</span>
              </div>
              <div className="space-y-2">
                {snapshot.activeRules.map((rId) => {
                  const rule = RULE_MAP.get(rId);
                  if (!rule) return null;
                  return (
                    <div
                      key={rId}
                      className={`p-2.5 border border-l-4 bg-slate-900/80 ${
                        rule.severity === 'lethal'
                          ? 'border-rose-500/45 border-l-rose-400'
                          : rule.severity === 'danger'
                            ? 'border-amber-500/40 border-l-amber-400'
                            : 'border-slate-700 border-l-sky-400'
                      }`}
                    >
                      <div className="text-xs font-bold text-white">{rule.name}</div>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {rule.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 bg-slate-950/85 border border-slate-800 clip-chamfer-sm">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-tech text-amber-300 uppercase tracking-widest mb-2">
                <FileText className="w-3.5 h-3.5" />
                <span>// INTEL LOGS · 已收集线索 ({snapshot.quest.discoveredNotes.length})</span>
              </div>
              {snapshot.quest.discoveredNotes.length === 0 ? (
                <p className="text-xs text-slate-500">尚未在副本中阅读任何备忘录或终端密钥。</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {snapshot.quest.discoveredNotes.map((note) => (
                    <div
                      key={note.id}
                      className="p-2.5 bg-slate-900/90 border border-amber-500/25"
                    >
                      <div className="text-xs font-bold text-amber-200">
                        {note.title}{' '}
                        <span className="text-slate-500 font-normal font-mono-tech">
                          [{note.roomName}]
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 whitespace-pre-line mt-1 leading-relaxed">
                        {note.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Emergency Abort */}
            <div className="flex items-center justify-between gap-3 p-3 bg-rose-950/35 border border-rose-500/40">
              <div className="flex items-center gap-2 text-xs text-rose-200/90">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>紧急脱离将按阵亡扣费结算</span>
              </div>
              <button
                onClick={() => { gameWorld.togglePause(true); syncSnapshot(); }}
                className="clip-chamfer-sm shrink-0 px-3.5 py-1.5 bg-rose-950 hover:bg-rose-700 border border-rose-400/70 text-rose-100 text-xs font-bold cursor-pointer transition"
              >
                打开暂停菜单
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
