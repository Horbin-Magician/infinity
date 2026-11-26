import type { RuleDef, TraumaState } from './schemas';

export const RULES: RuleDef[] = [
  {
    id: 'power_outage',
    name: '全面断电',
    shortLabel: '断电迷雾',
    severity: 'warning',
    description: '设施主电力瘫痪，视野高度依赖手电光锥与照明棒，黑暗中仅能依靠声波涟漪辨位。',
  },
  {
    id: 'acoustic_horde',
    name: '听觉尸潮',
    shortLabel: '声波警报',
    severity: 'danger',
    description: '大口径无消音枪声会引发大半径声波，吸引相邻房间的感染体蜂拥而来。按住 Shift 潜行可压低脚步声。',
  },
  {
    id: 'viral_air',
    name: '病毒空气',
    shortLabel: '生化污染',
    severity: 'danger',
    description: '滞留绿色污染区会累积【尸毒值】，满额后持续掉血并留下战后创伤【尸毒侵蚀】（T 病毒血统可免疫）。',
  },
  {
    id: 'weak_yang',
    name: '阳火微弱',
    shortLabel: '物理衰减 70%',
    severity: 'danger',
    description: '灵异系鬼怪对纯物理伤害拥有 70% 减免，必须搭配灵异法器、朱砂左轮、火焰或茅山附魔破防。',
  },
  {
    id: 'red_candle',
    name: '红烛规则',
    shortLabel: '铃响静止',
    severity: 'lethal',
    description: '阴风阵起、唢呐铃响灯暗期间（持续 4 秒），【切勿移动与开火】！违背规则将召来厉鬼瞬移重击并剧烈掉理智。',
  },
  {
    id: 'sanity_erosion',
    name: '理智侵蚀',
    shortLabel: '幻听畸变',
    severity: 'warning',
    description: '直视鬼怪或违背规则会降低理智值；低于 30% 时出现虚假幻听声波与视野扭曲。',
  },
  {
    id: 'gale_wind',
    name: '车顶狂风',
    shortLabel: '高速侧风',
    severity: 'warning',
    description: '列车正以时速 180 公里疾驰。踏入露天甲板与车顶连接区将承受强侧向狂风推力，务必留意站位。',
  },
  {
    id: 'rival_invasion',
    name: '敌对轮回者降临',
    shortLabel: '轮回团战',
    severity: 'lethal',
    description: '主神判定发生位面冲突：全副武装的敌对轮回者【孤狼·K】已降临争夺车头控制权，具备远程点射、翻滚与基因锁爆发！',
  },
];

export const TRAUMAS: TraumaState[] = [
  {
    id: 'fracture',
    name: '骨裂',
    repairCost: 200,
    penaltySummary: '移动速度 -15%',
  },
  {
    id: 'bio_infection',
    name: '尸毒侵蚀',
    repairCost: 300,
    penaltySummary: '最大生命值上限 -20%',
  },
  {
    id: 'yin_curse',
    name: '阴气缠身',
    repairCost: 350,
    penaltySummary: '初始理智上限 -25%',
  },
];
