import { useState } from 'react';
import { ChevronRight, Radio, RotateCcw } from 'lucide-react';
import { CornerBrackets, KeyCap } from '../components/GamePrimitives';
import { audioManager, gameWorld, useGameStore } from '../store';

export function TitleScreen() {
  const enterHub = useGameStore((s) => s.enterHub);
  const hasSave = gameWorld.hasExistingSave();
  const [refusedCount, setRefusedCount] = useState(0);

  const handleRefuse = () => {
    audioManager.playUiSound('error');
    setRefusedCount((c) => c + 1);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-auto overflow-hidden">
      {/* Cinematic letterbox vignette & subtle scanline */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(4,7,14,0.12)_0%,rgba(4,7,14,0.72)_68%,rgba(2,4,9,0.95)_100%)]" />
      <div className="pointer-events-none fixed inset-0 bg-crt-lines opacity-35" />
      <div className="pointer-events-none fixed inset-x-0 h-28 scanline-overlay opacity-70" />

      {/* Top telemetry rail */}
      <header className="relative z-10 w-full flex items-center justify-between text-[11px] font-mono-tech tracking-[0.22em] text-sky-300/75 uppercase">
        <div className="flex items-center gap-3">
          <span className="inline-block w-2 h-2 bg-sky-400 shadow-[0_0_10px_#38bdf8] animate-pulse" />
          <span>MAIN GOD TERMINAL // BUILD 0.2.0</span>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-emerald-300/80">
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          <span>DIMENSIONAL LINK · ACTIVE</span>
        </div>
      </header>

      {/* Center Hero Title & Iconic Prompt */}
      <main className="relative z-10 flex flex-col items-center justify-center my-auto text-center max-w-2xl mx-auto w-full">
        {/* Title Emblem */}
        <div className="mb-8 flex flex-col items-center">
          <div className="flex items-center gap-3 text-[11px] font-mono-tech tracking-[0.38em] text-sky-300/80 uppercase mb-3">
            <span className="w-8 h-[1px] bg-gradient-to-r from-transparent to-sky-400/80" />
            <span>INFINITE SURVIVAL · TACTICAL ACTION</span>
            <span className="w-8 h-[1px] bg-gradient-to-l from-transparent to-sky-400/80" />
          </div>

          <h1 className="font-display text-6xl md:text-8xl font-black tracking-[0.28em] pl-[0.28em] text-white drop-shadow-[0_0_38px_rgba(56,189,248,0.55)]">
            无限
          </h1>

          <div className="mt-2 flex items-center gap-4">
            <span className="w-12 h-[1px] bg-sky-400/45" />
            <p className="font-mono-tech text-xs md:text-sm tracking-[0.46em] pl-[0.46em] text-sky-300/90 font-bold">
              PROJECT : INFINITY
            </p>
            <span className="w-12 h-[1px] bg-sky-400/45" />
          </div>
        </div>

        {/* Diegetic Infinite Terror Popup Prompt */}
        <div className="relative w-full max-w-xl hud-panel bg-tac-grid clip-chamfer-md px-7 py-6 backdrop-blur-md">
          <CornerBrackets color="cyan" size="md" />

          <div className="flex items-center justify-between text-[10px] font-mono-tech tracking-[0.25em] text-sky-400/80 uppercase pb-3 mb-4 border-b border-sky-500/20">
            <span>// SYSTEM INVITATION · 轮回契约</span>
            <span className="text-amber-300/90">POPUP_0x7F</span>
          </div>

          <p className="font-display text-xl md:text-2xl text-white font-bold tracking-wider leading-relaxed drop-shadow-[0_0_16px_rgba(255,255,255,0.2)]">
            “想明白生命的意义吗？想要真正的……活着吗？”
          </p>

          <p className="text-xs md:text-sm text-slate-300/80 mt-3 leading-relaxed max-w-lg mx-auto">
            穿越生化死城与中式诡宅；混搭热武器、基因血统与民俗法器，在致命规则与抹杀倒计时中杀出一条生路。
          </p>

          {refusedCount > 0 && (
            <div className="mt-3 px-3 py-1.5 bg-rose-950/70 border border-rose-500/45 text-[11px] font-mono-tech text-rose-200 tracking-wide">
              {refusedCount === 1
                ? '>> 驳回无效：主神光柱已锁定当前坐标，逃避无法终结轮回。'
                : '>> 警告：拒绝契约将直接触发抹杀协议——请点击 [ YES ]。'}
            </div>
          )}

          {/* Classic Game Menu Buttons */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => enterHub(false)}
              onMouseEnter={() => audioManager.playUiSound('hover')}
              className="btn-game-shine relative overflow-hidden clip-chamfer-sm px-8 py-3 bg-gradient-to-r from-sky-400 via-cyan-300 to-sky-400 text-slate-950 font-black text-sm md:text-base tracking-[0.16em] uppercase flex items-center gap-2 cursor-pointer shadow-[0_0_28px_rgba(56,189,248,0.5)] hover:brightness-110 active:scale-[0.98] transition"
            >
              <span>[ YES ] {hasSave ? '继续轮回' : '进入主神空间'}</span>
              <ChevronRight className="w-4 h-4 stroke-[3]" />
            </button>

            <button
              onClick={handleRefuse}
              onMouseEnter={() => audioManager.playUiSound('hover')}
              className="clip-chamfer-sm px-5 py-3 bg-slate-900/85 border border-slate-600/70 hover:border-rose-400/70 hover:text-rose-200 text-slate-400 font-mono-tech font-bold text-xs tracking-[0.2em] uppercase cursor-pointer transition"
            >
              [ NO ]
            </button>

            {hasSave && (
              <button
                onClick={() => enterHub(true)}
                onMouseEnter={() => audioManager.playUiSound('hover')}
                className="clip-chamfer-sm px-4 py-3 bg-slate-950/80 border border-slate-700/80 hover:border-amber-400/70 hover:text-amber-200 text-slate-300 text-xs font-semibold tracking-wider flex items-center gap-1.5 cursor-pointer transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>全新轮回</span>
              </button>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Compact Controls Bar (Game Keycap Dock) */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto">
        <div className="hud-panel clip-chamfer-sm px-4 py-2.5 backdrop-blur-md flex flex-wrap items-center justify-center md:justify-between gap-x-5 gap-y-2 text-[11px] text-slate-300">
          <div className="flex items-center gap-1.5">
            <KeyCap size="xs">W</KeyCap>
            <KeyCap size="xs">A</KeyCap>
            <KeyCap size="xs">S</KeyCap>
            <KeyCap size="xs">D</KeyCap>
            <span className="text-slate-400 ml-0.5">移动</span>
          </div>
          <div className="flex items-center gap-1.5">
            <KeyCap size="xs">SHIFT</KeyCap>
            <span className="text-slate-400">静步潜行</span>
          </div>
          <div className="flex items-center gap-1.5">
            <KeyCap size="xs" accent="cyan">
              LMB
            </KeyCap>
            <span className="text-slate-400">射击/挥砍</span>
          </div>
          <div className="flex items-center gap-1.5">
            <KeyCap size="xs">SPACE</KeyCap>
            <span className="text-slate-400">无敌闪避</span>
          </div>
          <div className="flex items-center gap-1.5">
            <KeyCap size="xs" accent="gold">
              R
            </KeyCap>
            <span className="text-slate-400">完美换弹</span>
          </div>
          <div className="flex items-center gap-1.5">
            <KeyCap size="xs" accent="gold">
              G
            </KeyCap>
            <span className="text-slate-400">一阶基因锁</span>
          </div>
          <div className="flex items-center gap-1.5">
            <KeyCap size="xs" accent="cyan">
              TAB
            </KeyCap>
            <span className="text-slate-400">慢放腕表</span>
          </div>
          <div className="flex items-center gap-1.5">
            <KeyCap size="xs">1-4</KeyCap>
            <span className="text-slate-400">底牌</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
