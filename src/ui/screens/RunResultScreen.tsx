import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crosshair,
  Skull,
  Sparkles,
} from 'lucide-react';
import { TRAUMA_MAP } from '@/data/index';
import { CornerBrackets, RANK_STYLE } from '../components/GamePrimitives';
import { audioManager, useGameStore } from '../store';

export function RunResultScreen() {
  const snapshot = useGameStore((s) => s.snapshot);
  const returnToHub = useGameStore((s) => s.returnToHub);

  if (snapshot.phase !== 'result' || !snapshot.lastRunResult) return null;
  const r = snapshot.lastRunResult;
  const isVictory = r.outcome === 'extracted';

  // Compute an atmospheric mission rank grade
  const grade = !isVictory
    ? 'F'
    : r.sideQuestsCompleted.length >= 2
      ? 'S'
      : r.sideQuestsCompleted.length === 1 || r.netPointsDelta >= 1800
        ? 'A'
        : 'B';

  const gradeColor =
    grade === 'S'
      ? 'text-amber-300 border-amber-400/80 shadow-[0_0_32px_rgba(251,191,36,0.45)] bg-amber-950/60'
      : grade === 'A'
        ? 'text-emerald-300 border-emerald-400/75 shadow-[0_0_28px_rgba(52,211,153,0.4)] bg-emerald-950/55'
        : grade === 'B'
          ? 'text-sky-300 border-sky-400/70 shadow-[0_0_24px_rgba(56,189,248,0.35)] bg-sky-950/55'
          : 'text-rose-400 border-rose-500/80 shadow-[0_0_30px_rgba(244,63,94,0.45)] bg-rose-950/65';

  const stampLabel =
    r.outcome === 'extracted'
      ? 'EXTRACTED // 回归确认'
      : r.outcome === 'timeout'
        ? 'OBLITERATED // 抹杀拉回'
        : 'TERMINATED // 紧急复活';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-6 bg-[#03050a]/88 backdrop-blur-md pointer-events-auto">
      <div className="pointer-events-none fixed inset-0 bg-crt-lines opacity-30" />

      <div
        className={`relative w-full max-w-3xl max-h-[95vh] overflow-y-auto clip-chamfer-lg p-6 md:p-8 backdrop-blur-xl ${
          isVictory ? 'hud-panel bg-tac-grid' : 'hud-panel-danger bg-tac-grid'
        }`}
      >
        <CornerBrackets color={isVictory ? 'emerald' : 'crimson'} size="md" />

        {/* Top Bar + Animated Mission Stamp */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-700/60 pb-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] font-mono-tech tracking-[0.26em] text-slate-400 uppercase">
              <span>// DEBRIEF REPORT · 主神空间结算单</span>
            </div>
            <div className="flex items-center gap-3">
              {isVictory ? (
                <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0 drop-shadow-[0_0_12px_rgba(52,211,153,0.65)]" />
              ) : (
                <Skull className="w-8 h-8 text-rose-500 shrink-0 drop-shadow-[0_0_12px_rgba(244,63,94,0.65)]" />
              )}
              <div>
                <h2
                  className={`font-display text-2xl md:text-3xl font-black tracking-wider ${
                    isVictory ? 'text-emerald-200' : 'text-rose-300'
                  }`}
                >
                  {r.outcome === 'extracted'
                    ? '回归光柱确认 · 生存撤离'
                    : r.outcome === 'timeout'
                      ? '抹杀倒计时归零 · 强制拉回'
                      : '生命体征归零 · 主神复活'}
                </h2>
                <div className="text-xs font-mono-tech text-slate-400 mt-0.5">
                  目标位面：
                  <span className="text-slate-100 font-bold">《{r.dungeonName}》</span>
                </div>
              </div>
            </div>
          </div>

          {/* Rank Stamp */}
          <div className="animate-stamp flex flex-col items-center">
            <div
              className={`w-16 h-16 clip-chamfer-sm border-2 flex items-center justify-center font-mono-tech text-4xl font-black ${gradeColor}`}
            >
              {grade}
            </div>
            <span className="mt-1.5 text-[10px] font-mono-tech tracking-widest text-slate-300">
              {stampLabel}
            </span>
          </div>
        </div>

        <div className="expedition-result-strip">
          <span>{r.anomalyName}</span>
          <span>位面编号 {r.seed.toString(16).toUpperCase()}</span>
        </div>
        {/* Two-column Mission Summary + Reward Ledger */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 my-6">
          {/* Left: Combat Telemetry */}
          <div className="md:col-span-5 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 bg-slate-950/80 border border-slate-800 clip-chamfer-sm">
                <div className="text-[10px] font-mono-tech text-slate-400 flex items-center gap-1 uppercase">
                  <Clock className="w-3 h-3 text-sky-400" /> 存活耗时
                </div>
                <div className="text-2xl font-mono-tech font-extrabold text-white mt-1">
                  {Math.floor(r.durationSec / 60)}:
                  {String(Math.floor(r.durationSec % 60)).padStart(2, '0')}
                </div>
              </div>
              <div className="p-3 bg-slate-950/80 border border-slate-800 clip-chamfer-sm">
                <div className="text-[10px] font-mono-tech text-slate-400 flex items-center gap-1 uppercase">
                  <Crosshair className="w-3 h-3 text-rose-400" /> 击杀目标
                </div>
                <div className="text-2xl font-mono-tech font-extrabold text-white mt-1">
                  {r.kills}
                </div>
              </div>
            </div>

            {/* Side quests earned badges */}
            <div className="p-3.5 bg-slate-950/75 border border-purple-500/30 clip-chamfer-sm">
              <div className="text-[10px] font-mono-tech tracking-widest text-purple-300 uppercase mb-2 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5" /> 支线剧情收获
              </div>
              {r.sideQuestsCompleted.length === 0 ? (
                <div className="text-xs text-slate-500">本局未完成隐藏支线</div>
              ) : (
                <div className="space-y-1.5">
                  {r.sideQuestsCompleted.map((sq) => (
                    <div
                      key={sq.id}
                      className="flex items-center justify-between gap-2 text-xs bg-purple-950/40 border border-purple-400/30 px-2.5 py-1.5"
                    >
                      <span className="text-purple-100 font-semibold truncate">{sq.name}</span>
                      <span
                        className={`shrink-0 px-1.5 py-0.5 text-[10px] font-mono-tech font-bold border ${
                          RANK_STYLE[sq.rank].active
                        }`}
                      >
                        {sq.count}×{sq.rank}级
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Post-run traumas / debt warnings */}
            {r.newTraumas.length > 0 && (
              <div className="p-3 bg-rose-950/55 border border-rose-500/50 bg-hazard-crimson text-xs text-rose-100 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-rose-200">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>遗留战后创伤</span>
                </div>
                <div className="text-[11px] text-rose-200/90">
                  {r.newTraumas.map((t) => TRAUMA_MAP.get(t)?.name ?? t).join(' · ')}
                </div>
              </div>
            )}

            {r.reincarnationReset ? (
              <div className="p-3 bg-rose-950/85 border border-rose-400 text-xs text-rose-100">
                连续两次偿债失败，本轮回已被主神抹杀并重置（保留支线图鉴）。
              </div>
            ) : (
              r.triggeredDebtMode && (
                <div className="p-3 bg-amber-950/65 border border-amber-400/60 bg-hazard-stripe text-xs text-amber-100">
                  奖励点跌破零点，进入【偿债模式】：下局成功撤离收益 ×2！
                </div>
              )
            )}
          </div>

          {/* Right: Financial / Points Settlement Ledger */}
          <div className="md:col-span-7 flex flex-col justify-between bg-slate-950/85 border border-slate-800/90 clip-chamfer-sm p-4">
            <div className="space-y-2.5 text-sm">
              <div className="text-[10px] font-mono-tech tracking-[0.25em] text-sky-400/80 uppercase pb-2 border-b border-slate-800">
                REWARD LEDGER // 奖励点明细
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <span>主线任务达标奖励</span>
                <span className="font-mono-tech font-bold text-amber-300">
                  +{r.mainRewardPoints}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <span>战斗击杀与战利品折算</span>
                <span className="font-mono-tech font-bold text-amber-300">
                  +{r.combatAndLootPoints}
                </span>
              </div>

              {r.sideQuestsCompleted.map((sq) => (
                <div key={sq.id} className="flex items-center justify-between text-purple-200">
                  <span className="truncate pr-2">支线赏金 · {sq.name}</span>
                  <span className="font-mono-tech font-bold text-purple-300 shrink-0">
                    +{sq.points}
                  </span>
                </div>
              ))}

              {r.debtMultiplier > 1 && (
                <div className="flex items-center justify-between text-amber-300 font-bold bg-amber-950/40 border border-amber-500/35 px-2.5 py-1">
                  <span>偿债模式翻倍加成</span>
                  <span className="font-mono-tech">×{r.debtMultiplier}</span>
                </div>
              )}

              {r.deathPenaltyPoints > 0 && (
                <div className="flex items-center justify-between text-rose-400">
                  <span>主神紧急复活 / 抹杀扣费</span>
                  <span className="font-mono-tech font-bold">-{r.deathPenaltyPoints}</span>
                </div>
              )}
            </div>

            {/* Hero Net Points Total */}
            <div className="mt-5 pt-4 border-t border-slate-700/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <div>
                  <div className="text-xs font-bold text-white tracking-wider">本局净收益</div>
                  <div className="text-[10px] font-mono-tech text-slate-400 uppercase">
                    NET REWARD POINTS
                  </div>
                </div>
              </div>
              <div
                className={`font-mono-tech text-3xl font-black tracking-tight ${
                  r.netPointsDelta >= 0
                    ? 'text-emerald-300 drop-shadow-[0_0_14px_rgba(52,211,153,0.45)]'
                    : 'text-rose-400 drop-shadow-[0_0_14px_rgba(244,63,94,0.45)]'
                }`}
              >
                {r.netPointsDelta >= 0 ? `+${r.netPointsDelta}` : r.netPointsDelta}
                <span className="text-xs font-sans font-bold text-slate-400 ml-1.5">点</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex items-center justify-between pt-2">
          <span className="text-[11px] font-mono-tech text-slate-500 hidden sm:inline">
            SAVE SYNCHRONIZED · LOCAL ARCHIVE UPDATED
          </span>
          <button
            onClick={returnToHub}
            onMouseEnter={() => audioManager.playUiSound('hover')}
            className="btn-game-shine relative overflow-hidden ml-auto clip-chamfer-sm px-8 py-3 bg-gradient-to-r from-sky-400 via-cyan-300 to-sky-400 text-slate-950 font-black text-sm tracking-[0.18em] uppercase flex items-center gap-2 cursor-pointer shadow-[0_0_26px_rgba(56,189,248,0.45)] hover:brightness-110 transition"
          >
            <span>返回主神空间</span>
            <ChevronRight className="w-4 h-4 stroke-[3]" />
          </button>
        </div>
      </div>
    </div>
  );
}
