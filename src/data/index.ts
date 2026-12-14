import {
  BloodlineDefSchema,
  PassiveItemDefSchema,
  ConsumableDefSchema,
  DungeonDefSchema,
  EnemyDefSchema,
  RuleDefSchema,
  TraumaDefSchema,
  WeaponDefSchema,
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

// Validate and index the same objects once. Lookups in the simulation require
// a real ID. Save imports and shop commands can check byId before accepting it.
function catalog<T extends { id: string }>(
  kind: string, source: readonly T[], schema: { parse(value: unknown): T },
): { items: readonly T[]; byId: ReadonlyMap<T['id'], T>; get(id: T['id']): T } {
  const byId = new Map<T['id'], T>();
  const items = source.map(row => {
    const item = schema.parse(row);
    if (byId.has(item.id)) throw new Error('Duplicate ' + kind + ' id: ' + item.id);
    byId.set(item.id, item);
    return item;
  });
  return {
    items, byId,
    get(id) {
      const item = byId.get(id);
      if (!item) throw new Error('Unknown ' + kind + ' id: ' + id);
      return item;
    },
  };
}

export const { items: VALIDATED_BLOODLINES, byId: BLOODLINE_MAP, get: getBloodline } =
  catalog('bloodline', BLOODLINES, BloodlineDefSchema);
export const { items: VALIDATED_PASSIVE_ITEMS, byId: PASSIVE_ITEM_MAP } =
  catalog('passive item', PASSIVE_ITEMS, PassiveItemDefSchema);
export const { items: VALIDATED_WEAPONS, byId: WEAPON_MAP, get: getWeapon } =
  catalog('weapon', WEAPONS, WeaponDefSchema);
export const { items: VALIDATED_CONSUMABLES, byId: CONSUMABLE_MAP, get: getConsumable } =
  catalog('consumable', CONSUMABLES, ConsumableDefSchema);
export const { items: VALIDATED_ENEMIES, byId: ENEMY_MAP, get: getEnemy } =
  catalog('enemy', ENEMIES, EnemyDefSchema);
export const { items: VALIDATED_RULES, byId: RULE_MAP } = catalog('rule', RULES, RuleDefSchema);
export const { items: VALIDATED_TRAUMAS, byId: TRAUMA_MAP } = catalog('trauma', TRAUMAS, TraumaDefSchema);
export const { items: VALIDATED_DUNGEONS, byId: DUNGEON_MAP, get: getDungeon } =
  catalog('dungeon', [HIVE_DUNGEON, MANOR_DUNGEON, EXPRESS_DUNGEON], DungeonDefSchema);

export * from './schemas';
export * from './techniques';
