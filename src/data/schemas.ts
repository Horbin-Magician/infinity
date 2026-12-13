import { z } from 'zod';

export const SystemBranchSchema = z.enum(['tech', 'bloodline', 'occult', 'neutral']);
export type SystemBranch = z.infer<typeof SystemBranchSchema>;

export const DamageTypeSchema = z.enum(['physical', 'piercing', 'fire', 'occult', 'mental']);
export type DamageType = z.infer<typeof DamageTypeSchema>;

export const SideQuestRankSchema = z.enum(['D', 'C', 'B', 'A', 'S']);
export type SideQuestRank = z.infer<typeof SideQuestRankSchema>;

export const SIDE_QUEST_RANKS: readonly SideQuestRank[] = ['D', 'C', 'B', 'A', 'S'] as const;

export const SideQuestCurrencySchema = z.object({
  D: z.number().int().min(0),
  C: z.number().int().min(0),
  B: z.number().int().min(0),
  A: z.number().int().min(0),
  S: z.number().int().min(0),
});
export type SideQuestCurrency = z.infer<typeof SideQuestCurrencySchema>;

export const GodCostSchema = z.object({
  points: z.number().int().min(0),
  sideQuest: z
    .object({
      rank: SideQuestRankSchema,
      count: z.number().int().min(1),
    })
    .optional(),
});
export type GodCost = z.infer<typeof GodCostSchema>;

export const EffectTagSchema = z.enum([
  'bio_toxin_immune',
  'melee_damage_25',
  'gene_charge_20',
  'lifesteal_12',
  'fire_vuln_25',
  'spirit_regen',
  'ranged_occult_20',
  'eye_of_heaven',
  'stone_skin', 'fleet', 'embers', 'mind_guard', 'scavenger', 'nine_lives',
]);
export type EffectTag = z.infer<typeof EffectTagSchema>;

export const BloodlineDefSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  name: z.string().min(1),
  branch: SystemBranchSchema,
  tier: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  cost: GodCostSchema,
  maxHpBonus: z.number(),
  moveSpeedMult: z.number().positive(),
  maxSanityBonus: z.number(),
  maxSpiritBonus: z.number(),
  dashOverride: z.enum(['roll', 'blood_mist', 'spirit_step']).optional(),
  passiveEffects: z.array(EffectTagSchema),
  activeSkillId: z.string().optional(),
  activeSkillName: z.string().optional(),
  activeSkillCooldown: z.number().positive().optional(),
  description: z.string(),
});
export type BloodlineDef = z.infer<typeof BloodlineDefSchema>;

export const WeaponDefSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  name: z.string().min(1),
  branch: SystemBranchSchema,
  slotType: z.enum(['ranged', 'melee', 'talisman']),
  damageType: DamageTypeSchema,
  baseDamage: z.number().positive(),
  pellets: z.number().int().min(1).default(1),
  fireRate: z.number().positive(),
  range: z.number().positive(),
  magazineSize: z.number().int().min(0),
  reloadTime: z.number().min(0),
  spiritCost: z.number().min(0).optional(),
  noiseRadius: z.number().min(0),
  spreadDeg: z.number().min(0),
  meleeArcDeg: z.number().min(0).optional(),
  knockback: z.number().min(0).default(1.2),
  cost: GodCostSchema,
  specialTags: z.array(z.string()),
  visualKey: z.string(),
  description: z.string(),
}).refine(w => w.slotType !== 'talisman' || (!!w.spiritCost && w.magazineSize === 0), {
  message: '符器必须消耗灵力且不使用弹匣',
});
export type WeaponDef = z.infer<typeof WeaponDefSchema>;

export const PassiveItemEffectTagSchema = z.enum([
  'weapon_occult_35',
  'melee_shield_charge',
  'noise_reduce_45',
  'gene_overclock',
  'spirit_sanity_guard',
  'boss_pierce_15',
  'roll_refund', 'fast_recovery', 'stun_bonus', 'last_stand', 'kill_spirit', 'opening_crit',
  'thorn_coat', 'box_bonus', 'parry_heal', 'lucky_coin', 'timepiece', 'flame_guard',
]);
export type PassiveItemEffectTag = z.infer<typeof PassiveItemEffectTagSchema>;

