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
    shortLabel: '物理衰减 70–75%',
    severity: 'danger',
    description: '纸人抵消 70% 物理伤害，新娘抵消 75%。门房朱砂炉能将本局 40% 物理与穿甲伤害转为灵异。',
  },
  {
    id: 'red_candle',
    name: '红烛规则',
    shortLabel: '烛灭静止',
    severity: 'lethal',
    description: '烛灭 4 秒内不要移动或挥击、开火。守约时敌人也会静止，烛火重燃恢复 12 点理智。违约将承受 45 点基础伤害，失去 20 点理智并留下阴气缠身。',
  },
  {
    id: 'sanity_erosion',
    name: '理智侵蚀',
    shortLabel: '幻听畸变',
    severity: 'warning',
    description: '踩入阴气区、近距离直视鬼怪或违背规则会降低理智。每枚镇魂钱减少 20% 环境与鬼怪侵蚀。理智低于 30 点时会产生幻听。',
  },
  {
    id: 'gale_wind',
    name: '车顶狂风',
    shortLabel: '甲板逆风',
    severity: 'warning',
    description: '甲板风区会将你推向西侧车尾。向东可闪避冲过逆风，向西可借风加速。',
  },
  {
    id: 'rival_invasion',
    name: '敌对轮回者降临',
    shortLabel: '轮回团战',
    severity: 'lethal',
    description: '决斗或夺回车头会引来孤狼 K。低于 45% 生命时他会开启基因锁。播出黑匣子的录音可以避开冲突。',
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
