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

export interface ExpeditionState {
  seed: number;
  anomalyIndex: number;
}

export function createExpedition(seed: number, firstRun: boolean): ExpeditionState {
  const rng = createRng(seed);
  return {
    seed,
    anomalyIndex: firstRun ? 0 : Math.floor(rng() * ANOMALIES.length),
  };
}
