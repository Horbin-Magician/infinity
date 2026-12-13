import { z } from 'zod';
import { GodCostSchema, SystemBranchSchema } from './schemas';

const TechniqueSchema = z.object({
  id: z.enum(['recess', 'spring_wind', 'recall', 'mirror', 'gale', 'night_watch', 'vortex', 'borrow_time']),
  name: z.string(), branch: SystemBranchSchema, cost: GodCostSchema,
  cooldown: z.number().positive(), description: z.string(),
});
export type Technique = z.infer<typeof TechniqueSchema>;

export const TECHNIQUES: readonly Technique[] = TechniqueSchema.array().parse([
  { id: 'recess', name: '下课铃', branch: 'neutral', cost: { points: 280 }, cooldown: 19,
    description: '铃响了，谁动谁留堂。打断并定住身边 4 米内的敌人 2 秒，首领减半。' },
  { id: 'spring_wind', name: '回春诀', branch: 'occult', cost: { points: 480 }, cooldown: 28,
    description: '消耗 20 灵力，恢复 35 生命并清除 30 点尸毒。' },
  { id: 'recall', name: '倒带', branch: 'tech', cost: { points: 700 }, cooldown: 16,
    description: '首次按下留下坐标，8 秒内再按返回原处并获得 0.8 秒无敌。需与坐标直线相通，雷达以紫圈标记。' },
  { id: 'mirror', name: '镜花返照', branch: 'occult', cost: { points: 800 }, cooldown: 12,
    description: '将 8 米内的敌方飞弹原路送回。每反射一枚获得 15 点护盾，最多 75 点，持续 8 秒。' },
  { id: 'gale', name: '踏风', branch: 'bloodline', cost: { points: 650 }, cooldown: 16,
    description: '立刻重置闪避冷却、回满体力，接下来 5 秒移速提高 35%。' },
  { id: 'night_watch', name: '巡夜灯', branch: 'occult', cost: { points: 850 }, cooldown: 20,
    description: '原地放下一盏照亮 10 米的灯，持续 12 秒。点灯时恢复 25 点理智和灵力。' },
  { id: 'vortex', name: '袖里乾坤', branch: 'occult', cost: { points: 1250, sideQuest: { rank: 'D', count: 1 } }, cooldown: 17,
    description: '将准星附近 5 米内的非首领拉向中心，最多拉动 3 米。范围内所有敌人减速 4 秒。施法距离 8 米。' },
  { id: 'borrow_time', name: '借一秒', branch: 'tech', cost: { points: 1700, sideQuest: { rank: 'D', count: 1 } }, cooldown: 30,
    description: '支付 25 点基因锁潜能，让世界以四分之一速度运行 3 秒。无法与基因锁爆发叠加。' },
]);
export const TECHNIQUE_MAP: ReadonlyMap<string, Technique> = new Map(TECHNIQUES.map(t => [t.id, t]));

export const CONTRACTS = [
  { id: 'courier', name: '战地邮差', cost: { points: 950 }, description: '每次出征送来一封家书。开局获得 45 点护盾，持续 45 秒。' },
  { id: 'canteen', name: '流动食堂', cost: { points: 1200 }, description: '每个补给箱多放一份热饭。开箱时额外恢复 15 生命与 10 理智。' },
] as const;
