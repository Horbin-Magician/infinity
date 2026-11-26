import type { PassiveItemDef } from './schemas';

export const PASSIVE_ITEMS: PassiveItemDef[] = [
  {
    id: 'occult_enchant_module',
    name: '灵能附魔模块',
    branch: 'occult',
    cost: { points: 1200, sideQuest: { rank: 'D', count: 1 } },
    effectTag: 'weapon_occult_35',
    summary: '所有武器攻击附带 35% 灵异伤害转化，普通热武器也能有效击穿鬼怪物理免疫。',
    description:
      '将符文微雕蚀刻在枪膛与刃脊上的跨体系核心插件。使物理/穿甲攻击中 35% 转化为灵异属性，是科技流攻略民俗副本的必备桥梁。',
  },
  {
    id: 'blood_capacitor',
    name: '血能电容',
    branch: 'bloodline',
    cost: { points: 1100, sideQuest: { rank: 'D', count: 1 } },
    effectTag: 'melee_shield_charge',
    summary: '近战命中回复 8 点临时光学护盾（上限 60），越战越硬。',
    description:
      '将基因血气脉冲导入科技护盾发生器。每次近战挥砍命中敌人，立即补充 8 点能量护盾并刷新 8 秒持续时间。',
  },
  {
    id: 'acoustic_suppressor',
    name: '纳米消音抑噪器',
    branch: 'tech',
    cost: { points: 700 },
    effectTag: 'noise_reduce_45',
    summary: '武器与脚步声波半径 -45%，潜行移动速度 +20%。',
    description:
      '采用相位抵消原理的高级消音套件，大幅压低枪声与脚步传播范围，显著降低在《深渊蜂巢》触发尸潮的概率。',
  },
  {
    id: 'adrenaline_overclock',
    name: '神经超频装置',
    branch: 'bloodline',
    cost: { points: 900 },
    effectTag: 'gene_overclock',
    summary: '基因锁潜能获取 +25%，基因锁反噬虚弱时间减半（8s → 4s）。',
    description:
      '植入颈椎的生物电超频模块，加速绝境潜能积累，并迅速中和开启基因锁后的肌肉撕裂与神经疲劳。',
  },
  {
    id: 'spirit_conduit',
    name: '玄铁聚灵阵盘',
    branch: 'occult',
    cost: { points: 1000, sideQuest: { rank: 'D', count: 1 } },
    effectTag: 'spirit_sanity_guard',
    summary: '灵力上限 +35，灵力自然回复 +3.5/s，理智侵蚀减缓 35%。',
    description:
      '随身佩戴的微型聚灵罗盘，即使未兑换茅山血统也能获得稳定灵力循环，并稳固心神抵御鬼域理智污染。',
  },
  {
    id: 'armor_pierce_core',
    name: '钨芯穿甲弹匣',
    branch: 'tech',
    cost: { points: 1400, sideQuest: { rank: 'D', count: 1 } },
    effectTag: 'boss_pierce_15',
    summary: '攻击无视目标 40% 物理/穿甲抗性，对精英与 Boss 额外增伤 15%。',
    description:
      '主神军火库特供贫铀钨芯弹药改造组件，专克【暴君·零号】重型外骨骼与全副武装的敌对轮回者。',
  },
];
