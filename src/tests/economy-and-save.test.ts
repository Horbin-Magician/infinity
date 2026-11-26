import { describe, expect, it } from 'vitest';
import {
  buyBloodline,
  buyPassiveItem,
  buyConsumable,
  buyWeapon,
  equipPassiveItem,
  equipWeapon,
  getAvailableRankEquivalent,
  hireAdvisor,
  repairAllTraumas,
  spendSideQuestCurrency,
  storeConsumableToSafeBox,
  unlockGeneLockTier2,
  withdrawOrSellSafeBoxItem,
} from '@/core/systems/EconomySystem';
import { createDefaultSave, SAVE_STORAGE_KEY, SaveManager, type KeyValueStorage } from '@/core/save/SaveManager';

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
    // Buying auto-equips into an empty secondary slot.
    save.equippedWeaponIds[1] = null;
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

  it('migrates legacy equipment on load and import without losing inventory', () => {
    const storage = new MemoryStorage();
    const mgr = new SaveManager(storage);
    const { equippedPassiveItemIds, ownedPassiveItemIds, ...base } = createDefaultSave();
    const legacy = {
      ...base,
      points: 4321,
      ownedChipIds: ['occult_enchant_module', 'blood_capacitor'],
      equippedChipIds: ['occult_enchant_module', 'blood_capacitor'],
    };
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(legacy));
    const loaded = mgr.load();
    expect(loaded.points).toBe(4321);
    expect(loaded.ownedPassiveItemIds).toEqual(legacy.ownedChipIds);
    expect(loaded.equippedPassiveItemIds).toEqual(legacy.equippedChipIds);
    expect(loaded.equippedConsumables).toEqual(base.equippedConsumables);
    expect(mgr.importJson(JSON.stringify(legacy)).ok).toBe(true);
    const exported = JSON.parse(mgr.exportJson(mgr.load()));
    expect(exported.equippedPassiveItemIds).toEqual(legacy.equippedChipIds);
    expect(exported).not.toHaveProperty('equippedChipIds');
    expect(exported).not.toHaveProperty('ownedChipIds');

    // Current inventory wins when both old and new fields are present.
    const current = { ...legacy, equippedPassiveItemIds, ownedPassiveItemIds };
    expect(mgr.importJson(JSON.stringify(current)).ok).toBe(true);
    expect(mgr.load().equippedPassiveItemIds).toEqual([null, null]);
    expect(mgr.load().ownedPassiveItemIds).toEqual([]);
  });

  it('buys/equips passive items, hires advisor, unlocks Tier-2 Gene Lock, and operates SafeBox', () => {
    let save = createDefaultSave();
    save.points = 6000;
    save.sideQuests.C = 2;
    save.sideQuests.D = 2;

    const c1 = buyPassiveItem(save, 'occult_enchant_module');
    expect(c1.ok).toBe(true);
    expect(c1.save.equippedPassiveItemIds).toEqual(['occult_enchant_module', null]);

    const c2 = buyPassiveItem(c1.save, 'blood_capacitor');
    expect(c2.ok).toBe(true);
    expect(c2.save.equippedPassiveItemIds).toEqual(['occult_enchant_module', 'blood_capacitor']);

    const unequip = equipPassiveItem(c2.save, null, 0);
    expect(unequip.ok).toBe(true);
    expect(unequip.save.equippedPassiveItemIds).toEqual([null, 'blood_capacitor']);

    const adv = hireAdvisor(unequip.save);
    expect(adv.ok).toBe(true);
    expect(adv.save.advisorHired).toBe(true);

    const t2 = unlockGeneLockTier2(adv.save);
    expect(t2.ok).toBe(true);
    expect(t2.save.geneLockTier).toBe(2);

    // Store consumable from hotbar slot 0 into SafeBox and withdraw it back
    const stored = storeConsumableToSafeBox(t2.save, 0);
    expect(stored.ok).toBe(true);
    expect(stored.save.safeBoxItemIds).toContain('item:med_spray');
    expect(stored.save.equippedConsumables[0]?.count).toBe(1);

    const withdrawn = withdrawOrSellSafeBoxItem(stored.save, 0);
    expect(withdrawn.ok).toBe(true);
    expect(withdrawn.save.safeBoxItemIds.length).toBe(0);
    expect(withdrawn.save.equippedConsumables[0]?.count).toBe(2);

    // Pawn relic inside SafeBox for reward points
    const withRelic = { ...withdrawn.save, safeBoxItemIds: ['T-01 原液样本'] };
    const sold = withdrawOrSellSafeBoxItem(withRelic, 0);
    expect(sold.ok).toBe(true);
    expect(sold.save.points).toBe(withRelic.points + 450);
    expect(sold.save.safeBoxItemIds.length).toBe(0);
  });
});
