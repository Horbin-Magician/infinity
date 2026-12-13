import {
  BLOODLINE_MAP, TECHNIQUE_MAP, CONTRACTS,
  PASSIVE_ITEM_MAP,
  CONSUMABLE_MAP,
  SIDE_QUEST_RANKS,
  TRAUMA_MAP,
  WEAPON_MAP,
  type GodCost,
  type SaveDataV1,
  type SideQuestCurrency,
  type SideQuestRank,
  type TraumaId,
} from '@/data/index';

export const ADVISOR_HIRE_COST: GodCost = { points: 600 };
export const GENE_LOCK_TIER2_COST: GodCost = {
  points: 2500,
  sideQuest: { rank: 'C', count: 1 },
};
export const SAFE_BOX_CAPACITY = 4;

const RELIC_SELL_VALUES: Record<string, number> = {
  'T-01 原液样本': 450,
  '列车加密黑匣子': 600,
  '孤狼战利品芯片': 900,
};

export function trophyPrice(entry: string): number {
  return Object.hasOwn(RELIC_SELL_VALUES, entry) ? RELIC_SELL_VALUES[entry]! : 300;
}

const RANK_INDEX: Record<SideQuestRank, number> = {
  D: 0,
  C: 1,
  B: 2,
  A: 3,
  S: 4,
};

/**
 * Compute equivalent count of target rank available when higher ranks can be
 * broken down at 1 higher = 3 lower (e.g. 1 C = 3 D, 1 B = 9 D).
 */
export function getAvailableRankEquivalent(
  wallet: SideQuestCurrency,
  rank: SideQuestRank
): number {
  const targetIdx = RANK_INDEX[rank];
  let total = 0;
  for (let i = targetIdx; i < SIDE_QUEST_RANKS.length; i++) {
    const r = SIDE_QUEST_RANKS[i]!;
    total += wallet[r] * Math.pow(3, i - targetIdx);
  }
  return total;
}

/**
 * Spend `count` of `rank` from wallet, breaking down higher ranks if needed.
 * Returns a new SideQuestCurrency object or null if insufficient.
 */
export function spendSideQuestCurrency(
  wallet: SideQuestCurrency,
  rank: SideQuestRank,
  count: number
): SideQuestCurrency | null {
  if (count <= 0) return { ...wallet };
  if (getAvailableRankEquivalent(wallet, rank) < count) return null;

  const next: SideQuestCurrency = { ...wallet };
  const targetIdx = RANK_INDEX[rank];

  // Break down higher ranks step by step until next[rank] >= count
  while (next[rank] < count) {
    let broken = false;
    for (let i = targetIdx + 1; i < SIDE_QUEST_RANKS.length; i++) {
      const highRank = SIDE_QUEST_RANKS[i]!;
      const lowerRank = SIDE_QUEST_RANKS[i - 1]!;
      if (next[highRank] > 0) {
        next[highRank] -= 1;
        next[lowerRank] += 3;
        broken = true;
        break;
      }
    }
    if (!broken) return null;
  }

  next[rank] -= count;
  return next;
}

export function canAffordCost(save: SaveDataV1, cost: GodCost): boolean {
  if (save.points < cost.points) return false;
  if (cost.sideQuest) {
    const avail = getAvailableRankEquivalent(save.sideQuests, cost.sideQuest.rank);
    if (avail < cost.sideQuest.count) return false;
  }
  return true;
}

export function payCost(save: SaveDataV1, cost: GodCost): SaveDataV1 | null {
  if (!canAffordCost(save, cost)) return null;
  let nextSideQuests = { ...save.sideQuests };
  if (cost.sideQuest) {
    const spent = spendSideQuestCurrency(
      nextSideQuests,
      cost.sideQuest.rank,
      cost.sideQuest.count
    );
    if (!spent) return null;
    nextSideQuests = spent;
  }
  return {
    ...save,
    points: save.points - cost.points,
    sideQuests: nextSideQuests,
  };
}

export interface EconomyActionResult {
  ok: boolean;
  save: SaveDataV1;
  message: string;
}

export function chooseTechnique(save: SaveDataV1, id: string | null): EconomyActionResult {
  if (!id) return { ok: true, save: { ...save, equippedTechniqueId: null }, message: '已卸下奇术' };
  const def = TECHNIQUE_MAP.get(id);
  if (!def) return { ok: false, save, message: '未知奇术' };
  const owned = save.ownedTechniqueIds.includes(id);
  const paid = owned ? save : payCost(save, def.cost);
  if (!paid) return { ok: false, save, message: '奖励点或支线剧情不足' };
  return {
    ok: true,
    save: { ...paid, equippedTechniqueId: id, ownedTechniqueIds: owned ? paid.ownedTechniqueIds : [...paid.ownedTechniqueIds, id] },
    message: `已装备【${def.name}】，远征中按 C 施展`,
  };
}

