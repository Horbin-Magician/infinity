import type { DamageType, GodCost } from '@/data';

export const DAMAGE_TYPE_META: Record<DamageType, { label: string }> = {
  physical: { label: '物理' }, piercing: { label: '穿甲' }, fire: { label: '火焰' },
  occult: { label: '灵异' }, mental: { label: '精神' },
};

export function formatGodCost(cost: GodCost): string {
  const sq = cost.sideQuest;
  return [cost.points && cost.points + ' 点', sq && sq.rank + ' 级 ×' + sq.count]
    .filter(Boolean).join(' + ') || '初始配发';
}

// The exchange, loadout, belt and magnified inspection share the same artwork.
// Adjacent labels already carry the accessible name.
export function ItemEmblem({ id }: { id: string }) {
  return <img className="item-emblem" width="352" height="352" alt="" draggable={false}
    src={`/assets/icons/${id}.webp`} />;
}
