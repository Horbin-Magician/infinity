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
  vi.stubGlobal('document', Object.assign(new EventTarget(), { querySelector: () => null }));
  vi.stubGlobal('Element', class {});
  world.enterHub(true);
  world.startDungeon();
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

function release(code: string) {
  window.dispatchEvent(Object.assign(new Event('keyup'), { code }));
}

it('registers a direction tapped entirely between frames once and stops immediately', () => {
  const p = world.player!;
  const z = p.z;
  key('ShiftLeft');
  key('KeyW');
  release('KeyW');
  release('ShiftLeft');
  world.tick(0.02, input);
  expect(p.z).toBeLessThan(z);
  expect(p.isSneaking).toBe(true);
  const stopped = p.z;
  world.tick(0.02, input);
  expect(p.z).toBe(stopped);
  expect(p.isMoving).toBe(false);
});

it('keeps the direction at Space even if keys change before the frame', () => {
  key('KeyD');
  key('ArrowUp');
  key('Space');
  release('KeyD');
  release('ArrowUp');
  key('KeyA');
  world.tick(0.02, input);
  expect(world.player!.dashDirX).toBeCloseTo(Math.SQRT1_2);
  expect(world.player!.dashDirZ).toBeCloseTo(-Math.SQRT1_2);
  expect(input.moveX).toBe(-1);
});

it('keeps a standing dodge aimed at the cursor if walking starts in the same frame', () => {
  const player = world.player!;
  input.aimX = player.x;
  input.aimZ = player.z - 2;
  key('Space');
  key('KeyD');
  world.tick(0.02, input);
  expect(player.dashDirX).toBeCloseTo(0);
  expect(player.dashDirZ).toBeCloseTo(-1);
  expect(input.moveX).toBe(1);
});

it('resets missed releases on mouse reentry without simulating a new click', () => {
  window.dispatchEvent(Object.assign(new Event('mousedown'), { button: 0 }));
  window.dispatchEvent(Object.assign(new Event('mousedown'), { button: 2 }));
  clearOneShotInputs(input);
  window.dispatchEvent(Object.assign(new Event('mousemove'), { buttons: 2 }));
  expect(input).toMatchObject({ fireDown: false, secondaryDown: true, secondaryPressed: false });
  window.dispatchEvent(Object.assign(new Event('mousemove'), { buttons: 0 }));
  expect(input.secondaryDown).toBe(false);
});

it('does not resume a run when Escape closes settings, even if its focused control was disabled', () => {
  key('Escape');
  const dialog = vi.spyOn(document, 'querySelector').mockReturnValueOnce({} as HTMLDialogElement);
  expect(key('Escape').defaultPrevented).toBe(false);
  expect(world.paused).toBe(true);
  expect(dialog).toHaveBeenCalledWith('dialog[open]');
  key('Escape');
  expect(world.paused).toBe(false);
});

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
  expect(key('Space').defaultPrevented).toBe(true);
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

it('rejects tiny trackpad drift, horizontal scrolling and inertia from the watch', () => {
  function swipe(timeStamp: number, deltaY: number, deltaX = 0) {
    const event = Object.assign(new Event('wheel'), { deltaMode: 0, deltaY, deltaX });
    window.dispatchEvent(Object.defineProperty(event, 'timeStamp', { value: timeStamp }));
    const triggered = input.switchWeaponPressed;
    clearOneShotInputs(input);
    return triggered;
  }
  expect([swipe(0, 2), swipe(16, -2), swipe(32, 5), swipe(48, 4), swipe(64, 20)])
    .toEqual([false, false, false, true, false]);
  expect(swipe(250, 10, 50)).toBe(false);
  key('Tab');
  expect(swipe(500, 120)).toBe(false);
  key('Escape');
  expect(swipe(530, 50)).toBe(false);
  expect(swipe(800, 100)).toBe(true);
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