export function signContract(save: SaveDataV1, id: string): EconomyActionResult {
  const def = CONTRACTS.find(c => c.id === id);
  if (!def || save.contracts.includes(def.id)) return { ok: false, save, message: '无法重复签约或服务不存在' };
  const paid = payCost(save, def.cost);
  if (!paid) return { ok: false, save, message: '奖励点不足' };
  return { ok: true, save: { ...paid, contracts: [...paid.contracts, def.id] }, message: `已签约【${def.name}】` };
}

export function buyBloodline(save: SaveDataV1, bloodlineId: string): EconomyActionResult {
  const def = BLOODLINE_MAP.get(bloodlineId);
  if (!def) return { ok: false, save, message: '未知强化' };
  if (save.unlockedBloodlineIds.includes(bloodlineId)) {
    return { ok: false, save, message: '已拥有该强化' };
  }
  const paid = payCost(save, def.cost);
  if (!paid) return { ok: false, save, message: '奖励点或支线剧情不足' };
  return {
    ok: true,
    save: {
      ...paid,
      unlockedBloodlineIds: [...paid.unlockedBloodlineIds, bloodlineId],
      equippedBloodlineId: bloodlineId,
    },
    message: `已兑换并注入【${def.name}】！`,
  };
}

export function equipBloodline(save: SaveDataV1, bloodlineId: string): EconomyActionResult {
  if (!save.unlockedBloodlineIds.includes(bloodlineId)) {
    return { ok: false, save, message: '尚未解锁该强化' };
  }
  const def = BLOODLINE_MAP.get(bloodlineId);
  return {
    ok: true,
    save: { ...save, equippedBloodlineId: bloodlineId },
    message: `已切换强化：${def?.name ?? bloodlineId}`,
  };
}

export function buyWeapon(save: SaveDataV1, weaponId: string): EconomyActionResult {
  const def = WEAPON_MAP.get(weaponId);
  if (!def) return { ok: false, save, message: '未知武器' };
  if (save.ownedWeaponIds.includes(weaponId)) {
    return { ok: false, save, message: '已拥有该武器' };
  }
  const paid = payCost(save, def.cost);
  if (!paid) return { ok: false, save, message: '奖励点或支线剧情不足' };
  const nextEquipped: [string, string | null] = [...paid.equippedWeaponIds];
  if (nextEquipped[1] === null) {
    nextEquipped[1] = weaponId;
  }
  return {
    ok: true,
    save: {
      ...paid,
      ownedWeaponIds: [...paid.ownedWeaponIds, weaponId],
      equippedWeaponIds: nextEquipped,
    },
    message: `已兑换武器【${def.name}】！`,
  };
}

export function equipWeapon(
  save: SaveDataV1,
  weaponId: string,
  slot: 0 | 1
): EconomyActionResult {
  if (!save.ownedWeaponIds.includes(weaponId)) {
    return { ok: false, save, message: '尚未拥有该武器' };
  }
  const next: [string, string | null] = [...save.equippedWeaponIds];
  if (slot === 0) {
    if (next[1] === weaponId) {
      next[1] = next[0];
    }
    next[0] = weaponId;
  } else {
    if (next[0] === weaponId) {
      if (next[1] !== null) {
        next[0] = next[1];
      }
    }
    next[1] = weaponId;
  }
  const def = WEAPON_MAP.get(weaponId);
  return {
    ok: true,
    save: { ...save, equippedWeaponIds: next },
    message: `已将【${def?.name ?? weaponId}】装备至${slot === 0 ? '主武器' : '副武器'}槽`,
  };
}

