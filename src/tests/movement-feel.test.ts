import { expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import { GridNav } from '@/core/nav/GridNav';
import { DASH_STAMINA_COST } from '@/core/systems/MovementSystem';

function scenario() {
  const world = new GameWorld({ seed: 1, storage: null });
  world.startDungeon('abyss_hive');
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
