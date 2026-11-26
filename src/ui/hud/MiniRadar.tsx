import { useEffect, useRef } from 'react';
import { CornerBrackets } from '../components/GamePrimitives';
import { gameWorld } from '../store';

export function MiniRadar() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      const nav = gameWorld.nav;
      const player = gameWorld.player;
      if (canvas && nav && player && gameWorld.phase === 'dungeon') {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const cellW = w / nav.width;
          const cellH = h / nav.height;
          const t = now * 0.001;

          // Deep radar background
          ctx.fillStyle = '#03060c';
          ctx.fillRect(0, 0, w, h);

          // Explored tiles
          for (let gz = 0; gz < nav.height; gz++) {
            for (let gx = 0; gx < nav.width; gx++) {
              if (!nav.isExplored(gx, gz)) continue;
              const tile = nav.getTile(gx, gz);
              if (tile === 'wall') {
                ctx.fillStyle = '#384860';
              } else if (tile === 'viral') {
                ctx.fillStyle = '#14532d';
              } else if (tile === 'extraction') {
                ctx.fillStyle = '#0284c7';
              } else {
                ctx.fillStyle = '#0f1b2d';
              }
              ctx.fillRect(gx * cellW, gz * cellH, Math.ceil(cellW), Math.ceil(cellH));
            }
          }

          // Subtle tactical coordinate grid overlay
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
          ctx.lineWidth = 1;
          for (let x = 32; x < w; x += 32) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
          }
          for (let y = 32; y < h; y += 32) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
          }

          const px = (player.x / nav.tileSize) * cellW;
          const pz = (player.z / nav.tileSize) * cellH;

          // Subtle rotating watch sonar sweep centered on player
          const sweepAngle = (t * 2.1) % (Math.PI * 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
          ctx.beginPath();
          ctx.moveTo(px, pz);
          ctx.arc(px, pz, 46, sweepAngle - 0.45, sweepAngle);
          ctx.closePath();
          ctx.fill();

          // Objectives (Generators, Copper Coins, Extraction, Clues)
          const pulse = (Math.sin(t * 5) + 1) * 0.5;
          for (const item of gameWorld.interactables) {
            const gx = item.x / nav.tileSize;
            const gz = item.z / nav.tileSize;
            const ix = gx * cellW;
            const iz = gz * cellH;
            if (item.completed && item.kind !== 'extraction') continue;

            if (item.kind === 'generator' || item.kind === 'copper_coin') {
              ctx.strokeStyle = `rgba(250, 204, 21, ${0.35 + pulse * 0.45})`;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.arc(ix, iz, 4.5 + pulse * 2.5, 0, Math.PI * 2);
              ctx.stroke();

              ctx.fillStyle = '#facc15';
              ctx.beginPath();
              ctx.arc(ix, iz, 2.8, 0, Math.PI * 2);
              ctx.fill();
            } else if (item.kind === 'extraction') {
              const ready = Boolean(gameWorld.quest?.mainReadyToExtract);
              ctx.strokeStyle = ready ? '#4ade80' : '#38bdf8';
              ctx.lineWidth = ready ? 2 : 1.5;
              ctx.beginPath();
              ctx.arc(ix, iz, 5 + (ready ? pulse * 3 : 0), 0, Math.PI * 2);
              ctx.stroke();
            } else if (
              nav.isExplored(Math.floor(gx), Math.floor(gz)) &&
              (item.kind === 'terminal' || item.kind === 'sample_case' || item.kind === 'clue_letter')
            ) {
              ctx.fillStyle = '#c084fc';
              ctx.fillRect(ix - 2, iz - 2, 4, 4);
            }
          }

          // Visible enemies (or all enemies if Eye of Heaven active)
          for (const enemy of gameWorld.enemies) {
            if (!enemy.visibleToPlayer && player.eyeOfHeavenTimer <= 0) continue;
            const ex = (enemy.x / nav.tileSize) * cellW;
            const ez = (enemy.z / nav.tileSize) * cellH;

            ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
            ctx.beginPath();
            ctx.arc(ex, ez, 5.2, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(ex, ez, 2.4, 0, Math.PI * 2);
            ctx.fill();
          }

          // Player flashlight FOV cone
          ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
          ctx.beginPath();
          ctx.moveTo(px, pz);
          ctx.arc(px, pz, 22, player.facingAngle - 0.52, player.facingAngle + 0.52);
          ctx.closePath();
          ctx.fill();

          // Player directional chevron
          ctx.save();
          ctx.translate(px, pz);
          ctx.rotate(player.facingAngle);
          ctx.fillStyle = '#7dd3fc';
          ctx.beginPath();
          ctx.moveTo(5, 0);
          ctx.lineTo(-3.2, -3);
          ctx.lineTo(-1.8, 0);
          ctx.lineTo(-3.2, 3);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative hud-panel clip-chamfer-sm p-2 backdrop-blur-md">
      <CornerBrackets color="cyan" size="xs" />
      <div className="flex items-center justify-between text-[9px] font-mono-tech text-sky-300/80 px-1 mb-1 uppercase tracking-widest">
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 bg-emerald-400 shadow-[0_0_6px_#34d399] animate-pulse" />
          WATCH RADAR
        </span>
        <span className="text-amber-300">● OBJ</span>
      </div>
      <div className="relative overflow-hidden border border-sky-500/25">
        <canvas ref={canvasRef} width={172} height={128} className="block" />
        <div className="pointer-events-none absolute inset-0 bg-crt-lines opacity-35" />
      </div>
    </div>
  );
}
