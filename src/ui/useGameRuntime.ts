import { useEffect, useRef, useState } from 'react';
import { createEmptyInput } from '@/core/InputState';
import type { ThreeViewport, TravellerView } from '@/render/ThreeViewport';
import { ENEMY_MAP } from '@/data';
import { bindControls } from './gameControls';
import { audioManager, gameWorld as world, useGameStore } from './store';

function syncMusic() {
  const hasBoss = world.enemies.some(e => ENEMY_MAP.get(e.defId)?.tier === 'boss');
  const lock = world.quest?.lockdown;
  const alarm = world.city?.incident?.type === 'alarm' ||
    (world.city?.active?.live && world.city.active.job.work === 'guard');
  audioManager.updateMusicState({
    phase: world.phase,
    paused: world.paused || !!world.activeNoteModal,
    outcome: world.lastRunResult?.outcome,
    dungeonId: world.dungeon?.id ?? null,
    street: !!world.city,
    tension: hasBoss ? .9 : world.quest?.extractionActive || lock?.active || lock?.pulse ? .75 :
      alarm ? .65 : world.player && world.player.hp / world.player.maxHp < .35 ? .45 : 0,
    redCandleActive: world.rules?.redCandle.phase === 'active',
    geneLockActive: (world.player?.geneActiveTimer ?? 0) > 0,
  });
}

export function useGameRuntime() {
  const container = useRef<HTMLDivElement>(null);
  const viewport = useRef<ThreeViewport | null>(null);
  const travellerView = useRef<TravellerView | null>(null);
  const input = useRef(createEmptyInput());
  const phase = useGameStore(s => s.snapshot.phase);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const live = phase === 'dungeon' || phase === 'hub';
  useEffect(() => bindControls(input.current, () => viewport.current), []);
  useEffect(() => {
    syncMusic();
    // Leaving a dungeon disposes its meshes once. Keep the renderer and
    // loaded actor templates warm for the next journey.
    if (phase === 'result') viewport.current?.render(world, 0);
  }, [phase]);
  useEffect(() => () => {
    viewport.current?.dispose();
    viewport.current = null;
  }, []);

  // The illustrated menu and receipt have no simulation or WebGL work.
  useEffect(() => {
    if (!live) return;
    let disposed = false;
    let raf = 0;
    setFailed(false);
    const start = async () => {
      const { ThreeViewport } = await import('@/render/ThreeViewport');
      if (disposed || !container.current) return;
      if (!viewport.current) {
        viewport.current = new ThreeViewport(container.current);
        viewport.current.bindWorld(world);
      }
      const scene = viewport.current;
      let last = performance.now();
      let elapsed = 0;
      const frame = (now: number) => {
        const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
        last = now;
        const controls = input.current;
        const moving = world.phase === 'dungeon' && !world.paused && !world.activeNoteModal;
        if (moving) {
          const aim = scene.computeAimWorldPoint();
          if (aim) {
            controls.aimX = aim.x;
            controls.aimZ = aim.z;
          }
        }
        const { snapshot, syncSnapshot, motion } = useGameStore.getState();
        const ticking = moving || (world.phase === 'hub' && snapshot.toasts.length > 0);
        if (ticking) world.tick(dt, controls);
        scene.render(world, dt, travellerView.current, motion);
        elapsed += dt;
        // Brief guard windows and swaps should reach the reticle on the
        // input frame. The rest of the HUD keeps its normal update budget.
        const stanceChanged = moving && world.player && snapshot.player && (
          world.player.activeWeaponSlot !== snapshot.player.activeWeaponSlot ||
          world.player.isBlocking !== snapshot.player.isBlocking ||
          world.player.isAiming !== snapshot.player.isAiming ||
          (world.player.parryWindowTimer > 0) !== (snapshot.player.parryWindowLeft > 0)
        );
        if (stanceChanged || elapsed >= 0.05 || world.phase !== snapshot.phase || !!world.activeNoteModal !== !!snapshot.activeNoteModal) {
          elapsed = 0;
          syncMusic();
          if (ticking || world.phase !== snapshot.phase) syncSnapshot();
        }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };
    start().catch(error => {
      if (disposed) return;
      console.error('无法初始化 3D 场景', error);
      setFailed(true);
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
    };
  }, [live, attempt]);
  return { container, phase, travellerView, failed: live && failed, retry: () => retry(n => n + 1) };
}
