import { describe, expect, it } from 'vitest';
import {
  getWeapon, getBloodline, getDungeon, getEnemy, getConsumable,
  TECHNIQUES, CONTRACTS, ENEMY_MAP,
  getDamageMultiplier, ConsumableDefSchema,
  VALIDATED_BLOODLINES,
  VALIDATED_PASSIVE_ITEMS,
  VALIDATED_CONSUMABLES,
  VALIDATED_DUNGEONS,
  VALIDATED_ENEMIES,
  VALIDATED_RULES,
  VALIDATED_TRAUMAS,
  VALIDATED_WEAPONS,
} from '@/data/index';
import { GridNav } from '@/core/nav/GridNav';

describe('Data Schemas & Content Integrity', () => {
  it('rejects unknown content IDs instead of selecting the first entry', () => {
    for (const get of [getWeapon, getBloodline, getDungeon, getEnemy, getConsumable]) {
      expect(() => get('missing_id')).toThrow(/missing_id/);
    }
  });

  it.each([
    ['med_spray', { useTime: 0 }],
    ['flare_stick', { radius: undefined }],
    ['frag_grenade', { duration: 0 }],
    ['energy_shield', { duration: undefined }],
    ['duck', { radius: -1 }],
    ['broom', { radius: undefined }],
  ] as const)('requires valid timing and area data for %s', (id, invalid) => {
    expect(ConsumableDefSchema.safeParse({ ...getConsumable(id), ...invalid }).success).toBe(false);
  });

  it('loads and validates all core content registries', () => {
    expect(VALIDATED_BLOODLINES.length).toBe(10);
    expect(VALIDATED_PASSIVE_ITEMS.length).toBe(18);
    expect(VALIDATED_WEAPONS.length).toBe(12);
    expect(VALIDATED_CONSUMABLES.length).toBe(18);
    expect(TECHNIQUES).toHaveLength(8);
    expect(CONTRACTS).toHaveLength(2);
    const catalog = [...VALIDATED_BLOODLINES, ...VALIDATED_WEAPONS, ...VALIDATED_CONSUMABLES,
      ...VALIDATED_PASSIVE_ITEMS, ...TECHNIQUES, ...CONTRACTS];
    expect(new Set(catalog.map(item => item.id)).size).toBe(catalog.length);
    expect(VALIDATED_ENEMIES.length).toBe(7);
    expect(VALIDATED_RULES.length).toBe(8);
    expect(VALIDATED_TRAUMAS.length).toBe(3);
    expect(VALIDATED_DUNGEONS.length).toBe(3);
  });

  it('enforces the documented damage resistance matrix', () => {
    const zombie = ENEMY_MAP.get('zombie_normal')!;
    const tyrant = ENEMY_MAP.get('tyrant_zero')!;
    const wraith = ENEMY_MAP.get('paper_wraith')!;

    // Bio weak to fire (+30%)
    expect(getDamageMultiplier('fire', zombie.resistances)).toBeCloseTo(1.3);
    // Armored Tyrant resists 40% physical, weak to piercing (+25%)
    expect(getDamageMultiplier('physical', tyrant.resistances)).toBeCloseTo(0.6);
    expect(getDamageMultiplier('piercing', tyrant.resistances)).toBeCloseTo(1.25);
    // Occult Paper Wraith resists 70% physical (takes 30%), weak to occult (150%) & fire (120%)
    expect(getDamageMultiplier('physical', wraith.resistances)).toBeCloseTo(0.3);
    expect(getDamageMultiplier('occult', wraith.resistances)).toBeCloseTo(1.5);
    expect(getDamageMultiplier('fire', wraith.resistances)).toBeCloseTo(1.2);
  });

  it('finds paths past the old 512-cell search limit without cutting corners', () => {
    const grid = new GridNav(['.'.repeat(300), '#'.repeat(299) + '.', '.'.repeat(300)], 1);
    expect(grid.findPath(0.5, 0.5, 0.5, 2.5)).toHaveLength(600);
  });

  it('ensures every dungeon has valid walkable spawns, interactables, and connected A* navigation', () => {
    for (const dungeon of VALIDATED_DUNGEONS) {
      const width = dungeon.layout[0]!.length;
      for (const row of dungeon.layout) {
        expect(row.length).toBe(width);
      }

      const nav = new GridNav(dungeon.layout, dungeon.tileSize);
      expect(nav.isWalkable(dungeon.playerSpawn.gridX, dungeon.playerSpawn.gridZ)).toBe(true);
      const start = nav.gridToWorldCenter(dungeon.playerSpawn.gridX, dungeon.playerSpawn.gridZ);

      const queue = [[dungeon.playerSpawn.gridX, dungeon.playerSpawn.gridZ]] as [number, number][];
      const visited = new Set([queue[0]!.join()]);
      for (const [x, z] of queue) {
        for (const [nx, nz] of [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]] as const) {
          const key = [nx, nz].join();
          if (!nav.isWalkable(nx, nz) || visited.has(key)) continue;
          visited.add(key);
          queue.push([nx, nz]);
        }
      }
      expect(visited.size).toBe(nav.tiles.filter(t => t !== 'wall').length);
      const landmarks = [...dungeon.interactables, ...dungeon.spawns];
      expect(new Set(landmarks.map(i => i.id)).size).toBe(landmarks.length);
      for (const item of landmarks) {
        const room = dungeon.rooms.find(r => item.gridX >= r.x && item.gridX < r.x + r.w
          && item.gridZ >= r.z && item.gridZ < r.z + r.h);
        expect(room?.name, item.id).toBe(item.roomName);
      }

      for (const item of dungeon.interactables) {
        expect(nav.isWalkable(item.gridX, item.gridZ)).toBe(true);
        const goal = nav.gridToWorldCenter(item.gridX, item.gridZ);
        const path = nav.findPath(start.x, start.z, goal.x, goal.z);
        expect(path.length).toBeGreaterThan(0);
      }

      for (const sp of dungeon.spawns) {
        expect(nav.isWalkable(sp.gridX, sp.gridZ)).toBe(true);
        expect(ENEMY_MAP.has(sp.enemyId)).toBe(true);
      }
    }
  });
});
