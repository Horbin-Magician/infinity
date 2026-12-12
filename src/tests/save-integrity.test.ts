import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createDefaultSave, parseSaveJson, SAVE_STORAGE_KEY, type KeyValueStorage } from '@/core/save/SaveManager';

function memoryStorage(initial?: string): KeyValueStorage {
  const files = new Map<string, string>();
  if (initial) files.set(SAVE_STORAGE_KEY, initial);
  return {
    getItem: key => files.get(key) ?? null,
    setItem: (key, value) => files.set(key, value),
    removeItem: key => files.delete(key),
  };
}

describe('Import integrity', () => {
  it.each([
    { equippedConsumables: [{ id: 'unknown', count: 1 }, null, null, null] },
    { equippedConsumables: [null, { id: 'med_spray', count: 4 }, null, null] },
    { equippedWeaponIds: ['unknown', null], ownedWeaponIds: ['unknown'] },
    { equippedWeaponIds: ['shotgun_pump', null] },
    { equippedBloodlineId: 'unknown', unlockedBloodlineIds: ['unknown'] },
    { equippedPassiveItemIds: ['unknown', null], ownedPassiveItemIds: ['unknown'] },
    { safeBoxItemIds: ['item:unknown'] },
  ])('rejects an incompatible inventory without touching current or stored progress, %j', invalid => {
    const saved = JSON.stringify({ ...createDefaultSave(), points: 900 });
    const storage = memoryStorage(saved);
    const world = new GameWorld({ storage });
    const raw = JSON.stringify({ ...createDefaultSave(), ...invalid });
    expect(parseSaveJson(raw).ok).toBe(false);
    expect(world.importSaveJson(raw)).toBe(false);
    expect(world.save.points).toBe(900);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(saved);
  });

  it('preserves a malformed local file until an intentional valid import', () => {
    const corrupt = '{"version":1';
    const storage = memoryStorage(corrupt);
    const world = new GameWorld({ storage });
    expect(world.hasExistingSave()).toBe(false);
    expect(world.canPersistSave()).toBe(false);
    world.enterHub();
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(corrupt);
    expect(world.importSaveJson(JSON.stringify({ ...createDefaultSave(), points: 3000 }))).toBe(true);
    expect(world.canPersistSave()).toBe(true);
    expect(world.hasExistingSave()).toBe(true);
    expect(new GameWorld({ storage }).save.points).toBe(3000);
  });

  it.each(['getItem', 'setItem'] as const)('keeps playing and exporting if %s fails', method => {
    const storage = memoryStorage();
    storage[method] = () => { throw new Error('Storage unavailable'); };
    const world = new GameWorld({ storage, seed: 11 });
    world.enterHub();
    world.startDungeon('abyss_hive');
    world.finishRun('extracted');
    expect(world.canPersistSave()).toBe(false);
    expect(world.hasExistingSave()).toBe(false);
    expect(world.save.points).toBe(1700);
    expect(JSON.parse(world.exportSaveJson()).points).toBe(1700);
  });
});

describe('Session boundaries', () => {
  it.each(['import', 'reset', 'title'] as const)('clears the previous receipt on %s', operation => {
    const world = new GameWorld({ storage: null, seed: 2 });
    world.enterHub();
    world.startDungeon('abyss_hive');
    expect(world.returnToTitle()).toBe(false);
    world.finishRun('extracted');
    world.returnToHub();
    expect(world.lastRunResult).not.toBeNull();

    switch (operation) {
      case 'import':
        expect(world.importSaveJson(world.exportSaveJson())).toBe(true);
        break;
      case 'reset':
        world.enterHub(true);
        expect(world.save.dungeonRecords).toEqual({});
        break;
      case 'title':
        expect(world.returnToTitle()).toBe(true);
        expect(world.phase).toBe('title');
        expect(world.save.points).toBe(1700);
        break;
    }
    expect(world.getSnapshot().lastRunResult).toBeNull();
  });
});
