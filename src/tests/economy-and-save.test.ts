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
import { createDefaultSave, SAVE_STORAGE_KEY, SaveManager } from '@/core/save/SaveManager';
import { memoryStorage } from './memoryStorage';

describe('Economy & Dual Currency System', () => {
  it('fills a partial stack first and refuses purchases and withdrawals when the last slot fills', () => {
    const save = createDefaultSave();
    save.equippedConsumables = [null, { id: 'med_spray', count: 2 }, { id: 'dew', count: 1 }, { id: 'duck', count: 1 }];
    save.safeBoxItemIds = ['item:med_spray', 'item:antidote'];
    const purchase = buyConsumable(save, 'med_spray');
    expect(purchase.ok).toBe(true);
    expect(purchase.save.equippedConsumables[0]).toBeNull();
    expect(purchase.save.equippedConsumables[1]?.count).toBe(3);
    expect(save.equippedConsumables[1]?.count).toBe(2);
    const full = withdrawOrSellSafeBoxItem(purchase.save, 0);
    expect(full.ok).toBe(true);
    expect(full.save.equippedConsumables[0]).toEqual({ id: 'med_spray', count: 1 });
    expect(buyConsumable(full.save, 'antidote')).toMatchObject({ ok: false, save: full.save });
    expect(withdrawOrSellSafeBoxItem(full.save, 0)).toMatchObject({ ok: false, save: full.save });
    expect(full.save.safeBoxItemIds).toEqual(['item:antidote']);
  });

  it('breaks down higher-rank side quests into lower ranks (1 C = 3 D)', () => {
    const wallet = { D: 0, C: 1, B: 0, A: 0, S: 0 };
    expect(getAvailableRankEquivalent(wallet, 'D')).toBe(3);

    const after = spendSideQuestCurrency(wallet, 'D', 1);
    expect(after).toEqual({ D: 2, C: 0, B: 0, A: 0, S: 0 });

    const insufficient = spendSideQuestCurrency(after!, 'C', 1);
    expect(insufficient).toBeNull();
  });

  it('preserves exact change across multiple ranks and leaves the original wallet untouched', () => {
    const wallet = Object.freeze({ D: 2, C: 1, B: 0, A: 0, S: 2 });
    expect(spendSideQuestCurrency(wallet, 'D', 13)).toEqual({ D: 1, C: 0, B: 2, A: 2, S: 1 });
    expect(spendSideQuestCurrency(wallet, 'C', 55)).toEqual({ D: 2, C: 0, B: 0, A: 0, S: 0 });
    expect(spendSideQuestCurrency(wallet, 'C', 56)).toBeNull();
    expect(getAvailableRankEquivalent(wallet, 'D')).toBe(167);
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
    const storage = memoryStorage();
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

  it('protects unsupported inventory files against automatic overwrite', () => {
    const raw = JSON.stringify({
      ...createDefaultSave(), points: 4321,
      equippedPassiveItemIds: undefined, ownedPassiveItemIds: undefined,
      ownedChipIds: ['blood_capacitor'], equippedChipIds: ['blood_capacitor', null],
    });
    const storage = memoryStorage(raw);
    const mgr = new SaveManager(storage);
    const temporary = mgr.load();
    expect(mgr.canPersist()).toBe(false);
    expect(mgr.importJson(raw).ok).toBe(false);
    mgr.save(temporary);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(raw);
    expect(mgr.importJson(mgr.exportJson(temporary)).ok).toBe(true);
    expect(mgr.canPersist()).toBe(true);
    expect(mgr.load().equippedPassiveItemIds).toEqual([null, null]);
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
