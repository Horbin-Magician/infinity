import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearOneShotInputs, createEmptyInput } from '@/core/InputState';
import { bindControls } from '@/ui/gameControls';
import { gameWorld as world, useGameStore } from '@/ui/store';

// Exercise the real world and Zustand transition subscription without a canvas.
vi.hoisted(() => { vi.stubGlobal('localStorage', { getItem: () => null }); });
vi.mock('@/render/AudioManager');

const sync = useGameStore.getState().syncSnapshot;
let input: ReturnType<typeof createEmptyInput>;
let dispose: () => void;

beforeEach(() => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('Element', class {});
  world.startDungeon('abyss_hive');
  sync();
  input = createEmptyInput();
  dispose = bindControls(input, () => null);
});

afterEach(() => {
  dispose();
  world.returnToHub();
  sync();
  vi.unstubAllGlobals();
});

function key(code: string, repeat = false) {
  const event = Object.assign(new Event('keydown', { cancelable: true }), { code, repeat });
  window.dispatchEvent(event);
  return event;
}

it('clears held inputs on pause but accepts the first action immediately after resume', () => {
  key('KeyW');
  key('ShiftLeft');
  window.dispatchEvent(Object.assign(new Event('mousedown'), { button: 0 }));
  expect(input).toMatchObject({ moveZ: -1, sneak: true, fireDown: true });
  key('Escape');
  key('Digit2');
  expect(world.paused).toBe(true);
  expect(input).toEqual(createEmptyInput());
  key('Escape');
  key('KeyW', true);
  key('KeyD');
  key('Digit2');
  sync();
  expect(input).toMatchObject({ moveZ: 0, moveX: 1, consumableSlotPressed: 1 });
  clearOneShotInputs(input);
  key('Digit2', true);
  expect(input.consumableSlotPressed).toBeNull();
});

it('reserves Tab for the watch and dismisses overlays without triggering combat', () => {
  key('KeyW');
  expect(key('Tab').defaultPrevented).toBe(true);
  key('Tab', true);
  key('Space');
  expect(world.watchOpen).toBe(true);
  expect(input).toEqual(createEmptyInput());
  key('Escape');
  expect(world.watchOpen || world.paused).toBe(false);
  key('KeyF');
  world.activeNoteModal = { id: 'test', title: '', body: '', roomName: '' };
  sync();
  expect(key('Tab').defaultPrevented).toBe(false);
  expect(key('Space').defaultPrevented).toBe(true);
  expect(world.activeNoteModal).toBeNull();
  expect(input).toEqual(createEmptyInput());
});

it('switches once per wheel gesture, ignoring inertial tails and pinch zoom', () => {
  function wheel(timeStamp: number, ctrlKey = false) {
    const event = Object.assign(new Event('wheel'), { deltaY: 1, ctrlKey });
    window.dispatchEvent(Object.defineProperty(event, 'timeStamp', { value: timeStamp }));
    const switched = input.switchWeaponPressed;
    clearOneShotInputs(input);
    return switched;
  }
  expect([wheel(0), wheel(100), wheel(200), wheel(400)]).toEqual([true, false, false, true]);
  expect(wheel(600, true)).toBe(false);
  key('Tab');
  expect(wheel(800)).toBe(false);
});

it('pauses on blur and removes both browser listeners and state subscription on disposal', () => {
  key('ArrowLeft');
  window.dispatchEvent(new Event('blur'));
  expect(useGameStore.getState().snapshot.paused).toBe(true);
  expect(input.moveX).toBe(0);
  key('Escape');
  key('ArrowRight');
  dispose();
  key('ArrowLeft');
  Object.assign(document, { hidden: true });
  document.dispatchEvent(new Event('visibilitychange'));
  expect(world.paused).toBe(false);
  world.togglePause(true);
  sync();
  expect(input.moveX).toBe(1);
});
