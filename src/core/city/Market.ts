import { getConsumable, getWeapon } from '@/data';
import type { ShopKind } from '@/data/dungeons/city';
import type { PlayerState } from '../types';

export const SHOP_NAMES: Record<ShopKind, string> = {
  clinic: '药房', grocer: '杂货铺', garage: '修理行', diner: '食堂', radio: '电器行', outfit: '劳保店',
};

export interface Wallet {
  tickets: number;
  breaker: boolean;
  amplifier: boolean;
  vest: boolean;
  boots: boolean;
}

export type Goods = {
  name: string;
  detail: string;
  price: number;
  stock: number;
  // Returning a reason cancels the exchange and leaves both parties unchanged.
  grant: (p: PlayerState, wallet: Wallet) => string | void;
};

export function grantItem(p: PlayerState, id: string) {
  const def = getConsumable(id);
  const stack = p.consumables.find(s => s?.id === id && s.count < def.maxStack);
  if (stack) { stack.count++; return; }
  const free = p.consumables.findIndex(s => !s);
  if (free < 0) return '快捷栏已满';
  p.consumables[free] = { id, count: 1 };
}

export function resupply(p: PlayerState, amount: number) {
  let supplied = false;
  for (const w of p.weapons) {
    if (!w || !getWeapon(w.weaponId).magazineSize) continue;
    w.reserveAmmo += amount;
    supplied = true;
  }
  return supplied;
}

function item(id: string, price: number, stock: number, detail: string): Goods {
  return { name: getConsumable(id).name, price, stock, detail, grant: p => grantItem(p, id) };
}
function ammo(amount: number, price: number): Goods {
  return { name: '补给盒', detail: '每件枪械备用弹药 +' + amount, price, stock: 4,
    grant: p => resupply(p, amount) ? undefined : '未装备枪械' };
}

const SHOP_STOCK: Record<ShopKind, Goods[]> = {
  clinic: [
    { name: '门诊包扎', detail: '立即恢复 50 生命', price: 4, stock: 3, grant(p) {
      if (p.hp >= p.maxHp) return '生命已满';
      p.hp = Math.min(p.maxHp, p.hp + 50);
    } },
    item('med_spray', 8, 2, '装入快捷栏，恢复 60 生命'),
    item('antidote', 4, 2, '装入快捷栏，清空尸毒'),
  ],
  grocer: [
    ammo(24, 5),
    item('flare_stick', 3, 3, '装入快捷栏，照亮暗处 25 秒'),
    item('med_spray', 9, 2, '装入快捷栏，恢复 60 生命'),
  ],
  garage: [
    { name: '液压套件', detail: '本局对建筑造成双倍伤害', price: 14, stock: 1, grant(_, w) {
      if (w.breaker) return '已安装';
      w.breaker = true;
    } },
    ammo(48, 8),
    item('frag_grenade', 9, 2, '装入快捷栏，范围破坏'),
  ],
  diner: [
    { name: '姜汤', detail: '生命 +25，灵力 +30', price: 3, stock: 4, grant(p) {
      if (p.hp >= p.maxHp && p.spirit >= p.maxSpirit) return '生命和灵力已满';
      p.hp = Math.min(p.maxHp, p.hp + 25);
      p.spirit = Math.min(p.maxSpirit, p.spirit + 30);
    } },
    { name: '冰咖啡', detail: '加速奔跑 60 秒', price: 6, stock: 3, grant(p) { p.hasteTimer += 60; } },
    item('dew', 3, 3, '装入快捷栏，恢复 50 灵力'),
  ],
  radio: [
    { name: '调谐器', detail: '本局收听和守频速度 +35%', price: 14, stock: 1, grant(_, w) {
      if (w.amplifier) return '已安装';
      w.amplifier = true;
    } },
    { name: '热感应镜', detail: '透视附近敌人 45 秒', price: 6, stock: 3, grant(p) { p.eyeOfHeavenTimer += 45; } },
    item('seal_talisman', 8, 2, '装入快捷栏，定住附近敌人'),
  ],
  outfit: [
    { name: '加厚背心', detail: '本局生命上限和当前生命 +25', price: 16, stock: 1, grant(p, w) {
      if (w.vest) return '已穿戴';
      w.vest = true;
      p.maxHp += 25;
      p.hp += 25;
    } },
    { name: '登山靴', detail: '本局体力上限 +30', price: 12, stock: 1, grant(p, w) {
      if (w.boots) return '已穿戴';
      w.boots = true;
      p.maxStamina += 30;
      p.stamina += 30;
    } },
    item('energy_shield', 10, 2, '装入快捷栏，护盾 +100，持续 12 秒'),
  ],
};

export function stockShop(kind: ShopKind) {
  return SHOP_STOCK[kind].map(g => ({ ...g }));
}
