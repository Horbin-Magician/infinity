import { createEmptyInput, type InputState } from '@/core/InputState';
import type { ThreeViewport } from '@/render/ThreeViewport';
import { audioManager, gameWorld as world, useGameStore } from './store';

export const CONTROLS = [
  ['WASD', '移动'], ['鼠标', '瞄准'], ['左键', '攻击'], ['右键', '精准 / 格挡'],
  ['Shift', '潜行'], ['Space', '闪避'], ['F', '交互'], ['R', '换弹 / 精准换弹'],
  ['X', '切换武器'], ['1–4', '使用道具'], ['G', '基因锁'], ['Tab', '腕表 · 慢动作'],
  ['C', '奇术'], ['Q', '血统技能'], ['E', '智者声呐'], ['M', '静音'], ['Esc', '暂停 / 继续'],
] as const;

const presses = {
  Space: 'dashPressed', KeyR: 'reloadPressed', KeyF: 'interactPressed',
  KeyG: 'geneLockPressed', KeyX: 'switchWeaponPressed', KeyC: 'techniquePressed', KeyQ: 'skillPressed', KeyE: 'sonarPressed',
} as const;

const moveKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

export function bindControls(input: InputState, getViewport: () => ThreeViewport | null) {
  const controller = new AbortController();
  const { signal } = controller;
  const keys = new Set<string>();
  const { toggleWatch, syncSnapshot, toggleMute, closeNoteModal } = useGameStore.getState();
  const active = () => world.phase === 'dungeon' && !world.watchOpen && !world.activeNoteModal && !world.paused;
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const move = () => {
    input.moveX = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
    input.moveZ = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');
    input.sneak = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('ControlLeft');
  };
  const clear = () => {
    keys.clear();
    Object.assign(input, createEmptyInput(), { aimX: input.aimX, aimZ: input.aimZ });
  };
  // Reset at the transition itself, including transitions triggered by UI buttons.
  // Don't discard the player's first keystroke on the next frame.
  const unsubscribe = useGameStore.subscribe(({ snapshot: s }, { snapshot: prev }) => {
    if (s.phase !== prev.phase || s.watchOpen !== prev.watchOpen || s.paused !== prev.paused ||
      !!s.activeNoteModal !== !!prev.activeNoteModal) clear();
  });

  window.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.altKey || e.metaKey ||
        (e.target instanceof Element && e.target.closest('textarea,input,select,[contenteditable="true"]'))) return;
    audioManager.unlock();
    if (e.code === 'KeyM' && !e.ctrlKey && !e.repeat) toggleMute();
    if (world.phase !== 'dungeon') return;
    // Escape belongs to the native settings dialog until it has closed.
    if (world.paused && document.querySelector('dialog[open]')) return;
    if (e.code === 'Escape' && !e.repeat) {
      if (world.activeNoteModal) closeNoteModal();
      else if (world.watchOpen) toggleWatch(false);
      else {
        world.togglePause();
        syncSnapshot();
      }
      return;
    }
    if (world.activeNoteModal && e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) closeNoteModal();
      return;
    }
    if (e.code === 'Tab' && !world.paused && !world.activeNoteModal) {
      e.preventDefault();
      if (!e.repeat) toggleWatch();
      return;
    }
    // Space would otherwise activate the watch's auto-focused close button.
    if (world.watchOpen && e.code === 'Space') {
      e.preventDefault();
      return;
    }
    if (!active()) return;
    const isMoveKey = moveKeys.has(e.code);
    const isSlot = /^Digit[1-4]$/.test(e.code);
    const action = presses[e.code as keyof typeof presses];
    if (isMoveKey || action || isSlot) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    move();
    // Keep taps that start and finish between two animation frames. A change
    // of direction after Space should affect walking, not redirect the roll.
    if (isMoveKey) {
      input.movePressed = input.moveX || input.moveZ
        ? { x: input.moveX, z: input.moveZ, sneak: input.sneak }
        : null;
    }
    if (e.code === 'Space') {
      // An explicit zero means "towards the cursor" even if a movement key
      // arrives between this event and the next simulation step.
      input.dashDirection = input.moveX || input.moveZ
        ? { x: input.moveX, z: input.moveZ }
        : input.movePressed ?? { x: 0, z: 0 };
    }
    if (action) input[action] = true;
    if (isSlot) input.consumableSlotPressed = (Number(e.code.at(-1)) - 1) as 0 | 1 | 2 | 3;
  }, { signal });
  window.addEventListener('keyup', e => { keys.delete(e.code); move(); }, { signal });
  window.addEventListener('mousemove', e => {
    if (world.phase !== 'dungeon') return;
    // Mouseup can be delivered outside the window while dragging.
    if (!(e.buttons & 1)) input.fireDown = false;
    if (!(e.buttons & 2)) input.secondaryDown = false;
    getViewport()?.setPointerScreenPosition(e.clientX, e.clientY);
  }, { signal });
  window.addEventListener('mousedown', e => {
    audioManager.unlock();
    if (!active() || (e.target instanceof Element &&
      e.target.closest('button,input,textarea,select,dialog,[role="dialog"]'))) return;
    getViewport()?.setPointerScreenPosition(e.clientX, e.clientY);
    if (e.button === 0) input.fireDown = input.firePressed = true;
    if (e.button === 2) input.secondaryDown = input.secondaryPressed = true;
  }, { signal });
  window.addEventListener('mouseup', e => {
    if (e.button === 0) input.fireDown = false;
    if (e.button === 2) input.secondaryDown = false;
  }, { signal });
  window.addEventListener('contextmenu', e => {
    if (world.phase === 'dungeon') e.preventDefault();
  }, { signal });
  let lastWheel = -Infinity;
  let wheelTravel = 0;
  let wheelConsumed = false;
  window.addEventListener('wheel', e => {
    if (e.timeStamp - lastWheel > 130) {
      wheelTravel = 0;
      wheelConsumed = false;
    }
    lastWheel = e.timeStamp;
    // Discard horizontal swipes, zoom and scrolling that began in a menu,
    // including their inertia after returning to the game.
    if (!active() || e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) wheelConsumed = true;
    if (wheelConsumed || !e.deltaY) return;
    wheelTravel += e.deltaY;
    if (e.deltaMode === 0 && Math.abs(wheelTravel) < 8) return;
    input.switchWeaponPressed = true;
    wheelConsumed = true;
  }, { signal, passive: true });
  const pause = () => {
    clear();
    if (world.phase === 'dungeon' && !world.activeNoteModal && !world.paused) {
      world.togglePause(true);
      syncSnapshot();
    }
  };
  window.addEventListener('blur', pause, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, { signal });
  window.addEventListener('beforeunload', e => {
    if (world.phase !== 'dungeon') return;
    e.preventDefault();
    e.returnValue = '';
  }, { signal });
  return () => { controller.abort(); unsubscribe(); };
}
