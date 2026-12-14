# 《无限》数据结构规范与首发内容数值表

> 当前版本的兑换清单、奇术与配装见[主神兑换手册](10-LOADOUTS.md)。三关地图、路线和敌人数值见[三关路线与整备指南](11-ROUTES.md)。以下保留首发设计，实际数值以 `src/data/` 为准。

> 当前结构见[内容与存档校验](../src/data/schemas.ts)。支线报酬在位面的任务定义中维护，敌人只提供击杀点数。道具按效果校验作用范围和持续时间。

---

## 1. 核心类型与枚举规范（TypeScript Blueprint）

```ts
// 体系分类
export type SystemBranch = 'tech' | 'bloodline' | 'occult' | 'neutral';

// 伤害类型（驱动副本克制与跨体系构筑）
export type DamageType = 'physical' | 'piercing' | 'fire' | 'occult' | 'mental';

// 支线剧情等级（硬通货）
export type SideQuestRank = 'D' | 'C' | 'B' | 'A' | 'S';

// 支线剧情库存（1 C = 3 D, 1 B = 3 C ... 支持向下拆解）
export type SideQuestCurrency = Record<SideQuestRank, number>;

// 价格定义（主神双货币）
export interface GodCost {
  points: number;
  sideQuest?: {
    rank: SideQuestRank;
    count: number;
  };
}

// 血统定义
export interface BloodlineDef {
  id: string;
  name: string;
  branch: SystemBranch;
  tier: 0 | 1 | 2 | 3;
  cost: GodCost;
  maxHpBonus: number;
  moveSpeedMult: number;
  maxSanityBonus: number;
  maxSpiritBonus: number;
  dashOverride?: 'roll' | 'blood_mist' | 'spirit_step';
  passiveEffects: EffectTag[];
  activeSkillId?: string;
  description: string;
}

// 武器定义
export interface WeaponDef {
  id: string;
  name: string;
  branch: SystemBranch;
  slotType: 'ranged' | 'melee' | 'talisman';
  damageType: DamageType;
  baseDamage: number;
  fireRate: number;         // 次/秒
  range: number;            // 米
  magazineSize: number;     // 0 表示近战/消耗灵力
  reloadTime: number;       // 秒
  spiritCost?: number;      // 神秘学武器每次攻击灵力消耗
  noiseRadius: number;      // 触发声波吸引的半径（米）
  spreadDeg: number;        // 散布角度
  cost: GodCost;
  specialTags: string[];
}

// 底牌消耗品定义
export interface ConsumableDef {
  id: string;
  name: string;
  branch: SystemBranch;
  maxStack: number;
  cost: GodCost;
  useTime: number;          // 0 表示瞬发
  effectType: 'heal' | 'grenade' | 'flare' | 'seal_ghost' | 'substitute_death' | 'shield';
  effectValue: number;
  description: string;
}

// 怪物定义
export interface EnemyDef {
  id: string;
  name: string;
  faction: 'bio' | 'occult' | 'rival_reincarnator';
  tier: 'normal' | 'elite' | 'boss';
  maxHp: number;
  moveSpeed: number;
  contactDamage: number;
  damageType: DamageType;
  resistances: Partial<Record<DamageType, number>>; // 例如 physical: 0.7 表示减伤 70%
  hearingRadius: number;
  visionRadius: number;
  rewardPoints: number;
  dropSideQuest?: { rank: SideQuestRank; count: number };
  aiBehavior: 'shambler' | 'stalker' | 'tyrant' | 'phantom' | 'bride_boss';
}

// 战后持久创伤（需回主神空间修复）
export interface TraumaState {
  id: 'fracture' | 'bio_infection' | 'yin_curse';
  name: string;
  repairCost: number;
  penaltySummary: string;
}
```

---

## 2. 伤害类型与抗性矩阵

跨体系配装的核心驱动力：**没有一把武器能通吃所有副本**。

| 伤害类型 | 典型来源 | 对生化怪物 | 对装甲/精英 | 对民俗鬼怪 | 备注 |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **物理 (`physical`)** | 普通枪械、消防斧 | `100%` | `60%` | **`30%`** | 灵异副本大幅衰减，倒逼玩家附魔或换体系 |
| **穿甲 (`piercing`)** | 穿甲弹、高频震动刀 | `100%` | **`125%`** | `40%` | 专克暴君、机甲与重甲敌对轮回者 |
| **火焰 (`fire`)** | 燃烧瓶、火符、燃烧弹 | **`130%`** | `85%` | **`120%`** | 万金油破局属性，兼顾持续灼烧与短暂照明 |
| **灵异 (`occult`)** | 桃木剑、朱砂左轮、镇魂符 | `90%` | `80%` | **`150%`** | 击杀鬼怪、破除灵异护盾的刚需 |
| **精神 (`mental`)** | 诡异低语、特殊法器 | `50%` | `100%` | `110%` | 无视物理护甲，对人类/轮回者有奇效 |

