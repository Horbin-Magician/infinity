import { expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput, type InputState } from '@/core/InputState';
import { getWeapon } from '@/data';
import { DASH_STAMINA_COST } from '@/core/systems/MovementSystem';
import { startFixture } from './startFixture';

function setup() {
  const w = new GameWorld({ seed: 42, storage: null });
  startFixture(w, 'abyss_hive');
  const p = w.player!;
  w.enemies = [];
  const tick = (input: Partial<InputState> = {}, dt = .01) =>
    w.tick(dt, { ...createEmptyInput(), aimX: p.x + 2, aimZ: p.z, ...input });
  return { w, p, tick };
}

it.each([20, 30, 60, 120, 144])('preserves held cadence without banking idle time at %i Hz', fps => {
  const { w, tick } = setup();
  const interval = 1 / getWeapon('pistol_9mm').fireRate;
  const times: number[] = [];
  let elapsed = 0;
  w.events.on('fire', () => times.push(elapsed));
  for (let i = 0; i < fps; i++) tick({}, 1 / fps);
  for (let i = 0; i < fps * 3; i++) {
    elapsed += 1 / fps;
    tick({ fireDown: true }, 1 / fps);
  }
  expect(times.length).toBe(11);
  times.forEach((time, i) => {
    const extra = time - times[0]! - interval * i;
    expect(extra).toBeGreaterThanOrEqual(-1e-6);
    expect(extra).toBeLessThan(1 / fps + 1e-6);
  });
});

it.each(['cooldown', 'reload', 'melee'])('retains exactly one near-ready click at the end of %s', mode => {
  const { w, p, tick } = setup();
  let count = 0;
  w.events.on('fire', () => count++);
  w.events.on('melee_swing', () => count++);
  if (mode === 'melee') p.activeWeaponSlot = 1;
  if (mode === 'reload') {
    p.weapons[0].ammoInMag = 0;
    p.reloadDuration = 1.35;
    p.reloadTimer = .085;
  } else p.fireCooldown = .085;
  tick({ firePressed: true }, .03);
  tick({}, .05);
  expect(count).toBe(0);
  tick();
  expect(count).toBe(1);
  for (let i = 0; i < 30; i++) tick({}, .05);
  expect(count).toBe(1);
  expect(p.pendingAttack).toBe(0);
});

it.each(['pause', 'watch', 'switch', 'dash', 'early', 'released'])('discards stale clicks on %s', mode => {
  const { w, p, tick } = setup();
  p.fireCooldown = mode === 'early' ? .105 : .075;
  tick({ firePressed: mode !== 'released', fireDown: true }, .04);
  if (mode === 'pause') { w.togglePause(true); w.togglePause(false); }
  if (mode === 'watch') { w.toggleWatch(true); w.toggleWatch(false); }
  if (mode === 'switch') tick({ switchWeaponPressed: true });
  if (mode === 'dash') tick({ dashPressed: true });
  let attacks = 0;
  w.events.on('fire', () => attacks++);
  w.events.on('melee_swing', () => attacks++);
  for (let i = 0; i < 10; i++) tick({}, .04);
  expect(attacks).toBe(0);
});

it.each([20, 60, 120, 144])('closes a quarter-second guard exactly on its final tick at %i Hz', fps => {
  const { p, tick } = setup();
  p.activeWeaponSlot = 1;
  tick({ secondaryPressed: true }, 1 / fps);
  for (let i = 1; i < fps / 4; i++) tick({}, 1 / fps);
  expect(p.isBlocking).toBe(true);
  tick({}, 1 / fps);
  expect(p.parryWindowTimer).toBe(0);
  expect(p.isBlocking).toBe(false);
});

it('uses the new stance on the swap frame and completes a tapped parry without a stuck guard', () => {
  const { p, tick } = setup();
  tick({ secondaryPressed: true, switchWeaponPressed: true });
  expect(p.isBlocking).toBe(true);
  expect(p.isAiming).toBe(false);
  tick({}, .05);
  expect(p.isBlocking).toBe(true);
  for (let i = 0; i < 6; i++) tick({}, .05);
  expect(p.isBlocking).toBe(false);
  tick({ secondaryPressed: true });
  tick({ dashPressed: true });
  expect(p.isBlocking).toBe(false);
  expect(p.parryWindowTimer).toBe(0);
});

