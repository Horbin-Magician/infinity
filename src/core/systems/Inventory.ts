import type { ConsumableDef, SaveDataV1 } from '@/data';

type Slots = SaveDataV1['equippedConsumables'];
type ReadonlySlots<T extends unknown[]> = { readonly [I in keyof T]: Readonly<T[I]> };
export type ConsumableSlots = ReadonlySlots<Slots>;

// The HUD and simulation can share a belt until a slot changes. Prefer an
// existing stack, even if an empty slot appears earlier on the belt.
export function availableSlot(slots: ConsumableSlots, item: ConsumableDef): number {
  const stack = slots.findIndex(s => s?.id === item.id && s.count < item.maxStack);
  return stack >= 0 ? stack : slots.indexOf(null);
}

export function addConsumable(slots: ConsumableSlots, item: ConsumableDef): Slots | null {
  const index = availableSlot(slots, item);
  if (index < 0) return null;
  const next: Slots = [...slots];
  next[index] = { id: item.id, count: (slots[index]?.count ?? 0) + 1 };
  return next;
}

export function consumeOne(slots: ConsumableSlots, index: number): Slots {
  const slot = slots[index];
  if (!slot) throw new Error('Cannot consume an empty slot');
  const next: Slots = [...slots];
  next[index] = slot.count > 1 ? { id: slot.id, count: slot.count - 1 } : null;
  return next;
}