---

## 3. 首发内容清单（Phase 1 + Phase 2）

### 3.1 首发血统表（4 种）

| ID | 名称 | 体系 | 兑换价格 | 属性加成 | 核心机制 / 质变能力 | 实装阶段 |
| :--- | :--- | :---: | :--- | :--- | :--- | :---: |
| `mortal` | 凡人轮回者 | 中立 | 免费（初始） | HP 100 / 移速 1.0x | 无被动，主神空间初始肉身，翻滚消耗常规体力 | Phase 1 |
| `t_virus_basic` | 初级 T 病毒强化 | 基因 | 1000 点 + 1×D | HP +40 / 移速 1.18x | 免疫【尸毒】累积；近战伤害 +25%；基因锁充能速度 +20% | Phase 1 |
| `vampire_fledgling` | 血族初拥 | 基因 | 2200 点 + 1×C | HP +20 / 移速 1.15x | 位移替换为【血雾瞬移】（可短暂穿怪并无敌）；近战与近距攻击附带 12% 吸血；火焰伤害承受 +25% | Phase 2 |
| `maoshan_initiate` | 茅山散修根基 | 民俗 | 1800 点 + 1×C | 灵力 +80 / 理智 +30 | 解锁灵力自然回复；所有热武器自动附带 20% 灵异转化伤害；主动技【天眼通】短暂透视视野外鬼怪 | Phase 2 |

### 3.2 首发武器表（6 把）

| ID | 名称 | 体系 | 伤害类型 | 单次伤害 | 射速/攻速 | 弹匣/消耗 | 声波半径 | 价格 | 特点 | 阶段 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :---: |
| `pistol_9mm` | 9mm 战术手枪 | 科技 | `physical` | 22 | 3.5/s | 12 发 | 10m | 初始免费 | 精准、换弹快、稳健副手 | P1 |
| `shotgun_pump` | 泵动霰弹枪 | 科技 | `physical` | 14×6 弹丸 | 1.1/s | 6 发 | 18m | 800 点 | 近距高爆发+强击退，但枪声极大易引尸潮 | P1 |
| `fire_axe` | 消防破门斧 | 中立 | `physical` | 48 | 1.2/s | 无 | 3m | 400 点 | 无声清怪、大弧度顺劈、附带破门效率 | P1 |
| `vibro_blade` | 高频震动刀 | 科技 | `piercing` | 62 | 1.8/s | 耗电池 | 4m | 1600 点 + 1×D | 专切暴君重甲，可短按右键弹反普通投射物 | P2 |
| `cinnabar_revolver` | 朱砂附魔左轮 | 科技+民俗 | `occult` | 46 | 2.0/s | 6 发 | 12m | 1500 点 + 1×D | 跨体系代表武器，对鬼怪造成 150% 灵异暴击 | P2 |
| `peachwood_sword` | 百年桃木镇魂剑 | 民俗 | `occult` | 54 | 1.6/s | 耗 8 灵力 | 2m | 2000 点 + 1×C | 挥砍释放短距剑气，命中鬼怪附带 1.5 秒减速 | P2 |

### 3.3 首发底牌消耗品表（6 种）

| ID | 名称 | 体系 | 价格 | 堆叠上限 | 核心效果 | 阶段 |
| :--- | :--- | :---: | :--- | :---: | :--- | :---: |
| `med_spray` | 强效止血喷雾 | 科技 | 150 点 | 3 | 1.2 秒使用，回复 60 HP 并清除流血 | P1 |
| `frag_grenade` | 高爆破片手雷 | 科技 | 200 点 | 3 | 投掷 1.5 秒引爆，3.5m 半径造成 140 火焰+穿甲混合伤害 | P1 |
| `flare_stick` | 强光照明棒 | 科技 | 80 点 | 4 | 投掷后照亮 8m 半径持续 25 秒，临时解除区域战争迷雾 | P1 |
| `seal_talisman` | 镇魂定身符 | 民俗 | 220 点 | 4 | 瞬发投掷，对命中的灵异/生化目标定身 3.5 秒并打断蓄力 | P2 |
| `paper_substitute` | 替死纸人 | 民俗 | 600 点 + 1×D | 1 | **被动保命底牌**：受到致命伤或触发即死规则杀时自动碎裂，免除本次伤害并无敌 2 秒 | P2 |
| `energy_shield` | 一次性光学护盾 | 科技 | 350 点 | 2 | 瞬发获得 100 点临时能量护盾，持续 12 秒 | P2 |

### 3.4 首发敌人数值基准（5 种）

