import { startFixture } from '@/tests/startFixture';
import { expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import { GridNav } from '@/core/nav/GridNav';
import type { GameEventMap } from '@/core/EventBus';
import { DASH_STAMINA_COST, updatePlayerMovement } from '@/core/systems/MovementSystem';

function scenario() {
  const world = new GameWorld({ seed: 1, storage: null });
  startFixture(world, 'abyss_hive');
  world.enemies = [];
  return { world, p: world.player! };
}

it('buffers an early roll once, respects resources, then resumes the new direction', () => {
  const { world, p } = scenario();
  p.dashCooldown = 0.09;
  const stamina = p.stamina;
  let rolls = 0;
  world.events.on('dash', () => { rolls++; });
  world.tick(0.03, { ...createEmptyInput(), moveX: 1, dashPressed: true });
  expect(p.stamina).toBe(stamina);
  expect(p.invulnTimer).toBe(0);
  const retreat = { ...createEmptyInput(), moveX: -1 };
  for (let i = 0; i < 2; i++) world.tick(0.03, retreat);
  expect(p.stamina).toBe(stamina - DASH_STAMINA_COST);
  expect(p.dashDirX).toBe(1);
  expect(p.vx).toBeGreaterThan(0);
  for (let i = 0; i < 30; i++) world.tick(0.03, retreat);
  expect(p.vx).toBeLessThan(0);
  expect(rolls).toBe(1);
});

it.each(['early', 'exhausted', 'watch', 'pause'])('drops stale roll input after %s', cause => {
  const { world, p } = scenario();
  p.dashCooldown = cause === 'early' ? 0.12 : 0.09;
  if (cause === 'exhausted') p.stamina = DASH_STAMINA_COST - 4;
  world.tick(0.05, { ...createEmptyInput(), moveX: 1, dashPressed: true });
  if (cause === 'pause') { world.togglePause(true); world.togglePause(false); }
  if (cause === 'watch') { world.toggleWatch(true); world.toggleWatch(false); }
  for (let i = 0; i < 6; i++) world.tick(0.05, createEmptyInput());
  expect(p.dashCooldown).toBe(0);
  expect(p.pendingDash).toBeNull();
});

it('slides across seams of a closed doorway and rounds an open door jamb', () => {
  const nav = new GridNav(['#######', '#..#..#', '#..#..#', '#..D..#', '#..#..#', '#..#..#', '#######'], 1);
  nav.setDoorClosed(3, 3, true);
  const slide = nav.moveCircle(2.62, 1.8, 0.38, 3.2, 3.2);
  expect(slide.x).toBeCloseTo(2.62);
  expect(slide.z).toBeCloseTo(5);
  nav.setDoorClosed(3, 3, false);
  const pass = nav.moveCircle(2.62, 3.18, 0.38, 2.5, 0);
  expect(pass.x).toBeGreaterThan(4.5);
  expect(pass.z).toBeGreaterThanOrEqual(3.38);
});

it('keeps fast dashes outside walls and allows a reversal during the landing frame', () => {
  const { world, p } = scenario();
  const wall = 9 * world.nav!.tileSize - p.radius;
  p.x = wall;
  p.z = 2.5 * world.nav!.tileSize;
  p.bloodlineId = 'vampire_fledgling';
  p.geneActiveTimer = 1;
  p.geneLockTier = 2;
  const contacts: number[] = [];
  world.events.on('landing', e => contacts.push(e.x));
  world.tick(0.05, { ...createEmptyInput(), moveX: 1, dashPressed: true });
  expect(p.x).toBeCloseTo(wall);
  const retreat = { ...createEmptyInput(), moveX: -1, sneak: true };
  for (let i = 0; i < 2; i++) world.tick(0.05, retreat);
  expect(p.x).toBeCloseTo(wall);
  world.tick(0.05, retreat);
  expect(p.x).toBeLessThan(wall);
  expect(contacts).toHaveLength(1);
  expect(contacts[0]).toBeCloseTo(wall);
  expect(p.isSneaking).toBe(true);
});

it.each([20, 60, 144])('lands once on the resolved floor at %i Hz without inventing a footstep', fps => {
  const { world, p } = scenario();
  const contacts: number[] = [];
  const steps: string[] = [];
  const boots: string[] = [];
  world.events.on('landing', e => contacts.push(e.z));
  world.events.on('footfall', e => boots.push(e.foot));
  world.events.on('sound_ripple', e => { if (e.step) steps.push(e.step); });
  world.tick(1 / fps, { ...createEmptyInput(), dashPressed: true, moveZ: 1 });
  for (let i = 0; i < fps / 2; i++) world.tick(1 / fps, createEmptyInput());
  expect(contacts).toEqual([p.z]);
  expect(steps).toEqual([]);
  expect(boots).toEqual([]);
  expect([0, .5]).toContain(p.stridePhase);
  for (const sneak of [true, false]) {
    world.tick(1 / fps, createEmptyInput());
    for (let i = 0; i < fps / 5; i++) world.tick(1 / fps, { ...createEmptyInput(), sneak, moveX: 1 });
  }
  expect(steps).toEqual(['sneak', 'run']);
});

it.each([20, 30, 60, 120, 144])('keeps boot contacts separate from AI hearing at %i Hz', fps => {
  const { world, p } = scenario();
  const nav = new GridNav(['#'.repeat(42), '#' + '.'.repeat(40) + '#', '#'.repeat(42)], 1);
  p.x = 2;
  p.z = 1.5;
  const boots: GameEventMap['footfall'][] = [], alerts: number[] = [], points: number[] = [];
  world.events.on('footfall', e => boots.push(e));
  const walk = (sneak: boolean) => {
    const input = { ...createEmptyInput(), moveX: 1, aimX: 40, aimZ: p.z, sneak };
    for (let i = 0; i < fps * 2; i++) {
      updatePlayerMovement(p, input, nav, 1 / fps, world.events, (x, _z, radius) => {
        alerts.push(radius);
        points.push(x);
      });
    }
  };
  walk(false);
  expect(boots.map(b => b.foot).join('')).toBe('RLRLRLRLR');
  expect(boots.every(b => !b.sneak && !b.muffled && Math.abs(b.speed - 4.6) < .001)).toBe(true);
  expect(alerts).toEqual(Array(6).fill(6.4));
  points.forEach((x, i) => expect(x).toBeCloseTo(2 + 4.6 * (.1 + .36 * i), 5));
  p.passiveItemIds = ['acoustic_suppressor'];
  walk(true);
  expect(boots.slice(9).map(b => b.foot).join('')).toBe('LRLRLRLRL');
  expect(boots.slice(9).every(b => b.sneak && b.muffled)).toBe(true);
  expect(alerts).toHaveLength(6);
});

it('does not animate or emit footsteps when pressing directly into a wall', () => {
  const { world, p } = scenario();
  p.x = 9 * world.nav!.tileSize - p.radius;
  p.z = 2.5 * world.nav!.tileSize;
  let footsteps = 0;
  world.events.on('sound_ripple', e => { if (e.source === 'player') footsteps++; });
  world.events.on('footfall', () => footsteps++);
  for (let i = 0; i < 12; i++) world.tick(0.05, { ...createEmptyInput(), moveX: 1 });
  expect(p.isMoving).toBe(false);
  expect(p.vx).toBeCloseTo(0);
  expect(footsteps).toBe(0);
});
