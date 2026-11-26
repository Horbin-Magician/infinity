import type { PlayerState } from '../types';
import { createRng } from '../math/vec2';

export const ANOMALIES = [
  {
    id: 'still',
    name: '静默窗口',
    description: '位面暂时稳定。适合探索、收集情报与熟悉撤离路线。',
    hp: 1,
    ammo: 1,
    time: 1,
  },
  {
    id: 'bloom',
    name: '异质增生',
    description: '敌人生命 +20%。保持距离，优先集中火力。',
    hp: 1.2,
    ammo: 1,
    time: 1,
  },
  {
    id: 'scarcity',
    name: '补给断层',
    description: '补给箱弹药减半。近战武器将成为可靠后备。',
    hp: 1,
    ammo: 0.5,
    time: 1,
  },
  {
    id: 'collapse',
    name: '时间坍缩',
    description: '抹杀时限缩短 20%。规划路线，尽早撤离。',
    hp: 1,
    ammo: 1,
    time: 0.8,
  },
] as const;

export const AUGMENTS = [
  {
    id: 'power',
    name: '过载弹芯',
    description: '所有伤害 +18%。武器、近战与投掷物均生效。',
    symbol: '✦',
  },
  {
    id: 'vital',
    name: '再生组织',
    description: '生命上限 +30，立即恢复 45 点生命。',
    symbol: '✚',
  },
  {
    id: 'stride',
    name: '相位步伐',
    description: '移动速度 +12%，体力上限 +25 并回满。',
    symbol: '➤',
  },
  {
    id: 'feed',
    name: '快速供弹',
    description: '换弹速度 +25%，两把枪各补充两个弹匣。',
    symbol: '≋',
  },
  {
    id: 'mind',
    name: '心灵锚点',
    description: '理智与灵力回满，基因锁充能 +50%。',
    symbol: '◎',
  },
] as const;
export type AugmentId = (typeof AUGMENTS)[number]['id'];
export interface ExpeditionState {
  seed: number;
  anomalyIndex: number;
  augmentChoices: AugmentId[];
  augments: AugmentId[];
  milestones: number;
}

export function createExpedition(seed: number, firstRun: boolean): ExpeditionState {
  const rng = createRng(seed);
  return {
    seed,
    anomalyIndex: firstRun ? 0 : Math.floor(rng() * ANOMALIES.length),
    augmentChoices: [],
    augments: [],
    milestones: 0,
  };
}
export function offerAugments(expedition: ExpeditionState): void {
  const rng = createRng(expedition.seed + expedition.milestones * 137);
  const pool = AUGMENTS.map((a) => a.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  expedition.augmentChoices = pool.slice(0, 3);
}
export function applyAugment(
  player: PlayerState,
  expedition: ExpeditionState,
  id: AugmentId
): boolean {
  if (!expedition.augmentChoices.includes(id)) return false;
  if (id === 'power') player.runDamageMult += 0.18;
  if (id === 'vital') {
    player.maxHp += 30;
    player.hp = Math.min(player.maxHp, player.hp + 45);
  }
  if (id === 'stride') {
    player.runSpeedMult += 0.12;
    player.maxStamina += 25;
    player.stamina = player.maxStamina;
  }
  if (id === 'feed') player.runReloadMult *= 0.8;
  if (id === 'mind') {
    player.sanity = player.maxSanity;
    player.spirit = player.maxSpirit;
    player.geneCharge = Math.min(100, player.geneCharge + 50);
  }
  expedition.augments.push(id);
  expedition.augmentChoices = [];
  return true;
}