| ID | 名称 | 所属副本 | 品级 | HP | 移速 | 伤害 | 关键抗性 | 击杀奖励 | 行为特征 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| `zombie_normal` | 感染研究员 | 深渊蜂巢 | 普通 | 75 | 2.6 | 15 (`physical`) | 弱火 (`-30%`) | 35 点 | 平时游荡，听到枪声或看到手电光后直线扑咬 |
| `zombie_stalker` | 暗影爬行者 | 深渊蜂巢 | 普通 | 55 | 4.8 | 22 (`physical`) | 弱火 (`-30%`) | 60 点 | 移速快、低矮难察觉，喜欢从视野盲区突袭 |
| `tyrant_zero` | 暴君·零号 | 深渊蜂巢 | Boss | 950 | 3.4 | 45 (`physical`) | 物理减伤 40% | 1500 点 + 1×C | 撤离阶段刷新；带冲锋撞击与砸地范围震荡波，穿甲武器与基因锁可破防 |
| `paper_wraith` | 纸人阴侍 | 槐阴囍宅 | 普通 | 90 | 3.2 | 18 (`occult`) | **物理减伤 70%** | 75 点 | 无脚步声波，靠近降低玩家理智；惧怕火与灵异伤害 |
| `ghost_bride` | 冥婚新娘 | 槐阴囍宅 | Boss | 1100 | 3.8 | 40 (`occult`) | **物理减伤 75%** | 1800 点 + 1×C | 瞬移贴近 + 触发局部红烛熄灯规则；可通过支线【超度符】跳过强杀 |

---

## 4. 关键公式与经济平衡基准

### 4.1 基因锁充能公式
* 槽位上限：`100`
* 获取途径：
  * 击杀普通怪：`+5`；击杀精英/Boss：`+30`
  * 极限翻滚躲避攻击（无敌帧擦过判定）：`+15`
  * 受到伤害：`+ (损失HP / 最大HP) * 40`
  * 濒死态（HP < 35%）每秒自然微涨：`+2/s`
* 开启消耗：`100`（持续 `6s`，反噬虚弱 `8s`）

### 4.2 战后创伤与主神修复价格
| 创伤 ID | 触发条件 | 带回后惩罚 | 主神修复费用 |
| :--- | :--- | :--- | :--- |
| `fracture`（骨折） | 单次承受超过 35% 最大生命的重击 | 移动速度 -15% | 200 奖励点 |
| `bio_infection`（尸毒侵蚀） | 在生化污染区毒槽攒满 | 最大生命值上限 -20% | 300 奖励点 |
| `yin_curse`（阴气缠身） | 在民俗副本违背规则或理智归零 | 初始理智上限 -25% | 350 奖励点 |

### 4.3 轮回与难度

在 `src/data/dungeons/` 的世界定义中填写正整数 `difficulty`，并在 `src/data/index.ts` 注册世界。难度从 1 连续递增，同一难度可注册多个世界。最高难度由注册内容决定。

结算后只保存轮回编号和待抽难度，返回主神空间时等概率抽取一个世界并保存其 ID。成功撤离升一级，通过最高难度则保留资产开启新一轮。死亡、超时或主动放弃时，余额加上四舍五入后的 35% 战斗与搜刮点若足够支付 500 点，则扣费并重抽同难度。若不足，恢复初始装备和 500 点，从下一轮难度 1 开始，保留支线历史、撤离纪录及回声档案。

---

## 5. 本地存档数据结构（SaveData v1）

```ts
export interface SaveDataV1 {
  version: 1;
  updatedAt: string;
  reincarnatorName: string;
  runCount: number;                     // 出征次数，沿用原有重置规则
  expeditionRecord: { extractions: number };
  dungeonRecords: Record<string, {
    extractions: number;
    bestTimeSec: number;
    echoClears: number;
    echoTape?: string[];                 // 首次带回的三个信标 ID
    routes?: Array<'standard' | 'alternate' | 'hunt'>; // 去重，最近一次在末尾
  }>;
  cycle: {
    number: number;                     // 从 1 开始
    difficulty: number;
    dungeonId: string | null;           // null 表示等待返回主神空间抽取
  };
  points: number;                       // 当前格式要求非负整数
  sideQuests: SideQuestCurrency;        // { D, C, B, A, S }
  equippedTechniqueId: string | null;
  ownedTechniqueIds: string[];
  contracts: Array<'courier' | 'canteen'>;
  equippedPassiveItemIds: [string | null, string | null];
  ownedPassiveItemIds: string[];
  equippedBloodlineId: string;
  unlockedBloodlineIds: string[];
  equippedWeaponIds: [string, string | null];
  ownedWeaponIds: string[];
  equippedConsumables: Array<{ id: string; count: number } | null>; // 4 格
  safeBoxItemIds: string[];             // 主神储物戒（死亡不掉落）
  activeTraumas: TraumaState['id'][];
  completedSideQuestIds: string[];      // 历史达成记录（图鉴用）
}
```
