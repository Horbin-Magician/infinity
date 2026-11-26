import { useEffect, useRef } from 'react';
import { gameWorld } from '../store';

export function MiniRadar() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;

    const draw = () => {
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

          ctx.fillStyle = '#04070d';
          ctx.fillRect(0, 0, w, h);

          // Explored tiles
          for (let gz = 0; gz < nav.height; gz++) {
            for (let gx = 0; gx < nav.width; gx++) {
              if (!nav.isExplored(gx, gz)) continue;
              const tile = nav.getTile(gx, gz);
              if (tile === 'wall') {
                ctx.fillStyle = '#334155';
              } else if (tile === 'viral') {
                ctx.fillStyle = '#14532d';
              } else if (tile === 'extraction') {
                ctx.fillStyle = '#0369a1';
              } else {
                ctx.fillStyle = '#131d2b';
              }
              ctx.fillRect(gx * cellW, gz * cellH, Math.ceil(cellW), Math.ceil(cellH));
            }
          }

          // Objectives (Generators, Copper Coins, Extraction always subtly pinged on watch radar)
          for (const item of gameWorld.interactables) {
            const gx = item.x / nav.tileSize;
            const gz = item.z / nav.tileSize;
            if (item.completed && item.kind !== 'extraction') continue;

            if (item.kind === 'generator' || item.kind === 'copper_coin') {
              ctx.fillStyle = '#facc15';
              ctx.beginPath();
              ctx.arc(gx * cellW, gz * cellH, 3.2, 0, Math.PI * 2);
              ctx.fill();
            } else if (item.kind === 'extraction') {
              ctx.strokeStyle = gameWorld.quest?.mainReadyToExtract ? '#4ade80' : '#38bdf8';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(gx * cellW, gz * cellH, 4.5, 0, Math.PI * 2);
              ctx.stroke();
            } else if (
              nav.isExplored(Math.floor(gx), Math.floor(gz)) &&
              (item.kind === 'terminal' || item.kind === 'sample_case' || item.kind === 'clue_letter')
            ) {
              ctx.fillStyle = '#c084fc';
              ctx.fillRect(gx * cellW - 2, gz * cellH - 2, 4, 4);
            }
          }

          // Visible enemies (or all enemies if Eye of Heaven active)
          for (const enemy of gameWorld.enemies) {
            if (!enemy.visibleToPlayer && player.eyeOfHeavenTimer <= 0) continue;
            const ex = (enemy.x / nav.tileSize) * cellW;
            const ez = (enemy.z / nav.tileSize) * cellH;
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(ex, ez, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }

          // Player marker & flashlight cone direction
          const px = (player.x / nav.tileSize) * cellW;
          const pz = (player.z / nav.tileSize) * cellH;
          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.beginPath();
          ctx.moveTo(px, pz);
          ctx.arc(px, pz, 18, player.facingAngle - 0.55, player.facingAngle + 0.55);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(px, pz, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="bg-slate-950/85 border border-slate-700/80 rounded-xl p-2 backdrop-blur-md shadow-lg">
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-1 mb-1">
        <span>腕表拓扑扫描</span>
        <span className="text-amber-300">● 目标</span>
      </div>
      <canvas
        ref={canvasRef}
        width={160}
        height={120}
        className="rounded border border-slate-800 block"
      />
    </div>
  );
}