it.each([20, 60, 144])('allows a guard cancel with exactly one dash left at %i Hz', fps => {
  const { p, tick } = setup();
  p.activeWeaponSlot = 1;
  tick({ secondaryPressed: true, secondaryDown: true }, 1 / fps);
  expect(p.isBlocking).toBe(true);
  p.stamina = DASH_STAMINA_COST;
  tick({ secondaryDown: true, dashPressed: true }, 1 / fps);
  expect(p.dashTimer).toBeGreaterThan(0);
  expect(p.isBlocking).toBe(false);
  expect(p.stamina).toBe(0);
});

it('emits one primary feedback cue and retains every ray in a volley', () => {
  const { w, p, tick } = setup();
  p.weapons[0].weaponId = 'shotgun_pump';
  const rays: string[] = [];
  w.events.on('fire', e => rays.push(e.ray));
  tick({ firePressed: true });
  expect(rays).toEqual(['primary', 'extra', 'extra', 'extra', 'extra', 'extra']);
});

it.each([['fire_axe', .25], ['vibro_blade', .38]] as const)('shows the exact remaining %s parry time', (id, duration) => {
  const { tick, w, p } = setup();
  p.weapons[0].weaponId = id;
  tick({ secondaryPressed: true, secondaryDown: true });
  expect(w.getSnapshot().player!.parryWindowLeft).toBe(1);
  for (let i = 0; i < 5; i++) tick({ secondaryDown: true }, duration / 10);
  expect(w.getSnapshot().player!.parryWindowLeft).toBeCloseTo(.5);
  for (let i = 0; i < 7; i++) tick({ secondaryDown: true }, duration / 10);
  expect(w.getSnapshot().player!.parryWindowLeft).toBe(0);
  expect(p.isBlocking).toBe(true);
  tick();
  expect(p.isBlocking).toBe(false);
});

it('separates shield absorption, shield loss and HP feedback', () => {
  for (const shield of [60, 1]) {
    const w = new GameWorld({ storage: null, seed: 42 });
    startFixture(w, 'abyss_hive');
    const p = w.player!;
    p.shield = shield;
    p.shieldTimer = 3;
    const e = w.enemies[0]!;
    w.enemies = [e];
    Object.assign(e, { x: p.x + 1, z: p.z, state: 'windup', windupTimer: .001 });
    const hits: string[] = [];
    w.events.on('shield_hit', event => {
      expect(event.absorbed).toBe(shield - p.shield);
      expect(event.fromAngle).toBeCloseTo(0);
      hits.push(event.broken ? 'broken' : 'absorbed');
    });
    w.events.on('hit', e => hits.push(e.target));
    w.tick(.02, createEmptyInput());
    expect(hits).toEqual(shield === 60 ? ['absorbed'] : ['broken', 'player']);
  }
});

it('carries the bearing of a guarded hit while keeping damage from the environment omnidirectional', () => {
  const w = new GameWorld({ storage: null, seed: 42 });
  startFixture(w, 'abyss_hive');
  const p = w.player!, e = w.enemies[0]!;
  w.enemies = [e];
  p.activeWeaponSlot = 1;
  Object.assign(e, { x: p.x, z: p.z - 1, state: 'windup', windupTimer: .001 });
  const hits: { angle?: number; guarded?: boolean }[] = [];
  w.events.on('hit', hit => {
    if (hit.target === 'player') hits.push({ angle: hit.fromAngle, guarded: hit.guarded });
  });
  w.tick(.02, { ...createEmptyInput(), secondaryDown: true });
  expect(hits).toEqual([{ angle: -Math.PI / 2, guarded: true }]);
  w.enemies = [];
  const nav = w.nav!, tile = nav.tiles.indexOf('viral');
  Object.assign(p, nav.gridToWorldCenter(tile % nav.width, Math.floor(tile / nav.width)));
  p.viralToxin = 100;
  w.rules!.viralDotAccum = .99;
  w.tick(.02, { ...createEmptyInput(), secondaryDown: true });
  expect(hits[1]).toEqual({ angle: undefined, guarded: false });
});
