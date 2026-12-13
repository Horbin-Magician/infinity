import { describe, expect, it, vi } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createDefaultSave, parseSaveJson, type KeyValueStorage } from '@/core/save/SaveManager';
import * as cycle from '@/core/systems/CycleSystem';
import { getDungeon } from '@/data';

function storage(): KeyValueStorage {
  let data: string | null = null;
  return {
    getItem: () => data,
    setItem: (_, value) => { data = value; },
    removeItem: () => { data = null; },
  };
}

function reachManor() {
  const world = new GameWorld({ storage: null, seed: 42 });
  world.enterHub();
  world.startDungeon();
  world.finishRun('extracted');
  world.returnToHub();
  world.startDungeon();
  expect(world.dungeon?.id).toBe('huaiyin_manor');
  return world;
}

describe('Linear cycles', () => {
  it('samples only the current difficulty, including multiple candidates and repeat draws', () => {
    const hive = getDungeon('abyss_hive');
    const other = { ...hive, id: 'second_world' };
    const pool = [getDungeon('zero_express'), hive, getDungeon('huaiyin_manor'), other];
    expect(cycle.drawWorld(1, () => 0.499, pool)).toBe(hive);
    expect(cycle.drawWorld(1, () => 0.5, pool)).toBe(other);
    expect(cycle.drawWorld(1, () => 0.99, pool)).toBe(other);
    expect(cycle.drawWorld(2, () => 0, pool).id).toBe('huaiyin_manor');
    expect(() => cycle.drawWorld(4, () => 0, pool)).toThrow();
  });

  it('draws only at preparation, persists the draw and prevents launches from the receipt', () => {
    const files = storage();
    const draw = vi.spyOn(cycle, 'drawWorld');
    try {
      const first = new GameWorld({ storage: files });
      expect(draw).not.toHaveBeenCalled();
      first.enterHub();
      first.returnToTitle();
      first.enterHub();
      const resumed = new GameWorld({ storage: files });
      resumed.enterHub();
      expect(draw).toHaveBeenCalledTimes(1);
      expect(resumed.save.cycle).toEqual({ number: 1, difficulty: 1, dungeonId: 'abyss_hive' });
      resumed.startDungeon();
      resumed.finishRun('extracted');
      expect(resumed.save.cycle).toEqual({ number: 1, difficulty: 2, dungeonId: null });
      resumed.startDungeon();
      expect(resumed.phase).toBe('result');
      expect(draw).toHaveBeenCalledTimes(1);
      const next = new GameWorld({ storage: files });
      expect(next.save.cycle.dungeonId).toBeNull();
      next.enterHub();
      expect(draw).toHaveBeenCalledTimes(2);
      expect(next.save.cycle.dungeonId).toBe('huaiyin_manor');
      next.startDungeon();
      next.finishRun('died');
      expect(next.save.cycle.dungeonId).toBeNull();
      expect(draw).toHaveBeenCalledTimes(2);
      next.returnToHub();
      expect(draw).toHaveBeenCalledTimes(3);
      expect(draw.mock.calls.map(([tier]) => tier)).toEqual([1, 2, 2]);
    } finally {
      draw.mockRestore();
    }
  });

  it.each(['died', 'timeout'] as const)('redraws the same tier when exactly 500 points cover %s', outcome => {
    const world = reachManor();
    world.save.points = 430;
    world.quest!.pointsEarnedInRun = 200;
    world.finishRun(outcome);
    expect(world.lastRunResult).toMatchObject({ reincarnationReset: false, combatAndLootPoints: 70 });
    expect(world.save.points).toBe(0);
    expect(world.save.cycle).toEqual({ number: 1, difficulty: 2, dungeonId: null });
    world.returnToHub();
    expect(world.save.cycle.dungeonId).toBe('huaiyin_manor');
  });

  it.each(['died', 'timeout'] as const)('ends the cycle immediately when one point short on %s', outcome => {
    const world = reachManor();
    world.save.points = 429;
    world.quest!.pointsEarnedInRun = 200;
    world.save.ownedWeaponIds.push('shotgun_pump');
    world.save.completedSideQuestIds = ['previous'];
    world.save.activeTraumas = ['fracture'];
    const history = world.save.dungeonRecords;
    world.finishRun(outcome);
    expect(world.lastRunResult).toMatchObject({ reincarnationReset: true, reviveShortfall: 1 });
    expect(world.save.cycle).toEqual({ number: 2, difficulty: 1, dungeonId: null });
    expect(world.save.points).toBe(500);
    expect(world.save.activeTraumas).toEqual([]);
    expect(world.save.ownedWeaponIds).toEqual(createDefaultSave().ownedWeaponIds);
    expect(world.save.completedSideQuestIds).toEqual(['previous']);
    expect(world.save.dungeonRecords).toEqual(history);
    expect(world.save.expeditionRecord.extractions).toBe(1);
    world.returnToHub();
    expect(world.save.cycle.dungeonId).toBe('abyss_hive');
  });

  it('redraws the final tier after paid failure and keeps equipment on completion', () => {
    const world = reachManor();
    world.finishRun('extracted');
    world.returnToHub();
    world.startDungeon();
    world.finishRun('died');
    expect(world.save.cycle).toEqual({ number: 1, difficulty: 3, dungeonId: null });
    world.returnToHub();
    world.save.ownedWeaponIds.push('shotgun_pump');
    const before = world.save.points;
    world.startDungeon();
    world.finishRun('extracted');
    expect(world.save.cycle).toEqual({ number: 2, difficulty: 1, dungeonId: null });
    expect(world.save.ownedWeaponIds).toContain('shotgun_pump');
    expect(world.save.points).toBeGreaterThan(before);
  });

  it('starts legacy imports at difficulty 1 and validates saved destinations', () => {
    const world = reachManor();
    world.finishRun('extracted');
    world.returnToHub();
    const legacy = { ...world.save, cycle: undefined, unlockedDungeonIds: ['zero_express'], runCount: 19 };
    expect(world.importSaveJson(JSON.stringify(legacy))).toBe(true);
    expect(world.save.cycle).toEqual({ number: 1, difficulty: 1, dungeonId: 'abyss_hive' });
    expect(world.save.points).toBe(legacy.points);
    expect(world.save.dungeonRecords).toEqual(legacy.dungeonRecords);
    for (const invalid of [{ difficulty: 4, dungeonId: null }, { dungeonId: 'missing' }, { dungeonId: 'zero_express' }]) {
      const raw = JSON.stringify({ ...world.save, cycle: { ...world.save.cycle, ...invalid } });
      expect(parseSaveJson(raw).ok).toBe(false);
    }
  });
});
