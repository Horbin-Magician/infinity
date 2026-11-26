import { gameWorld, useGameStore } from '../store';
import { Crosshair, Flame, ShieldAlert, Sparkles } from 'lucide-react';

export function TitleScreen() {
  const enterHub = useGameStore((s) => s.enterHub);
  const hasSave = gameWorld.hasExistingSave();

  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between p-8 bg-gradient-to-b from-[#04070d]/80 via-[#04070d]/35 to-[#04070d]/90 pointer-events-auto">
      {/* Top classification bar */}
      <div className="w-full max-w-5xl flex items-center justify-between text-xs tracking-[0.22em] text-sky-300/70 uppercase font-mono">
        <span>PROJECT: INFINITY // BUILD 0.1.0-DEMO</span>
        <span>MAIN GOD SPACE TERMINAL · CONNECTED</span>
      </div>

      {/* Center prompt */}
      <div className="flex flex-col items-center text-center max-w-2xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-sky-400/30 bg-sky-950/40 text-sky-300 text-xs tracking-widest mb-5 backdrop-blur-md">
          <Sparkles className="w-3.5 h-3.5" />
          <span>3D 俯视角无限流动作生存 · 跨体系构筑</span>
        </div>

        <h1 className="text-5xl md:text-6xl font-black tracking-[0.18em] text-white drop-shadow-[0_0_32px_rgba(56,189,248,0.45)] mb-4">
          无 限
        </h1>
        <p className="text-sm font-mono tracking-[0.35em] text-sky-300/80 mb-8">
          PROJECT : INFINITY
        </p>

        <div className="w-full bg-slate-950/75 border border-sky-500/35 rounded-xl p-6 backdrop-blur-md shadow-[0_0_50px_rgba(14,165,233,0.16)] mb-8">
          <p className="text-lg md:text-xl text-slate-100 font-medium leading-relaxed tracking-wide">
            “想明白生命的意义吗？想要真正的……活着吗？”
          </p>
          <p className="text-xs text-slate-400 mt-3 leading-relaxed">
            孤身穿梭于生化实验室与中式诡宅；混搭热武器、基因血统与民俗法器，在世界规则与抹杀倒计时中完成主线、赌命夺取支线剧情并解开基因锁。
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={() => enterHub(false)}
              className="px-8 py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold tracking-wider transition cursor-pointer shadow-[0_0_24px_rgba(56,189,248,0.45)]"
            >
              {hasSave ? 'YES · 继续轮回' : 'YES · 进入主神空间'}
            </button>
            {hasSave && (
              <button
                onClick={() => enterHub(true)}
                className="px-5 py-3 rounded-lg border border-slate-600 hover:border-rose-400/70 hover:text-rose-200 text-slate-300 text-sm font-medium transition cursor-pointer bg-slate-900/60"
              >
                开启全新轮回
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom quick pillars & controls */}
      <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="bg-slate-950/70 border border-slate-800/90 rounded-lg p-3.5 backdrop-blur-sm flex items-start gap-3">
          <Crosshair className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-slate-200 mb-0.5">键鼠高压操作</div>
            <div className="text-slate-400">
              WASD 移动 · Shift 潜行 · 左键攻击 · Space 闪避 · R 完美换弹 · F 交互
            </div>
          </div>
        </div>
        <div className="bg-slate-950/70 border border-slate-800/90 rounded-lg p-3.5 backdrop-blur-sm flex items-start gap-3">
          <Flame className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-slate-200 mb-0.5">基因锁与主神腕表</div>
            <div className="text-slate-400">
              按 Tab 开启 15% 战术慢放腕表；潜能满按 G 解开一阶基因锁进入子弹时间
            </div>
          </div>
        </div>
        <div className="bg-slate-950/70 border border-slate-800/90 rounded-lg p-3.5 backdrop-blur-sm flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-slate-200 mb-0.5">规则与跨体系克制</div>
            <div className="text-slate-400">
              鬼怪免疫 70% 物理、暴君重甲惧穿甲，按副本规则在主神处针对性配装
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
