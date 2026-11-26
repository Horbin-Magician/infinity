import { Biohazard, Check, ChevronRight, Clock, Flame, Radio, TrainFront } from 'lucide-react';
import { RULE_MAP, VALIDATED_DUNGEONS, type SaveDataV1 } from '@/data/index';
import { RANK_STYLE } from '../components/GamePrimitives';
import { audioManager } from '../store';

interface HubDeployTabProps {
  save: SaveDataV1;
  selectedDungeonId: string;
  onSelectDungeon: (id: string) => void;
  onLaunch: (id: string) => void;
}

export function HubDeployTab({
  save,
  selectedDungeonId,
  onSelectDungeon,
  onLaunch,
}: HubDeployTabProps) {
  const selectedDungeon =
    VALIDATED_DUNGEONS.find((d) => d.id === selectedDungeonId) ?? VALIDATED_DUNGEONS[0]!;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
        <div className="flex items-center justify-between border-b border-slate-800/90 pb-2">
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

        {/* Visual Dungeon Dossier Selector (Supports 3+ Dungeons) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {VALIDATED_DUNGEONS.map((d) => {
            const selected = d.id === selectedDungeon.id;
            const isOccult = d.id === 'huaiyin_manor';
            const isExpress = d.id === 'zero_express';
            const accentBar = isOccult
              ? 'from-rose-600 via-amber-500 to-rose-700'
              : isExpress
                ? 'from-amber-500 via-orange-400 to-rose-500'
                : 'from-emerald-500 via-sky-400 to-cyan-500';
            const selectedCls = isOccult
              ? 'bg-rose-950/40 border-rose-400/85 shadow-[0_0_24px_rgba(244,63,94,0.22)]'
              : isExpress
                ? 'bg-amber-950/40 border-amber-400/85 shadow-[0_0_24px_rgba(245,158,11,0.22)]'
                : 'bg-sky-950/45 border-sky-400/85 shadow-[0_0_24px_rgba(56,189,248,0.22)]';

            return (
              <button
                key={d.id}
                onClick={() => {
                  audioManager.playUiSound('click');
                  onSelectDungeon(d.id);
                }}
                onMouseEnter={() => audioManager.playUiSound('hover')}
                className={`relative text-left clip-chamfer-sm border overflow-hidden transition cursor-pointer ${
                  selected ? selectedCls : 'bg-slate-950/75 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className={`h-1 w-full bg-gradient-to-r ${accentBar}`} />

                <div className="p-3">
                  <div className="flex items-center gap-1.5 mb-1">
                    {isOccult ? (
                      <Flame className="w-4 h-4 text-rose-400 shrink-0" />
                    ) : isExpress ? (
                      <TrainFront className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <Biohazard className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    <span className="font-display font-black text-base text-white tracking-wide truncate">
                      {d.name}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-400 mb-2 truncate">{d.genreTag}</div>

                  <div className="flex items-center justify-between text-[10px] font-mono-tech pt-2 border-t border-slate-800/80">
                    <span className="text-amber-300 font-bold truncate">
                      {d.difficultyLabel.split('·')[0]}
                    </span>
                    <span className="text-slate-300 shrink-0">
                      +<strong className="text-amber-300">{d.mainQuest.rewardPoints}</strong>
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <section className="expedition-brief">
          <div className="expedition-brief-heading">
            <div>
              <h3>远征协议</h3>
              <p>每次归来，都能走得更远。</p>
            </div>
            <span>已撤离 {save.expeditionRecord.extractions} 次</span>
          </div>
          <p className="expedition-brief-note">
            首次远征为稳定窗口，此后随机出现位面异常。完成三个主线节点后返回撤离点启动坚守。
          </p>
        </section>

        {/* Selected Dungeon Tactical Briefing */}
        <div className="bg-slate-950/80 border border-slate-800 clip-chamfer-sm p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
            <span className="text-[11px] font-mono-tech tracking-[0.2em] text-sky-400 uppercase font-bold">
              // MISSION BRIEFING · 《{selectedDungeon.name}》
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech font-bold text-amber-300 bg-amber-950/45 border border-amber-500/40 px-2.5 py-0.5">
              <Clock className="w-3.5 h-3.5" />
              抹杀时限 {Math.round(selectedDungeon.timeLimitSec / 60)}:00
            </span>
          </div>

          <p className="text-sm text-slate-200 leading-relaxed">{selectedDungeon.briefingTeaser}</p>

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
                          高危
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] opacity-85 leading-snug">{rule.description}</div>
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
          onClick={() => onLaunch(selectedDungeon.id)}
          onMouseEnter={() => audioManager.playUiSound('hover')}
          className="btn-game-shine relative overflow-hidden clip-chamfer-sm px-7 py-2.5 bg-gradient-to-r from-sky-400 via-cyan-300 to-sky-400 text-slate-950 font-black text-sm tracking-[0.14em] flex items-center gap-2 cursor-pointer shadow-[0_0_28px_rgba(56,189,248,0.45)] hover:brightness-110 active:scale-[0.98] transition"
        >
          <span>踏入光柱 · 降临《{selectedDungeon.name}》</span>
          <ChevronRight className="w-4 h-4 stroke-[3]" />
        </button>
      </div>
    </div>
  );
}
