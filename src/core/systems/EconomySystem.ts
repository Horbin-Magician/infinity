import {
  BLOODLINE_MAP,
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

export function buyBloodline(save: SaveDataV1, bloodlineId: string): EconomyActionResult {
  const def = BLOODLINE_MAP.get(bloodlineId);
  if (!def) return { ok: false, save, message: '未知血统' };
  if (save.unlockedBloodlineIds.includes(bloodlineId)) {
    return { ok: false, save, message: '已拥有该血统' };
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
    return { ok: false, save, message: '尚未解锁该血统' };
  }
  const def = BLOODLINE_MAP.get(bloodlineId);
  return {
    ok: true,
    save: { ...save, equippedBloodlineId: bloodlineId },
    message: `已切换血统：${def?.name ?? bloodlineId}`,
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
  if (!def) return { ok: false, save, message: '未知消耗品' };

  const slots = save.equippedConsumables.map((s) => (s ? { ...s } : null)) as SaveDataV1['equippedConsumables'];

  // Try stacking into existing slot first
  let targetIdx = slots.findIndex((s) => s !== null && s.id === consumableId && s.count < def.maxStack);
  if (targetIdx === -1) {
    targetIdx = slots.findIndex((s) => s === null);
  }
  if (targetIdx === -1) {
    return { ok: false, save, message: '底牌快捷栏已满或该物品已达堆叠上限' };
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
