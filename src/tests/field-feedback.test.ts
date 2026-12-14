import { startFixture } from '@/tests/startFixture';
import { expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import { PERFECT_WINDOW_START, PERFECT_WINDOW_END } from '@/core/systems/CombatSystem';

function isolatedWorld() {
  const world = new GameWorld({ storage: null, seed: 42 });
  startFixture(world, 'abyss_hive');
  world.enemies = [];
  return world;
}

it('shares the belt between snapshots until use and keeps the original save intact through the last charge', () => {
  const world = isolatedWorld();
  const before = world.getSnapshot().player!.consumables;
  expect(world.getSnapshot().player!.consumables).toBe(before);
  const use = () => world.tick(.02, { ...createEmptyInput(), consumableSlotPressed: 1 });
  use();
  const after = world.getSnapshot().player!.consumables;
  use();
  expect(world.player!.consumables[1]).toBeNull();
  expect(after[1]!.count).toBe(1);
  expect(before[1]!.count).toBe(2);
  expect(world.save.equippedConsumables[1]!.count).toBe(2);
  expect(world.flares).toHaveLength(2);
  world.finishRun('extracted');
  expect(world.save.equippedConsumables[1]).toBeNull();
});

it('pauses a channelled item without spending it or accepting another charge until completion', () => {
  const world = isolatedWorld();
  const p = world.player!;
  p.hp -= 40;
  const step = () => world.tick(.05, createEmptyInput());
  world.tick(.05, { ...createEmptyInput(), consumableSlotPressed: 0 });
  for (let i = 0; i < 12; i++) step();
  expect(world.getSnapshot().player!.useItemProgress).toBeCloseTo(.5);
  world.togglePause(true);
  for (let i = 0; i < 30; i++) step();
  expect(world.getSnapshot().player!.useItemProgress).toBeCloseTo(.5);
  expect(p.consumables[0]?.count).toBe(2);
  world.togglePause(false);
  world.tick(.05, { ...createEmptyInput(), consumableSlotPressed: 1 });
  expect(world.flares).toHaveLength(0);
  for (let i = 0; i < 12; i++) step();
  expect(p.consumables[0]?.count).toBe(1);
  expect(p.hp).toBe(p.maxHp);
  expect(world.getSnapshot().player!.useItemProgress).toBe(0);
});

it('reports actual healing rather than the theoretical maximum', () => {
  const world = isolatedWorld();
  const player = world.player!;
  player.hp -= 5;
  let restored = 0;
  world.events.on('heal', e => { restored += e.amount; });
  world.tick(0.05, { ...createEmptyInput(), consumableSlotPressed: 0 });
  for (let i = 0; i < 25; i++) world.tick(0.05, createEmptyInput());
  expect(restored).toBe(5);
  expect(player.hp).toBe(player.maxHp);
  expect(player.consumables[0]!.count).toBe(1);
});

it('caps capacitor recharge without weakening or extending a stronger shield', () => {
  for (const [before, after] of [[30, 38], [57, 60], [60, 60], [100, 100]] as const) {
    const world = new GameWorld({ storage: null, seed: 42 });
    startFixture(world, 'abyss_hive');
    const p = world.player!;
    const enemy = world.enemies[0]!;
    world.enemies = [enemy];
    enemy.x = p.x + 1;
    enemy.z = p.z;
    p.activeWeaponSlot = 1;
    p.passiveItemIds = ['blood_capacitor'];
    p.shield = before;
    p.shieldTimer = 4;
    world.tick(0.01, { ...createEmptyInput(), aimX: enemy.x, aimZ: enemy.z, fireDown: true });
    expect(p.shield).toBe(after);
    expect(p.shieldTimer).toBeCloseTo(before > 60 ? 3.99 : 8);
  }
});

it('exposes missed timing to the HUD and prevents a second attempt in the same window', () => {
  const world = isolatedWorld();
  const player = world.player!;
  player.weapons[0].ammoInMag = 1;
  world.tick(0.01, { ...createEmptyInput(), reloadPressed: true });
  world.tick(0.01, { ...createEmptyInput(), reloadPressed: true });
  expect(world.getSnapshot().player!.perfectReloadUsed).toBe(true);
  player.reloadTimer = player.reloadDuration * (1 - (PERFECT_WINDOW_START + PERFECT_WINDOW_END) / 2);
  expect(world.getSnapshot().player!.inPerfectReloadWindow).toBe(false);
  world.tick(0.01, { ...createEmptyInput(), reloadPressed: true });
  expect(player.reloadTimer).toBeGreaterThan(0);
});

it('coalesces repeated warnings and keeps them readable after pause', () => {
  const world = isolatedWorld();
  for (let i = 0; i < 3; i++) world.events.emit('toast', { level: 'warning', text: '提示' });
  world.togglePause(true);
  for (let i = 0; i < 100; i++) world.tick(0.05, createEmptyInput());
  expect(world.getSnapshot().toasts.filter(t => t.text === '提示')).toHaveLength(1);
  world.togglePause(false);
  for (let i = 0; i < 100; i++) world.tick(0.05, createEmptyInput());
  expect(world.getSnapshot().toasts).toHaveLength(0);
});

it('gives a roll the same distance at 20, 60 and 120 fps and preserves longer protection', () => {
  const spans = [20, 60, 120].map(fps => {
    const world = isolatedWorld();
    const p = world.player!;
    const x = p.x;
    p.invulnTimer = 1.5;
    const controls = { ...createEmptyInput(), aimX: x + 5, aimZ: p.z, dashPressed: true };
    expect(world.getSnapshot().player!.dashReady).toBe(true);
    for (let i = 0; i < fps / 2; i++) world.tick(1 / fps, controls);
    expect(world.getSnapshot().player!.dashReady).toBe(false);
    expect(p.invulnTimer).toBeCloseTo(1);
    return p.x - x;
  });
  for (const span of spans) expect(span).toBeCloseTo(3.24);
});

it('only counts an actual dodge during a visible windup as a near miss', () => {
  for (const dodge of [false, true]) {
    const world = new GameWorld({ storage: null, seed: 42 });
    startFixture(world, 'abyss_hive');
    const enemy = world.enemies[0]!;
    world.enemies = [enemy];
    const p = world.player!;
    enemy.x = p.x + 1;
    enemy.z = p.z;
    enemy.state = 'windup';
    enemy.windupTimer = 0.2;
    p.invulnTimer = 1;
    const evades: number[] = [];
    world.events.on('evade', e => evades.push(e.angle));
    world.tick(0.01, { ...createEmptyInput(), dashPressed: dodge, moveX: 1 });
    expect(p.geneCharge).toBe(dodge ? 15 : 0);
    world.tick(0.01, createEmptyInput());
    expect(p.geneCharge).toBe(dodge ? 15 : 0);
    expect(evades).toEqual(dodge ? [0] : []);
  }
});
