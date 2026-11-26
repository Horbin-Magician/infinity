import { describe, expect, it } from 'vitest';
import {
  buyBloodline,
  buyConsumable,
  buyWeapon,
  equipWeapon,
  getAvailableRankEquivalent,
  repairAllTraumas,
  spendSideQuestCurrency,
} from '@/core/systems/EconomySystem';
import { createDefaultSave, SaveManager, type KeyValueStorage } from '@/core/save/SaveManager';

class MemoryStorage implements KeyValueStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

describe('Economy & Dual Currency System', () => {
  it('breaks down higher-rank side quests into lower ranks (1 C = 3 D)', () => {
    const wallet = { D: 0, C: 1, B: 0, A: 0, S: 0 };
    expect(getAvailableRankEquivalent(wallet, 'D')).toBe(3);

    const after = spendSideQuestCurrency(wallet, 'D', 1);
    expect(after).toEqual({ D: 2, C: 0, B: 0, A: 0, S: 0 });

    const insufficient = spendSideQuestCurrency(after!, 'C', 1);
    expect(insufficient).toBeNull();
  });

  it('allows buying bloodline with broken-down C-rank side quest and equips it', () => {
    let save = createDefaultSave();
    save.points = 1500;
    save.sideQuests.C = 1;

    // t_virus_basic costs 1000 points + 1xD
    const res = buyBloodline(save, 't_virus_basic');
    expect(res.ok).toBe(true);
    expect(res.save.points).toBe(500);
    expect(res.save.sideQuests.C).toBe(0);
    expect(res.save.sideQuests.D).toBe(2);
    expect(res.save.equippedBloodlineId).toBe('t_virus_basic');
  });

  it('buys weapons, swaps slots, stocks consumables, and repairs traumas', () => {
    let save = createDefaultSave();
    save.points = 2000;
    save.activeTraumas = ['fracture', 'bio_infection'];

    const wRes = buyWeapon(save, 'shotgun_pump');
    expect(wRes.ok).toBe(true);
    expect(wRes.save.equippedWeaponIds).toEqual(['pistol_9mm', 'shotgun_pump']);

    const swapRes = equipWeapon(wRes.save, 'shotgun_pump', 0);
    expect(swapRes.ok).toBe(true);
    expect(swapRes.save.equippedWeaponIds).toEqual(['shotgun_pump', 'pistol_9mm']);

    const cRes = buyConsumable(swapRes.save, 'med_spray');
    expect(cRes.ok).toBe(true);
    expect(cRes.save.equippedConsumables[0]?.count).toBe(3);

    const repairRes = repairAllTraumas(cRes.save);
    expect(repairRes.ok).toBe(true);
    expect(repairRes.save.activeTraumas).toEqual([]);
  });

  it('persists, exports, and validates SaveDataV1 via SaveManager', () => {
    const storage = new MemoryStorage();
    const mgr = new SaveManager(storage);
    expect(mgr.hasSave()).toBe(false);

    const initial = createDefaultSave('测试轮回者');
    initial.points = 1234;
    mgr.save(initial);

    expect(mgr.hasSave()).toBe(true);
    const loaded = mgr.load();
    expect(loaded.reincarnatorName).toBe('测试轮回者');
    expect(loaded.points).toBe(1234);

    const exported = mgr.exportJson(loaded);
    const badImport = mgr.importJson('{"invalid": true}');
    expect(badImport.ok).toBe(false);

    const goodImport = mgr.importJson(exported);
    expect(goodImport.ok).toBe(true);
  });
});
