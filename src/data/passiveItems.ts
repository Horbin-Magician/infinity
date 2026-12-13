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
  {
    id: 'spring_shoes', name: '弹簧拖鞋', branch: 'neutral', cost: { points: 360 }, effectTag: 'roll_refund',
    summary: '每次闪避返还 9 体力。', description: '鞋底印着「严禁在走廊奔跑」。',
  },
  {
    id: 'second_heart', name: '第二心室', branch: 'bloodline', cost: { points: 650 }, effectTag: 'fast_recovery',
    summary: '体力自然恢复速度提高 50%。', description: '两颗心脏轮流值夜班，格挡和闪避期间仍会暂停恢复。',
  },
  {
    id: 'roll_call', name: '点名册', branch: 'neutral', cost: { points: 450 }, effectTag: 'stun_bonus',
    summary: '对定身或减速中的敌人增伤 35%。', description: '没喊「到」的，一律记旷课。',
  },
  {
    id: 'red_thread', name: '断命红线', branch: 'occult', cost: { points: 900 }, effectTag: 'last_stand',
    summary: '生命低于 40% 时伤害提高 40%。', description: '红线越短，命火越亮。',
  },
  {
    id: 'soul_jar', name: '萤火瓮', branch: 'occult', cost: { points: 550 }, effectTag: 'kill_spirit',
    summary: '每次击杀恢复 12 灵力和 4 理智。', description: '黑暗里偶有微光，像归家的萤火。',
  },
  {
    id: 'first_stamp', name: '首印朱批', branch: 'occult', cost: { points: 1050 }, effectTag: 'opening_crit',
    summary: '对满生命目标的首次伤害必定暴击。', description: '每个名字旁只留了一处盖章的位置。',
  },
  {
    id: 'thorn_coat', name: '刺猬雨衣', branch: 'bloodline', cost: { points: 850 }, effectTag: 'thorn_coat',
    summary: '受到敌人直接攻击并损失生命时，反击 28 点精神伤害。', description: '不反击飞弹和环境伤害。拥抱前请先脱下。',
  },
  {
    id: 'coupon_book', name: '过期优惠券', branch: 'neutral', cost: { points: 400 }, effectTag: 'box_bonus',
    summary: '每个补给箱额外获得 45 奖励点。', description: '有效期截止于世界末日。主神承认它还有效。',
  },
  {
    id: 'jade_guard', name: '回澜玉扣', branch: 'occult', cost: { points: 760 }, effectTag: 'parry_heal',
    summary: '精准弹反恢复 18 生命。', description: '近身招架与反射飞弹都能触发。',
  },
  {
    id: 'lucky_coin', name: '两面都是正面', branch: 'neutral', cost: { points: 950 }, effectTag: 'lucky_coin',
    summary: '每次暴击额外获得 3 奖励点。', description: '硬币落地前，主神已经开始记账。',
  },
  {
    id: 'broken_watch', name: '走快的怀表', branch: 'tech', cost: { points: 1250, sideQuest: { rank: 'D', count: 1 } }, effectTag: 'timepiece',
    summary: '奇术、血统技能与智者声呐的冷却缩短 25%。', description: '表盘上有十三个整点。',
  },
  {
    id: 'oven_mitts', name: '龙鳞隔热手套', branch: 'tech', cost: { points: 700 }, effectTag: 'flame_guard',
    summary: '自身火焰伤害提高 30%，受到的火焰伤害降低 40%。', description: '袖口绣着一份烤红薯食谱。',
  },
];