export function buyConsumable(save: SaveDataV1, consumableId: string): EconomyActionResult {
  const def = CONSUMABLE_MAP.get(consumableId);
  if (!def) return { ok: false, save, message: '未知道具' };

  const slots = save.equippedConsumables.map((s) => (s ? { ...s } : null)) as SaveDataV1['equippedConsumables'];

  // Try stacking into existing slot first
  let targetIdx = slots.findIndex((s) => s !== null && s.id === consumableId && s.count < def.maxStack);
  if (targetIdx === -1) {
    targetIdx = slots.findIndex((s) => s === null);
  }
  if (targetIdx === -1) {
    return { ok: false, save, message: '道具快捷栏已满或该物品已达堆叠上限' };
  }

  const paid = payCost(save, def.cost);
  if (!paid) return { ok: false, save, message: '奖励点或支线剧情不足' };

  const existing = slots[targetIdx];
  if (existing) {
    existing.count += 1;
  } else {
    slots[targetIdx] = { id: consumableId, count: 1 };
  }

  return {
    ok: true,
    save: {
      ...paid,
      equippedConsumables: slots,
    },
    message: `已采购【${def.name}】×1`,
  };
}

export function repairTrauma(save: SaveDataV1, traumaId: TraumaId): EconomyActionResult {
  if (!save.activeTraumas.includes(traumaId)) {
    return { ok: false, save, message: '无此战后创伤' };
  }
  const def = TRAUMA_MAP.get(traumaId);
  if (!def) return { ok: false, save, message: '未知创伤类型' };
  if (save.points < def.repairCost) {
    return { ok: false, save, message: `奖励点不足（需要 ${def.repairCost} 点）` };
  }
  return {
    ok: true,
    save: {
      ...save,
      points: save.points - def.repairCost,
      activeTraumas: save.activeTraumas.filter((t) => t !== traumaId),
    },
    message: `主神光柱降下，已彻底修复【${def.name}】！`,
  };
}

export function repairAllTraumas(save: SaveDataV1): EconomyActionResult {
  if (save.activeTraumas.length === 0) {
    return { ok: false, save, message: '肉身完好，无需主神修复' };
  }
  const totalCost = save.activeTraumas.reduce((sum, id) => sum + (TRAUMA_MAP.get(id)?.repairCost ?? 0), 0);
  if (save.points < totalCost) {
    return { ok: false, save, message: `奖励点不足（全身修复需 ${totalCost} 点）` };
  }
  return {
    ok: true,
    save: {
      ...save,
      points: save.points - totalCost,
      activeTraumas: [],
    },
    message: `主神全身光柱修复完成（消耗 ${totalCost} 奖励点）！`,
  };
}

export function buyPassiveItem(save: SaveDataV1, passiveItemId: string): EconomyActionResult {
  const def = PASSIVE_ITEM_MAP.get(passiveItemId);
  if (!def) return { ok: false, save, message: '未知常驻道具' };
  if (save.ownedPassiveItemIds.includes(passiveItemId)) {
    return { ok: false, save, message: '已拥有该常驻道具' };
  }
  const paid = payCost(save, def.cost);
  if (!paid) return { ok: false, save, message: '奖励点或支线剧情不足' };
  const nextEquipped: [string | null, string | null] = [...paid.equippedPassiveItemIds];
  if (nextEquipped[0] === null) nextEquipped[0] = passiveItemId;
  else if (nextEquipped[1] === null) nextEquipped[1] = passiveItemId;
  return {
    ok: true,
    save: {
      ...paid,
      ownedPassiveItemIds: [...paid.ownedPassiveItemIds, passiveItemId],
      equippedPassiveItemIds: nextEquipped,
    },
    message: `已兑换常驻道具【${def.name}】！`,
  };
}

export function equipPassiveItem(
  save: SaveDataV1,
  passiveItemId: string | null,
  slot: 0 | 1
): EconomyActionResult {
  if (passiveItemId !== null && !save.ownedPassiveItemIds.includes(passiveItemId)) {
    return { ok: false, save, message: '尚未拥有该常驻道具' };
  }
  const next: [string | null, string | null] = [...save.equippedPassiveItemIds];
  const otherSlot = slot === 0 ? 1 : 0;
  if (passiveItemId !== null && next[otherSlot] === passiveItemId) {
    next[otherSlot] = next[slot];
  }
  next[slot] = passiveItemId;
  const def = passiveItemId ? PASSIVE_ITEM_MAP.get(passiveItemId) : null;
  return {
    ok: true,
    save: { ...save, equippedPassiveItemIds: next },
    message: def
      ? `已将【${def.name}】载入道具槽 #${slot + 1}`
      : `已卸下道具槽 #${slot + 1} 插件`,
  };
}

export function hireAdvisor(save: SaveDataV1): EconomyActionResult {
  if (save.advisorHired) {
    return { ok: false, save, message: '已签约后方智者通讯频道' };
  }
  const paid = payCost(save, ADVISOR_HIRE_COST);
  if (!paid) return { ok: false, save, message: `奖励点不足（需 ${ADVISOR_HIRE_COST.points} 点）` };
  return {
    ok: true,
    save: { ...paid, advisorHired: true },
    message: '已雇佣后方智者！局内可按 [E] 发动【声呐脉冲扫描】探测隐匿敌人与目标。',
  };
}

