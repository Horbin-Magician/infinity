import { PASSIVE_ITEM_MAP, type PassiveItemEffectTag } from '@/data/index';
import type { PlayerState } from '../types';

export function hasPassiveItemEffect(player: Pick<PlayerState, 'passiveItemIds'>, tag: PassiveItemEffectTag): boolean {
  for (const id of player.passiveItemIds) {
    const def = PASSIVE_ITEM_MAP.get(id);
    if (def?.effectTag === tag) {
      return true;
    }
  }
  return false;
}
