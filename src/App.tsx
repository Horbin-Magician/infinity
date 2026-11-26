import { useEffect, useRef, useState } from 'react';
import { createEmptyInput, type InputState } from '@/core/InputState';
import { ThreeViewport } from '@/render/ThreeViewport';
import { DungeonHUD } from '@/ui/hud/DungeonHUD';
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
  const watchOpen = useGameStore((s) => s.snapshot.watchOpen);
  const activeNoteModal = useGameStore((s) => s.snapshot.activeNoteModal);
  const syncSnapshot = useGameStore((s) => s.syncSnapshot);
  const toggleWatch = useGameStore((s) => s.toggleWatch);
  const closeNoteModal = useGameStore((s) => s.closeNoteModal);
  const toggleMute = useGameStore((s) => s.toggleMute);

  const isInActiveCombat = phase === 'dungeon' && !watchOpen && !activeNoteModal;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const viewport = new ThreeViewport(container);
    viewport.bindWorld(gameWorld);

    const updateMoveAxes = () => {
      const keys = keysDownRef.current;
      const input = inputRef.current;
      input.moveX = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      input.moveZ = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) -
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
      input.sneak = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('ControlLeft');
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) {
        return;
      }
      audioManager.unlock();

      if (e.code === 'Tab' && gameWorld.phase === 'dungeon') {
        e.preventDefault();
        if (!e.repeat) {
          toggleWatch();
        }
        return;
      }

      if (e.code === 'Escape') {
        if (gameWorld.activeNoteModal) {
          closeNoteModal();
          return;
        }
        if (gameWorld.watchOpen) {
          toggleWatch(false);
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

      if (gameWorld.phase !== 'dungeon' || gameWorld.watchOpen || gameWorld.activeNoteModal) {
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
      if (gameWorld.phase !== 'dungeon' || gameWorld.watchOpen || gameWorld.activeNoteModal) {
        return;
      }
      if (e.button === 0) {
        inputRef.current.fireDown = true;
        inputRef.current.firePressed = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        inputRef.current.fireDown = false;
      }
    };

    const onWheel = () => {
      if (gameWorld.phase === 'dungeon' && !gameWorld.watchOpen && !gameWorld.activeNoteModal) {
        inputRef.current.switchWeaponPressed = true;
      }
    };

    const onBlur = () => {
      keysDownRef.current.clear();
      inputRef.current.fireDown = false;
      updateMoveAxes();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let lastTime = performance.now();
    let snapshotAccum = 0;
    let lastPhase = gameWorld.phase;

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

      gameWorld.tick(rawDt, inputRef.current);
      viewport.render(gameWorld, rawDt);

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
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('blur', onBlur);
      viewport.dispose();
    };
  }, [closeNoteModal, syncSnapshot, toggleMute, toggleWatch]);

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#04070d] ${isInActiveCombat ? 'cursor-none' : ''}`}>
      {/* Three.js 3D WebGL Canvas */}
      <div ref={containerRef} className="fixed inset-0 z-0" />

      {/* UI Overlays by Phase */}
      {phase === 'title' && <TitleScreen />}
      {phase === 'hub' && <GodSpaceHub />}
      {phase === 'dungeon' && (
        <>
          <DungeonHUD />
          <GodWatchOverlay />
        </>
      )}
      {phase === 'result' && <RunResultScreen />}

      {/* Custom Tactical Crosshair during Dungeon Combat */}
      {isInActiveCombat && cursorPos && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: cursorPos.x, top: cursorPos.y }}
        >
          <div className="relative w-7 h-7 flex items-center justify-center">
            <div className="w-1 h-1 rounded-full bg-sky-300 shadow-[0_0_8px_#38bdf8]" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0.5 h-2 bg-sky-300/85" />
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0.5 h-2 bg-sky-300/85" />
            <div className="absolute left-0 top-1/2 -translate-y-1/2 h-0.5 w-2 bg-sky-300/85" />
            <div className="absolute right-0 top-1/2 -translate-y-1/2 h-0.5 w-2 bg-sky-300/85" />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