export const PassiveItemDefSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  name: z.string().min(1),
  branch: SystemBranchSchema,
  cost: GodCostSchema,
  effectTag: PassiveItemEffectTagSchema,
  summary: z.string().min(1),
  description: z.string(),
});
export type PassiveItemDef = z.infer<typeof PassiveItemDefSchema>;

export const ConsumableDefSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  name: z.string().min(1),
  branch: SystemBranchSchema,
  maxStack: z.number().int().min(1),
  cost: GodCostSchema,
  useTime: z.number().min(0),
  effectType: z.enum(['heal', 'grenade', 'flare', 'seal_ghost', 'substitute_death', 'shield',
    'restore_spirit', 'restore_sanity', 'purify', 'coffee', 'charge', 'ice', 'air_horn',
    'stasis', 'feast', 'blink', 'bargain', 'sweep']),
  effectValue: z.number().positive(),
  radius: z.number().min(0).optional(),
  duration: z.number().min(0).optional(),
  visualKey: z.string(),
  description: z.string(),
}).refine(item => !['ice', 'air_horn', 'sweep'].includes(item.effectType) || !!item.radius, {
  message: '范围道具必须设置作用半径',
}).refine(item => !['ice', 'air_horn', 'coffee'].includes(item.effectType) || !!item.duration, {
  message: '限时效果必须设置持续时间',
});
export type ConsumableDef = z.infer<typeof ConsumableDefSchema>;

export const EnemyDefSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  name: z.string().min(1),
  faction: z.enum(['bio', 'occult', 'rival_reincarnator']),
  tier: z.enum(['normal', 'elite', 'boss']),
  maxHp: z.number().positive(),
  moveSpeed: z.number().positive(),
  contactDamage: z.number().positive(),
  damageType: DamageTypeSchema,
  resistances: z.object({
    physical: z.number().optional(),
    piercing: z.number().optional(),
    fire: z.number().optional(),
    occult: z.number().optional(),
    mental: z.number().optional(),
  }),
  hearingRadius: z.number().min(0),
  visionRadius: z.number().min(0),
  attackRange: z.number().positive(),
  attackCooldown: z.number().positive(),
  radius: z.number().positive(),
  rewardPoints: z.number().int().min(0),
  dropSideQuest: z
    .object({
      rank: SideQuestRankSchema,
      count: z.number().int().min(1),
    })
    .optional(),
  aiBehavior: z.enum(['shambler', 'stalker', 'tyrant', 'phantom', 'bride_boss', 'rival_gunner']),
  silentSteps: z.boolean().default(false),
  sanityDrainPerSec: z.number().min(0).default(0),
  visualKey: z.string(),
  description: z.string(),
});
export type EnemyDef = z.infer<typeof EnemyDefSchema>;

export const TraumaIdSchema = z.enum(['fracture', 'bio_infection', 'yin_curse']);
export type TraumaId = z.infer<typeof TraumaIdSchema>;

export const TraumaDefSchema = z.object({
  id: TraumaIdSchema,
  name: z.string().min(1),
  repairCost: z.number().int().min(0),
  penaltySummary: z.string(),
});
export type TraumaState = z.infer<typeof TraumaDefSchema>;

export const RuleIdSchema = z.enum([
  'power_outage',
  'acoustic_horde',
  'viral_air',
  'weak_yang',
  'red_candle',
  'sanity_erosion',
  'gale_wind',
  'rival_invasion',
]);
export type RuleId = z.infer<typeof RuleIdSchema>;

export const RuleDefSchema = z.object({
  id: RuleIdSchema,
  name: z.string().min(1),
  shortLabel: z.string().min(1),
  severity: z.enum(['warning', 'danger', 'lethal']),
  description: z.string(),
});
export type RuleDef = z.infer<typeof RuleDefSchema>;

