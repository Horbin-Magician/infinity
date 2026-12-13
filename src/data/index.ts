import {
  BloodlineDefSchema,
  PassiveItemDefSchema,
  ConsumableDefSchema,
  DungeonDefSchema,
  EnemyDefSchema,
  RuleDefSchema,
  TraumaDefSchema,
  WeaponDefSchema,
  type BloodlineDef,
  type PassiveItemDef,
  type ConsumableDef,
  type DungeonDef,
  type EnemyDef,
  type RuleDef,
  type RuleId,
  type TraumaId,
  type TraumaState,
  type WeaponDef,
} from './schemas';
import { BLOODLINES } from './bloodlines';
import { PASSIVE_ITEMS } from './passiveItems';
import { WEAPONS } from './weapons';
import { CONSUMABLES } from './consumables';
import { ENEMIES } from './enemies';
import { RULES, TRAUMAS } from './rules';
import { HIVE_DUNGEON } from './dungeons/hive';
import { MANOR_DUNGEON } from './dungeons/manor';
import { EXPRESS_DUNGEON } from './dungeons/express';

export const VALIDATED_BLOODLINES: readonly BloodlineDef[] = BLOODLINES.map((item) =>
  BloodlineDefSchema.parse(item)
);
export const VALIDATED_PASSIVE_ITEMS: readonly PassiveItemDef[] = PASSIVE_ITEMS.map((item) => PassiveItemDefSchema.parse(item));
export const VALIDATED_WEAPONS: readonly WeaponDef[] = WEAPONS.map((item) =>
  WeaponDefSchema.parse(item)
);
export const VALIDATED_CONSUMABLES: readonly ConsumableDef[] = CONSUMABLES.map((item) =>
  ConsumableDefSchema.parse(item)
);
export const VALIDATED_ENEMIES: readonly EnemyDef[] = ENEMIES.map((item) =>
  EnemyDefSchema.parse(item)
);
export const VALIDATED_RULES: readonly RuleDef[] = RULES.map((item) => RuleDefSchema.parse(item));
export const VALIDATED_TRAUMAS: readonly TraumaState[] = TRAUMAS.map((item) =>
  TraumaDefSchema.parse(item)
);
export const VALIDATED_DUNGEONS: readonly DungeonDef[] = [
  HIVE_DUNGEON,
  MANOR_DUNGEON,
  EXPRESS_DUNGEON,
].map((item) => DungeonDefSchema.parse(item));

export const BLOODLINE_MAP: ReadonlyMap<string, BloodlineDef> = new Map(
  VALIDATED_BLOODLINES.map((b) => [b.id, b])
);
export const PASSIVE_ITEM_MAP: ReadonlyMap<string, PassiveItemDef> = new Map(
  VALIDATED_PASSIVE_ITEMS.map((c) => [c.id, c])
);
export const WEAPON_MAP: ReadonlyMap<string, WeaponDef> = new Map(
  VALIDATED_WEAPONS.map((w) => [w.id, w])
);
export const CONSUMABLE_MAP: ReadonlyMap<string, ConsumableDef> = new Map(
  VALIDATED_CONSUMABLES.map((c) => [c.id, c])
);
export const ENEMY_MAP: ReadonlyMap<string, EnemyDef> = new Map(
  VALIDATED_ENEMIES.map((e) => [e.id, e])
);
export const RULE_MAP: ReadonlyMap<RuleId, RuleDef> = new Map(
  VALIDATED_RULES.map((r) => [r.id, r])
);
export const TRAUMA_MAP: ReadonlyMap<TraumaId, TraumaState> = new Map(
  VALIDATED_TRAUMAS.map((t) => [t.id, t])
);
export const DUNGEON_MAP: ReadonlyMap<string, DungeonDef> = new Map(
  VALIDATED_DUNGEONS.map((d) => [d.id, d])
);

export function getBloodline(id: string): BloodlineDef {
  return BLOODLINE_MAP.get(id) ?? VALIDATED_BLOODLINES[0]!;
}

export function getWeapon(id: string): WeaponDef {
  return WEAPON_MAP.get(id) ?? VALIDATED_WEAPONS[0]!;
}

export function getConsumable(id: string): ConsumableDef {
  const item = CONSUMABLE_MAP.get(id);
  if (!item) {
    throw new Error(`Unknown consumable id: ${id}`);
  }
  return item;
}

export function getEnemy(id: string): EnemyDef {
  const item = ENEMY_MAP.get(id);
  if (!item) {
    throw new Error(`Unknown enemy id: ${id}`);
  }
  return item;
}

export function getDungeon(id: string): DungeonDef {
  return DUNGEON_MAP.get(id) ?? VALIDATED_DUNGEONS[0]!;
}

export * from './schemas';
export * from './techniques';
