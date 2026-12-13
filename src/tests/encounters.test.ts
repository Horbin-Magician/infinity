import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput } from '@/core/InputState';
import { VALIDATED_DUNGEONS } from '@/data';
import { startFixture } from './startFixture';

function challenge(id: string) {
  const world = new GameWorld({ storage: null, seed: 42 });
  startFixture(world, id);
  world.enemies = [];
  const player = world.player!, nav = world.nav!;
  const trigger = world.interactables.find(item => item.kind === 'challenge')!;
  player.x = trigger.x;
  player.z = trigger.z;
  world.trackRoute('hunt');
  world.tick(0.05, { ...createEmptyInput(), interactPressed: true });
  const boss = world.enemies[0]!;
  Object.assign(boss, { attackCooldown: 0, specialCooldown: 0, rangedCooldown: 0, dashCooldown: 3 });
  const step = () => world.tick(0.05, createEmptyInput());
  return { world, player, nav, boss, step };
}

describe('Readable encounters', () => {
  it.each([20, 60, 144])('stops pursuit at body contact without pushing the player at %i Hz', fps => {
    const { world, nav, player, boss } = challenge('huaiyin_manor');
    Object.assign(player, nav.gridToWorldCenter(4, 22));
    Object.assign(boss, { x: player.x + 2, z: player.z, attackCooldown: 1.5,
      specialCooldown: 3, state: 'chase', path: [], repathTimer: 0 });
    const x = player.x, z = player.z;
    for (let i = 0; i < fps; i++) world.tick(1 / fps, createEmptyInput());
    expect(player).toMatchObject({ x, z });
    expect(boss.x - x).toBeCloseTo(boss.radius + player.radius, 5);
    expect(boss.z).toBeCloseTo(z);
    expect(Math.hypot(boss.vx, boss.vz)).toBeLessThan(.001);
    expect(Math.cos(boss.facingAngle)).toBeCloseTo(-1);
    world.tick(1 / fps, { ...createEmptyInput(), moveX: 1, dashPressed: true });
    for (let i = 1; i <= Math.ceil(.24 * fps); i++) world.tick(1 / fps, createEmptyInput());
    expect(player.x - x).toBeCloseTo(3.24);
    expect(player.x).toBeGreaterThan(boss.x);
  });

  it('can connect from inside a collision disk but keeps a target behind the swing out of reach', () => {
    const { world, player, boss, nav } = challenge('huaiyin_manor');
    Object.assign(player, nav.gridToWorldCenter(4, 22));
    player.weapons[0].weaponId = 'fan';
    player.activeWeaponSlot = 0;
    Object.assign(boss, { x: player.x - .01, z: player.z, stunTimer: 2 });
    const behind = { ...boss, id: 'behind', x: player.x - 1.6 };
    world.enemies.push(behind);
    const hp = boss.hp;
    const swings: number[] = [];
    world.events.on('melee_swing', e => swings.push(e.contacts));
    world.tick(.05, { ...createEmptyInput(), aimX: player.x + 3, aimZ: player.z, firePressed: true });
    expect(swings).toEqual([1]);
    expect(boss.hp).toBeLessThan(hp);
    expect(behind.hp).toBe(hp);
  });

  it('does not drum in place while a pursuer is blocked at contact', () => {
    const { world, player, boss, nav, step } = challenge('abyss_hive');
    Object.assign(player, nav.gridToWorldCenter(18, 12));
    Object.assign(boss, { x: player.x + player.radius + boss.radius, z: player.z,
      state: 'chase', path: [], stepTimer: 0, attackCooldown: 2 });
    const sounds: number[] = [];
    world.events.on('sound_ripple', e => { if (e.source === 'enemy') sounds.push(e.x); });
    for (let i = 0; i < 15; i++) step();
    expect(sounds).toHaveLength(0);
    player.x -= 1;
    step();
    expect(sounds).toHaveLength(1);
  });

  it.each([
    ['abyss_hive', 'rush', 12],
    ['huaiyin_manor', 'blink', 28],
  ] as const)('holds the %s warning at the advertised target even if the player moves', (id, kind, row) => {
    const { world, player, nav, boss, step } = challenge(id);
    Object.assign(player, nav.gridToWorldCenter(18, row));
    Object.assign(boss, nav.gridToWorldCenter(14, row));
    const start = boss.x;
    const warnings: string[] = [], arrivals: { kind: string; x: number; z: number }[] = [];
    world.events.on('boss_warning', e => warnings.push(e.kind));
    world.events.on('boss_arrival', e => arrivals.push(e));
    step();
    const cue = world.getSnapshot().activeBoss!.tell!;
    expect(cue.kind).toBe(kind);
    expect(warnings).toEqual([kind]);
    expect(arrivals).toHaveLength(0);
    expect(boss.x).toBe(start);
    expect(cue.remaining).toBeGreaterThanOrEqual(0.7);
    player.x -= 1.5;
    for (let i = 0; i < 20 && boss.tell; i++) step();
    expect(boss.tell).toBeUndefined();
    expect(boss.x).toBeCloseTo(cue.x);
    expect(boss.z).toBeCloseTo(cue.z);
    expect(warnings).toEqual([kind]);
    expect(arrivals).toEqual([expect.objectContaining({ kind, x: boss.x, z: boss.z })]);
    expect(player.hp).toBe(player.maxHp);
  });

  it.each([false, true])('respects a door closed during the final part of K’s aim (closed=%s)', closed => {
    const { world, player, nav, boss, step } = challenge('zero_express');
    Object.assign(player, nav.gridToWorldCenter(8, 9));
    Object.assign(boss, nav.gridToWorldCenter(12, 9));
    let shots = 0;
    world.events.on('enemy_fire', () => shots++);
    step();
    expect(boss.tell?.kind).toBe('shot');
    for (let i = 0; i < 8; i++) step();
    expect(boss.tell!.remaining).toBeLessThan(0.22);
    expect(shots).toBe(0);
    world.tick(0.05, { ...createEmptyInput(), interactPressed: closed });
    expect(nav.isDoorClosed(9, 9)).toBe(closed);
    for (let i = 0; i < 6; i++) step();
    expect(shots).toBe(closed ? 0 : 1);
  });

  it.each(VALIDATED_DUNGEONS)('varies replay encounters within their rooms without spawning on the player in $id', d => {
    const patterns = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) {
      const w = new GameWorld({ storage: null, seed });
      w.save.runCount = 1;
      startFixture(w, d.id);
      const initial = d.spawns.filter(s => s.spawnTrigger === 'initial');
      const cells = w.enemies.map(({ x, z }, i) => {
        const room = d.rooms.find(r => r.name === initial[i]!.roomName)!;
        const { gx, gz } = w.nav!.worldToGrid(x, z);
        expect(gx >= room.x && gx < room.x + room.w && gz >= room.z && gz < room.z + room.h).toBe(true);
        expect(Math.hypot(w.player!.x - x, w.player!.z - z)).toBeGreaterThanOrEqual(9);
        expect(w.interactables.some(item => item.gridX === gx && item.gridZ === gz)).toBe(false);
        return gx + ',' + gz;
      });
      expect(new Set(cells).size).toBe(initial.length);
      patterns.add(cells.join('/'));
    }
    expect(patterns.size).toBeGreaterThan(1);
  });
});