export function unlockGeneLockTier2(save: SaveDataV1): EconomyActionResult {
  if (save.geneLockTier >= 2) {
    return { ok: false, save, message: '已开启二阶基因锁潜能上限' };
  }
  const paid = payCost(save, GENE_LOCK_TIER2_COST);
  if (!paid) {
    return { ok: false, save, message: '需要 2500 奖励点 + 1×C 级支线剧情以解开二阶基因锁' };
  }
  return {
    ok: true,
    save: { ...paid, geneLockTier: 2 },
    message: '【二阶基因锁】已解锁！持续 8 秒、肉体硬化减伤 40% 且附带绝境锁血！',
  };
}

export function storeConsumableToSafeBox(
  save: SaveDataV1,
  slotIndex: 0 | 1 | 2 | 3
): EconomyActionResult {
  const slot = save.equippedConsumables[slotIndex];
  if (!slot || slot.count <= 0) {
    return { ok: false, save, message: '该道具快捷栏为空' };
  }
  if (save.safeBoxItemIds.length >= SAFE_BOX_CAPACITY) {
    return { ok: false, save, message: `主神储物戒已满（上限 ${SAFE_BOX_CAPACITY} 格）` };
  }
  const def = CONSUMABLE_MAP.get(slot.id);
  const nextConsumables = save.equippedConsumables.map((s) =>
    s ? { ...s } : null
  ) as SaveDataV1['equippedConsumables'];
  const target = nextConsumables[slotIndex]!;
  target.count -= 1;
  if (target.count <= 0) nextConsumables[slotIndex] = null;

  return {
    ok: true,
    save: {
      ...save,
      equippedConsumables: nextConsumables,
      safeBoxItemIds: [...save.safeBoxItemIds, `item:${slot.id}`],
    },
    message: `已将【${def?.name ?? slot.id}】存入主神储物戒（死亡不掉落）`,
  };
}

export function withdrawOrSellSafeBoxItem(
  save: SaveDataV1,
  safeBoxIndex: number
): EconomyActionResult {
  const entry = save.safeBoxItemIds[safeBoxIndex];
  if (!entry) return { ok: false, save, message: '该储物格为空' };

  const nextSafeBox = save.safeBoxItemIds.filter((_, idx) => idx !== safeBoxIndex);

  if (entry.startsWith('item:')) {
    const consumableId = entry.slice(5);
    const def = CONSUMABLE_MAP.get(consumableId);
    if (!def) {
      return { ok: false, save, message: '未知储物戒物品' };
    }
    const slots = save.equippedConsumables.map((s) =>
      s ? { ...s } : null
    ) as SaveDataV1['equippedConsumables'];
    let targetIdx = slots.findIndex(
      (s) => s !== null && s.id === consumableId && s.count < def.maxStack
    );
    if (targetIdx === -1) {
      targetIdx = slots.findIndex((s) => s === null);
    }
    if (targetIdx === -1) {
      return { ok: false, save, message: '道具快捷栏已满，无法取出' };
    }
    const existing = slots[targetIdx];
    if (existing) existing.count += 1;
    else slots[targetIdx] = { id: consumableId, count: 1 };

    return {
      ok: true,
      save: {
        ...save,
        equippedConsumables: slots,
        safeBoxItemIds: nextSafeBox,
      },
      message: `已从储物戒取出【${def.name}】至快捷栏`,
    };
  }

  // Relic / Trophy -> pawn to Main God for points
  const value = trophyPrice(entry);
  return {
    ok: true,
    save: {
      ...save,
      points: save.points + value,
      safeBoxItemIds: nextSafeBox,
    },
    message: `已向主神典当【${entry}】，获得 +${value} 奖励点！`,
  };
}

export function addSideQuests(
  base: SideQuestCurrency,
  rank: SideQuestRank,
  count: number
): SideQuestCurrency {
  return {
    ...base,
    [rank]: base[rank] + count,
  };
}

export function mergeSideQuests(
  a: SideQuestCurrency,
  b: SideQuestCurrency
): SideQuestCurrency {
  return {
    D: a.D + b.D,
    C: a.C + b.C,
    B: a.B + b.B,
    A: a.A + b.A,
    S: a.S + b.S,
  };
}