export const InteractableKindSchema = z.enum([
  'city',
  'resonator',
  'generator',
  'terminal',
  'sample_case',
  'supply_crate',
  'lore_note',
  'extraction',
  'copper_coin',
  'altar',
  'clue_letter',
  'door',
  'brake_lock',
  'black_box',
  'challenge',
  'relay',
  'escape',
]);
export type InteractableKind = z.infer<typeof InteractableKindSchema>;

export const InteractablePlacementSchema = z.object({
  id: z.string(),
  kind: InteractableKindSchema,
  label: z.string(),
  gridX: z.number().int().min(0),
  gridZ: z.number().int().min(0),
  roomName: z.string(),
  requiresFlag: z.string().optional(),
  setsFlag: z.string().optional(),
  noteTitle: z.string().optional(),
  noteBody: z.string().optional(),
  lootPoints: z.number().int().min(0).optional(),
  lootAmmo: z.number().int().min(0).optional(),
  lootHeal: z.number().int().positive().optional(),
});
export type InteractablePlacement = z.infer<typeof InteractablePlacementSchema>;

export const EnemySpawnSchema = z.object({
  id: z.string(),
  enemyId: z.string(),
  gridX: z.number().int().min(0),
  gridZ: z.number().int().min(0),
  roomName: z.string(),
  spawnTrigger: z.enum(['initial', 'extraction', 'challenge', 'side_quest']).default('initial'),
});
export type EnemySpawn = z.infer<typeof EnemySpawnSchema>;

export const RoomLabelSchema = z.object({
  name: z.string(),
  mapLabel: z.string().optional(),
  x: z.number(),
  z: z.number(),
  w: z.number(),
  h: z.number(),
});

export const SideQuestDefSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  rewardPoints: z.number().int().min(0),
  rewardSideQuest: z.object({
    rank: SideQuestRankSchema,
    count: z.number().int().min(1),
  }),
});
export type SideQuestDef = z.infer<typeof SideQuestDefSchema>;

export const ROUTES = ['standard', 'alternate', 'hunt'] as const;
export type RouteId = typeof ROUTES[number];
const RouteStorySchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  ending: z.string().min(1),
});

export const DungeonDefSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  name: z.string().min(1),
  subtitle: z.string(),
  genreTag: z.string(),
  difficulty: z.number().int().positive(),
  briefingTeaser: z.string(),
  continuation: z.object({
    from: z.string(),
    standard: z.string(),
    alternate: z.string(),
    hunt: z.string(),
  }).optional(),
  wisdomHint: z.string(),
  theme: z.object({
    ambientColor: z.number().int(),
    ambientIntensity: z.number().min(0),
    fogColor: z.number().int(),
    floorPrimary: z.string(),
    floorAccent: z.string(),
    wallColor: z.number().int(),
    accentLightColor: z.number().int(),
    dangerLightColor: z.number().int(),
  }),
  tileSize: z.number().positive(),
  timeLimitSec: z.number().positive(),
  extractionHoldSec: z.number().min(0),
  mainQuest: z.object({
    title: z.string(),
    description: z.string(),
    targetCount: z.number().int().min(1),
    objectiveKind: z.enum(['generators', 'copper_coins', 'brake_locks']),
    rewardPoints: z.number().int().min(0),
  }),
  routes: z.object({
    standard: RouteStorySchema,
    alternate: RouteStorySchema,
    hunt: RouteStorySchema,
  }),
  sideQuests: z.array(SideQuestDefSchema),
  ruleIds: z.array(RuleIdSchema),
  playerSpawn: z.object({
    gridX: z.number().int().min(0),
    gridZ: z.number().int().min(0),
  }),
  /**
   * Legend:
   * '#' = wall
   * '.' = walkable floor
   * 'V' = viral / cursed hazard floor
   * 'E' = extraction zone floor
   * 'D' = door tile (walkable / toggleable)
   */
  layout: z.array(z.string().min(1)).min(8),
  rooms: z.array(RoomLabelSchema),
  interactables: z.array(InteractablePlacementSchema),
  spawns: z.array(EnemySpawnSchema),
  ambientLights: z.array(
    z.object({
      gridX: z.number(),
      gridZ: z.number(),
      color: z.number().int(),
      intensity: z.number().positive(),
      distance: z.number().positive(),
      flicker: z.boolean().optional(),
    })
  ),
});
export type DungeonDef = z.infer<typeof DungeonDefSchema>;

