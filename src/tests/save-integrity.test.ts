import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createDefaultSave, parseSaveJson, SAVE_STORAGE_KEY } from '@/core/save/SaveManager';
import { memoryStorage } from './memoryStorage';

describe('Import integrity', () => {
  it.each([
    { points: -1 },
    { version: 2 },
    { cycle: undefined },
    { expeditionRecord: undefined },
    { dungeonRecords: undefined },
    { ownedTechniqueIds: undefined, equippedTechniqueId: undefined, contracts: undefined },
    { equippedConsumables: [{ id: 'unknown', count: 1 }, null, null, null] },
    { equippedConsumables: [null, { id: 'med_spray', count: 4 }, null, null] },
    { equippedWeaponIds: ['unknown', null], ownedWeaponIds: ['unknown'] },
    { equippedWeaponIds: ['shotgun_pump', null] },
    { equippedBloodlineId: 'unknown', unlockedBloodlineIds: ['unknown'] },
    { equippedPassiveItemIds: ['unknown', null], ownedPassiveItemIds: ['unknown'] },
    { safeBoxItemIds: ['item:unknown'] },
  ])('rejects invalid saves without touching current or stored progress, %j', invalid => {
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
    expect(world.getSnapshot().toasts.some(t => t.level === 'warning' && t.text.includes('已保留原档'))).toBe(true);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(corrupt);
    expect(world.importSaveJson(JSON.stringify({ ...createDefaultSave(), points: 3000 }))).toBe(true);
    expect(world.canPersistSave()).toBe(true);
    expect(world.hasExistingSave()).toBe(true);
    expect(new GameWorld({ storage }).save.points).toBe(3000);
  });

  it('replaces an incompatible save only on explicit reset', () => {
    const old = JSON.stringify({ ...createDefaultSave(), points: -100 });
    const storage = memoryStorage(old);
    const world = new GameWorld({ storage, seed: 42 });
    world.enterHub();
    world.commandBuyConsumable('med_spray');
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(old);
    expect(world.returnToTitle()).toBe(true);
    world.enterHub(true);
    expect(world.canPersistSave()).toBe(true);
    expect(world.getSnapshot().toasts).toEqual([]);
    expect(new GameWorld({ storage }).save).toEqual(world.save);
  });

  it('runs bound exchange commands against the latest import and persists only successful changes', () => {
    const storage = memoryStorage();
    const world = new GameWorld({ storage, seed: 42 });
    const { commandBuyWeapon, commandEquipWeapon, commandRepairTrauma } = world;
    const repairs: string[] = [];
    world.events.on('god_pillar', e => repairs.push(e.kind));
    world.enterHub();
    const save = { ...createDefaultSave('小满'), points: 3000, activeTraumas: ['fracture'] };
    expect(world.importSaveJson(JSON.stringify(save))).toBe(true);
    expect(commandBuyWeapon('shotgun_pump')).toBe(true);
    expect(commandEquipWeapon('shotgun_pump', 0)).toBe(true);
    expect(commandRepairTrauma('fracture')).toBe(true);
    const stored = storage.getItem(SAVE_STORAGE_KEY);
    expect(commandRepairTrauma('fracture')).toBe(false);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(stored);
    expect(repairs).toEqual(['repair']);
    expect(new GameWorld({ storage }).save).toEqual(world.save);
    expect(world.save.reincarnatorName).toBe('小满');
    expect(world.save.equippedWeaponIds[0]).toBe('shotgun_pump');
    expect(world.save.activeTraumas).toEqual([]);
  });

  it.each(['getItem', 'setItem'] as const)('keeps playing and exporting if %s fails', method => {
    const storage = memoryStorage();
    storage[method] = () => { throw new Error('Storage unavailable'); };
    const world = new GameWorld({ storage, seed: 11 });
    world.enterHub();
    world.startDungeon();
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
    world.startDungeon();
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
