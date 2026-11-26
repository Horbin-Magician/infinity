import { CHIP_MAP, type ChipEffectTag } from '@/data/index';
import type { PlayerState } from '../types';

export function hasChipEffect(player: Pick<PlayerState, 'chipIds'>, tag: ChipEffectTag): boolean {
  for (const id of player.chipIds) {
    const def = CHIP_MAP.get(id);
    if (def?.effectTag === tag) {
      return true;
    }
  }
  return false;
}
