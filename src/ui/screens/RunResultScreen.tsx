import { AlertTriangle, Award, CheckCircle2, Skull, Sparkles } from 'lucide-react';
import { TRAUMA_MAP } from '@/data/index';
import { useGameStore } from '../store';

export function RunResultScreen() {
  const snapshot = useGameStore((s) => s.snapshot);
  const returnToHub = useGameStore((s) => s.returnToHub);

  if (snapshot.phase !== 'result' || !snapshot.lastRunResult) return null;
  const r = snapshot.lastRunResult;
  const isVictory = r.outcome === 'extracted';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/82 backdrop-blur-md pointer-events-auto">
      <div className="w-full max-w-2xl bg-slate-950/95 border border-sky-500/40 rounded-2xl p-6 md:p-8 shadow-[0_0_70px_rgba(14,165,233,0.22)] space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            {isVictory ? (
              <CheckCircle2 className="w-9 h-9 text-emerald-400" />
            ) : (
              <Skull className="w-9 h-9 text-rose-500" />
            )}
            <div>
              <div className="text-xs font-mono tracking-widest text-slate-400 uppercase">
                主神空间结算单 · 《{r.dungeonName}》
              </div>
              <h2
                className={`text-2xl font-black tracking-wide ${
                  isVictory ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                {r.outcome === 'extracted'
                  ? '回归光柱确认 · 成功撤离！'
                  : r.outcome === 'timeout'
                    ? '抹杀倒计时归零 · 强制拉回'
                    : '生命体征归零 · 主神紧急复活'}
              </h2>
            </div>
          </div>
          <div className="text-right font-mono text-xs text-slate-400">
            <div>用时 {r.durationSec}s</div>
            <div>击杀 {r.kills}</div>
          </div>
        </div>

        {/* Points Breakdown */}
        <div className="space-y-2.5 text-sm">
          <div className="flex justify-between text-slate-300">
            <span>主线任务结算</span>
            <span className="font-mono text-amber-300">+{r.mainRewardPoints} 点</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>战斗击杀与战利品搜刮</span>
            <span className="font-mono text-amber-300">+{r.combatAndLootPoints} 点</span>
          </div>

          {r.sideQuestsCompleted.map((sq) => (
            <div key={sq.id} className="flex justify-between text-purple-200">
              <span className="flex items-center gap-1.5">
                <Award className="w-4 h-4 text-purple-400" />
                {sq.name}
              </span>
              <span className="font-mono font-bold text-purple-300">
                +{sq.points} 点 & {sq.count}×{sq.rank}级支线
              </span>
            </div>
          ))}

          {r.debtMultiplier > 1 && (
            <div className="flex justify-between text-amber-300 font-semibold">
              <span>偿债模式翻倍加成</span>
              <span className="font-mono">×{r.debtMultiplier}</span>
            </div>
          )}

          {r.deathPenaltyPoints > 0 && (
            <div className="flex justify-between text-rose-400">
              <span>主神复活与强制拉回扣费</span>
              <span className="font-mono">-{r.deathPenaltyPoints} 点</span>
            </div>
          )}

          <div className="border-t border-slate-800 pt-3 flex items-center justify-between text-base font-black">
            <span className="flex items-center gap-2 text-white">
              <Sparkles className="w-5 h-5 text-amber-400" /> 本局净收益
            </span>
            <span
              className={`font-mono text-xl ${
                r.netPointsDelta >= 0 ? 'text-emerald-300' : 'text-rose-400'
              }`}
            >
              {r.netPointsDelta >= 0 ? `+${r.netPointsDelta}` : r.netPointsDelta} 奖励点
            </span>
          </div>
        </div>

        {/* New Traumas / Debt Mode Warnings */}
        {r.newTraumas.length > 0 && (
          <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-400" /> 带回战后持久创伤（请回主神光球修复）：
            </div>
            <div>
              {r.newTraumas.map((t) => TRAUMA_MAP.get(t)?.name ?? t).join('、')}
            </div>
          </div>
        )}

        {r.reincarnationReset ? (
          <div className="p-3.5 rounded-xl bg-rose-950/75 border border-rose-500 text-xs text-rose-100">
            连续两次偿债失败，本轮回已被主神抹杀并重置（已保留历史支线图鉴记录）。
          </div>
        ) : (
          r.triggeredDebtMode && (
            <div className="p-3.5 rounded-xl bg-amber-950/60 border border-amber-500/50 text-xs text-amber-200">
              奖励点已跌为负数，触发【偿债模式】：下局成功撤离奖励点翻倍！若连续两次偿债失败将被抹杀。
            </div>
          )
        )}

        <div className="flex justify-end pt-2">
          <button
            onClick={returnToHub}
            className="px-7 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black tracking-wider transition cursor-pointer shadow-[0_0_24px_rgba(56,189,248,0.4)]"
          >
            返回主神空间
          </button>
        </div>
      </div>
    </div>
  );
}