export const EquippedConsumableSlotSchema = z
  .object({
    id: z.string(),
    count: z.number().int().min(1),
  })
  .nullable();

// Accept the former chip fields when loading version-1 saves. New saves only
// serialize the unified item system's fields.
export const SaveDataV1Schema = z.preprocess((input) => {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return input;
  const legacy = input as Record<string, unknown>;
  return {
    ...legacy,
    equippedPassiveItemIds: legacy.equippedPassiveItemIds ?? legacy.equippedChipIds,
    ownedPassiveItemIds: legacy.ownedPassiveItemIds ?? legacy.ownedChipIds,
  };
}, z.object({
  version: z.literal(1),
  updatedAt: z.string(),
  reincarnatorName: z.string().min(1),
  runCount: z.number().int().min(0),
  cycle: z.object({
    number: z.number().int().positive(),
    difficulty: z.number().int().positive(),
    dungeonId: z.string().min(1).nullable(),
  }).default({ number: 1, difficulty: 1, dungeonId: null }),
  expeditionRecord: z
    .object({
      extractions: z.number().int().min(0).default(0),
    })
    .default({ extractions: 0 }),
  dungeonRecords: z.record(z.object({
    extractions: z.number().int().positive(),
    bestTimeSec: z.number().int().nonnegative(),
    echoClears: z.number().int().nonnegative(),
    // Landmark IDs from the first recovered recording, in playback order.
    echoTape: z.array(z.string()).length(3).optional(),
    // Distinct endings in recency order. The last one carries into the next briefing.
    routes: z.array(z.enum(ROUTES)).max(ROUTES.length).refine(ids => new Set(ids).size === ids.length).optional(),
  })).default({}),
  points: z.number().int(),
  sideQuests: SideQuestCurrencySchema,
  equippedTechniqueId: z.string().nullable().default(null),
  ownedTechniqueIds: z.array(z.string()).default([]),
  contracts: z.array(z.enum(['courier', 'canteen'])).default([]),
  equippedBloodlineId: z.string(),
  unlockedBloodlineIds: z.array(z.string()).min(1),
  equippedWeaponIds: z.tuple([z.string(), z.string().nullable()]),
  ownedWeaponIds: z.array(z.string()).min(1),
  equippedPassiveItemIds: z.tuple([z.string().nullable(), z.string().nullable()]).default([null, null]),
  ownedPassiveItemIds: z.array(z.string()).default([]),
  advisorHired: z.boolean().default(false),
  geneLockTier: z.union([z.literal(1), z.literal(2)]).default(1),
  equippedConsumables: z.tuple([
    EquippedConsumableSlotSchema,
    EquippedConsumableSlotSchema,
    EquippedConsumableSlotSchema,
    EquippedConsumableSlotSchema,
  ]),
  safeBoxItemIds: z.array(z.string()),
  activeTraumas: z.array(TraumaIdSchema),
  completedSideQuestIds: z.array(z.string()),
}));
export type SaveDataV1 = z.infer<typeof SaveDataV1Schema>;

/**
 * Compute final damage multiplier based on enemy resistance table.
 * resistance = 0.7 -> takes 30% damage (0.3x)
 * resistance = -0.3 -> vulnerability, takes 130% damage (1.3x)
 */
export function getDamageMultiplier(
  damageType: DamageType,
  resistances: Partial<Record<DamageType, number>>,
  armorPiercing = false
): number {
  const rawResist = resistances[damageType] ?? 0;
  // Armor piercing ignores positive physical/piercing resistance partially (up to 50% bypass)
  const effectiveResist =
    armorPiercing && rawResist > 0 && (damageType === 'physical' || damageType === 'piercing')
      ? rawResist * 0.35
      : rawResist;
  return Math.max(0.1, 1 - effectiveResist);
}
