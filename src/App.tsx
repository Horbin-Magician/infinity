import { ExpeditionOverlay } from '@/ui/hud/ExpeditionOverlay';
import { useEffect, useRef, useState } from 'react';
import { createEmptyInput, type InputState } from '@/core/InputState';
import { ThreeViewport } from '@/render/ThreeViewport';
import { DungeonHUD } from '@/ui/hud/DungeonHUD';
import { TacticalCrosshair } from '@/ui/hud/TacticalCrosshair';
import { GodSpaceHub } from '@/ui/hub/GodSpaceHub';
import { RunResultScreen } from '@/ui/screens/RunResultScreen';
import { TitleScreen } from '@/ui/screens/TitleScreen';
import { audioManager, gameWorld, useGameStore } from '@/ui/store';
import { GodWatchOverlay } from '@/ui/watch/GodWatchOverlay';

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<InputState>(createEmptyInput());
  const keysDownRef = useRef<Set<string>>(new Set());
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  const phase = useGameStore((s) => s.snapshot.phase);
  const paused = useGameStore((s) => s.snapshot.paused);
  const pendingChoice = useGameStore((s) => Boolean(s.snapshot.expedition?.augmentChoices.length));
  const watchOpen = useGameStore((s) => s.snapshot.watchOpen);
  const activeNoteModal = useGameStore((s) => s.snapshot.activeNoteModal);
  const syncSnapshot = useGameStore((s) => s.syncSnapshot);
  const toggleWatch = useGameStore((s) => s.toggleWatch);
  const closeNoteModal = useGameStore((s) => s.closeNoteModal);
  const toggleMute = useGameStore((s) => s.toggleMute);

  const isInActiveCombat =
    phase === 'dungeon' && !watchOpen && !activeNoteModal && !paused && !pendingChoice;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const viewport = new ThreeViewport(container);
    viewport.bindWorld(gameWorld);

    const updateMoveAxes = () => {
      const keys = keysDownRef.current;
      const input = inputRef.current;
      input.moveX =
        (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      input.moveZ =
        (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) -
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
      input.sneak = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('ControlLeft');
    };

    const resetInput = () => {
      keysDownRef.current.clear();
      const { aimX, aimZ } = inputRef.current;
      inputRef.current = { ...createEmptyInput(), aimX, aimZ };
    };
    const blocked = () =>
      gameWorld.paused ||
      gameWorld.hasPendingChoice() ||
      Boolean(gameWorld.activeNoteModal) ||
      gameWorld.watchOpen;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) {
        return;
      }
      audioManager.unlock();

      if (e.code === 'Tab' && gameWorld.phase === 'dungeon') {
        if (gameWorld.paused || gameWorld.hasPendingChoice()) return;
        resetInput();
        e.preventDefault();
        if (!e.repeat) {
          toggleWatch();
        }
        return;
      }

      if (e.code === 'Escape' && !e.repeat) {
        resetInput();
        if (gameWorld.activeNoteModal) {
          closeNoteModal();
          return;
        }
        if (gameWorld.watchOpen) {
          toggleWatch(false);
          return;
        }
        if (gameWorld.phase === 'dungeon') {
          gameWorld.togglePause();
          syncSnapshot();
          return;
        }
      }

      if (e.code === 'Space' && gameWorld.activeNoteModal) {
        e.preventDefault();
        closeNoteModal();
        return;
      }

      if (e.code === 'KeyM' && !e.repeat) {
        toggleMute();
        return;
      }

      keysDownRef.current.add(e.code);
      updateMoveAxes();

      if (gameWorld.phase !== 'dungeon' || blocked()) {
        return;
      }

      const input = inputRef.current;
      if (!e.repeat) {
        if (e.code === 'Space') {
          e.preventDefault();
          input.dashPressed = true;
        } else if (e.code === 'KeyR') {
          input.reloadPressed = true;
        } else if (e.code === 'KeyF') {
          input.interactPressed = true;
        } else if (e.code === 'KeyG') {
          input.geneLockPressed = true;
        } else if (e.code === 'KeyX') {
          input.switchWeaponPressed = true;
        } else if (e.code === 'KeyQ') {
          input.skillPressed = true;
        } else if (e.code === 'KeyE') {
          input.sonarPressed = true;
        } else if (e.code === 'Digit1') {
          input.consumableSlotPressed = 0;
        } else if (e.code === 'Digit2') {
          input.consumableSlotPressed = 1;
        } else if (e.code === 'Digit3') {
          input.consumableSlotPressed = 2;
        } else if (e.code === 'Digit4') {
          input.consumableSlotPressed = 3;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current.delete(e.code);
      updateMoveAxes();
    };

    const onMouseMove = (e: MouseEvent) => {
      viewport.setPointerScreenPosition(e.clientX, e.clientY);
      setCursorPos({ x: e.clientX, y: e.clientY });
    };

    const onMouseDown = (e: MouseEvent) => {
      audioManager.unlock();
      if (
        e.target instanceof Element &&
        e.target.closest('button, input, textarea, select, [role="dialog"]')
      )
        return;
      if (gameWorld.phase !== 'dungeon' || blocked()) {
        return;
      }
      if (e.button === 0) {
        inputRef.current.fireDown = true;
        inputRef.current.firePressed = true;
      } else if (e.button === 2) {
        inputRef.current.secondaryDown = true;
        inputRef.current.secondaryPressed = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        inputRef.current.fireDown = false;
      } else if (e.button === 2) {
        inputRef.current.secondaryDown = false;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (gameWorld.phase === 'dungeon') {
        e.preventDefault();
      }
    };

    const onWheel = () => {
      if (gameWorld.phase === 'dungeon' && !blocked()) {
        inputRef.current.switchWeaponPressed = true;
      }
    };

    const onBlur = () => {
      resetInput();
      if (gameWorld.phase === 'dungeon') {
        gameWorld.togglePause(true);
        syncSnapshot();
      }
    };
    const onVisibility = () => {
      if (document.hidden) onBlur();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (gameWorld.phase === 'dungeon') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let lastTime = performance.now();
    let snapshotAccum = 0;
    let lastPhase = gameWorld.phase;
    let wasBlocked = false;

    const frame = (now: number) => {
      const rawDt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (gameWorld.phase === 'dungeon') {
        const aim = viewport.computeAimWorldPoint();
        if (aim) {
          inputRef.current.aimX = aim.x;
          inputRef.current.aimZ = aim.z;
        }
      }

      const isBlocked = blocked();
      if (isBlocked || wasBlocked) resetInput();
      wasBlocked = isBlocked;
      gameWorld.tick(rawDt, inputRef.current);
      viewport.render(gameWorld, rawDt);

      // Update dynamic adaptive BGM tension state
      const hasBoss = gameWorld.enemies.some(
        (e) => e.defId === 'tyrant_zero' || e.defId === 'ghost_bride' || e.defId === 'rival_wolf_k'
      );
      const lowHpTension =
        gameWorld.player && gameWorld.player.hp / gameWorld.player.maxHp < 0.35 ? 0.45 : 0;
      const extractionTension = gameWorld.quest?.extractionActive ? 0.75 : 0;
      const bossTension = hasBoss ? 0.9 : 0;
      audioManager.updateMusicState({
        phase: gameWorld.phase,
        dungeonId: gameWorld.dungeon?.id ?? null,
        tension: Math.max(lowHpTension, extractionTension, bossTension),
        redCandleActive: gameWorld.rules?.redCandle.phase === 'active',
        geneLockActive: (gameWorld.player?.geneActiveTimer ?? 0) > 0,
      });

      snapshotAccum += rawDt;
      if (snapshotAccum >= 0.05 || gameWorld.phase !== lastPhase) {
        snapshotAccum = 0;
        lastPhase = gameWorld.phase;
        syncSnapshot();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onBeforeUnload);
      viewport.dispose();
    };
  }, [closeNoteModal, syncSnapshot, toggleMute, toggleWatch]);

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-[#04070d] ${phase === 'hub' ? 'game-shell--hub' : ''} ${isInActiveCombat ? 'cursor-none' : ''}`}
    >
      {/* Three.js 3D WebGL Canvas */}
      <div ref={containerRef} className={phase === 'hub' ? 'hub-viewport' : 'fixed inset-0 z-0'} />

      {/* UI Overlays by Phase */}
      {phase === 'title' && <TitleScreen />}
      {phase === 'hub' && <GodSpaceHub />}
      {phase === 'dungeon' && (
        <>
          <DungeonHUD />
          <GodWatchOverlay />
          <ExpeditionOverlay />
        </>
      )}
      {phase === 'result' && <RunResultScreen />}

      {/* Dynamic Reactive Tactical Crosshair during Dungeon Combat */}
      {isInActiveCombat && <TacticalCrosshair cursorPos={cursorPos} />}
    </div>
  );
}

export default App;
