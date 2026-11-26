import { Clock, FileText, Radio, ShieldAlert, X } from 'lucide-react';
import { BLOODLINE_MAP, getDungeon, RULE_MAP } from '@/data/index';
import { useGameStore } from '../store';

export function GodWatchOverlay() {
  const snapshot = useGameStore((s) => s.snapshot);
  const toggleWatch = useGameStore((s) => s.toggleWatch);
  const abortRun = useGameStore((s) => s.abortRun);

  if (!snapshot.watchOpen || !snapshot.dungeonId || !snapshot.quest || !snapshot.player) {
    return null;
  }

  const dungeon = getDungeon(snapshot.dungeonId);
  const bloodline = BLOODLINE_MAP.get(snapshot.player.bloodlineId);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm pointer-events-auto">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-slate-950/95 border border-sky-400/50 rounded-2xl shadow-[0_0_60px_rgba(14,165,233,0.28)] overflow-hidden">
        {/* Watch Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-sky-950/50 border-b border-sky-500/30">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-sky-400 animate-spin" style={{ animationDuration: '8s' }} />
            <div>
              <div className="text-base font-bold text-white tracking-wider">
                主神腕表 · 战术慢放模式（时间流速 15%）
              </div>
              <div className="text-xs text-sky-300/80 font-mono">
                当前位面：《{dungeon.name}》 · {snapshot.currentRoomName}
              </div>
            </div>
          </div>
          <button
            onClick={() => toggleWatch(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-sky-400 text-xs text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" /> 关闭腕表 [Tab]
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left: Missions & Wisdom Channel */}
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="text-xs font-mono text-sky-400 uppercase mb-1">主线任务（抹杀倒计时）</div>
              <div className="text-sm font-bold text-white">{dungeon.mainQuest.title}</div>
              <p className="text-xs text-slate-400 mt-1">{dungeon.mainQuest.description}</p>
              <div className="mt-2.5 text-xs font-mono text-emerald-300">
                当前进度：{snapshot.quest.mainObjectiveProgress} / {snapshot.quest.mainObjectiveTarget}
                {snapshot.quest.mainReadyToExtract ? ' — 已满足条件，请前往撤离点！' : ''}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-purple-500/30">
              <div className="text-xs font-mono text-purple-300 uppercase mb-2">隐藏支线（高风险高回报）</div>
              <div className="space-y-2">
                {dungeon.sideQuests.map((sq) => {
                  const done = snapshot.quest!.completedSideQuestIds.includes(sq.id);
                  return (
                    <div
                      key={sq.id}
                      className={`p-2.5 rounded-lg border text-xs ${
                        done
                          ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span>{sq.name}</span>
                        <span className="font-mono">
                          {done ? '✓ 已达成' : `${sq.rewardSideQuest.count}×${sq.rewardSideQuest.rank}`}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-80 mt-0.5">{sq.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-sky-950/35 border border-sky-500/30">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300 mb-1">
                <Radio className="w-3.5 h-3.5" /> 后方智者加密频道
              </div>
              <p className="text-xs text-sky-100/90 leading-relaxed">{dungeon.wisdomHint}</p>
            </div>
          </div>

          {/* Right: World Rules & Discovered Lore Notes */}
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-900/80 border border-rose-500/30">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300 mb-2">
                <ShieldAlert className="w-4 h-4" /> 当前世界规则条文
              </div>
              <div className="space-y-2">
                {snapshot.activeRules.map((rId) => {
                  const rule = RULE_MAP.get(rId);
                  if (!rule) return null;
                  return (
                    <div key={rId} className="p-2.5 rounded-lg bg-slate-950/75 border border-slate-800">
                      <div className="text-xs font-bold text-white">{rule.name}</div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{rule.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300 mb-2">
                <FileText className="w-4 h-4" /> 已收集线索与密码（{snapshot.quest.discoveredNotes.length}）
              </div>
              {snapshot.quest.discoveredNotes.length === 0 ? (
                <p className="text-xs text-slate-500">尚未在副本中阅读任何备忘录或终端密钥。</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {snapshot.quest.discoveredNotes.map((note) => (
                    <div key={note.id} className="p-2.5 rounded-lg bg-slate-950/80 border border-amber-500/20">
                      <div className="text-xs font-bold text-amber-200">
                        {note.title} <span className="text-slate-500 font-normal">({note.roomName})</span>
                      </div>
                      <p className="text-[11px] text-slate-300 whitespace-pre-line mt-1">
                        {note.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs">
              <span className="text-slate-400">
                当前血统：<strong className="text-slate-200">{bloodline?.name}</strong>
              </span>
              <button
                onClick={abortRun}
                className="px-3 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-800 border border-rose-500/50 text-rose-200 font-semibold cursor-pointer"
              >
                紧急拉回（按阵亡结算）
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
