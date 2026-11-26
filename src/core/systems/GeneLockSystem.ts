import { getBloodline } from '@/data/index';
import type { EventBus } from '../EventBus';
import type { PlayerState } from '../types';

export const GENE_LOCK_DURATION = 6.0;
export const GENE_LOCK_BACKLASH_DURATION = 8.0;

export function addGeneCharge(player: PlayerState, rawAmount: number): void {
  if (player.geneActiveTimer > 0) return; // Cannot recharge while active
  const bloodline = getBloodline(player.bloodlineId);
  let mult = 1.0;
  if (bloodline.passiveEffects.includes('gene_charge_20')) {
    mult += 0.2;
  }
  // Low HP (< 40%) doubles charge gain per GDD
  if (player.hp / player.maxHp < 0.4) {
    mult *= 2.0;
  }
  player.geneCharge = Math.min(100, player.geneCharge + rawAmount * mult);
}

export function tryActivateGeneLock(player: PlayerState, events: EventBus): boolean {
  if (player.geneCharge < 100 || player.geneActiveTimer > 0) {
    return false;
  }
  player.geneCharge = 0;
  player.geneActiveTimer = GENE_LOCK_DURATION;
  player.geneBacklashTimer = 0;
  events.emit('gene_lock_start', { x: player.x, z: player.z });
  events.emit('toast', {
    level: 'danger',
    text: '【一阶基因锁已开启】子弹时间 6 秒 · 暴击 +50% · 破甲生效！',
  });
  return true;
}

export function updateGeneLock(player: PlayerState, rawDt: number, events: EventBus): void {
  if (player.geneActiveTimer > 0) {
    player.geneActiveTimer = Math.max(0, player.geneActiveTimer - rawDt);
    if (player.geneActiveTimer === 0) {
      player.geneBacklashTimer = GENE_LOCK_BACKLASH_DURATION;
      events.emit('gene_lock_end', { backlashSec: GENE_LOCK_BACKLASH_DURATION });
      events.emit('toast', {
        level: 'warning',
        text: '基因锁反噬：肌肉撕裂与神经疲劳（8 秒内移速 -20%、体力恢复减半）',
      });
    }
    return;
  }

  if (player.geneBacklashTimer > 0) {
    player.geneBacklashTimer = Math.max(0, player.geneBacklashTimer - rawDt);
  }

  // Passive near-death trickle (+2/s when HP < 35%)
  if (player.hp > 0 && player.hp / player.maxHp < 0.35) {
    addGeneCharge(player, 2.0 * rawDt);
  }
}

export function getTimeScales(
  player: PlayerState,
  watchOpen: boolean
): { worldTimeScale: number; playerTimeScale: number } {
  if (watchOpen) {
    return { worldTimeScale: 0.15, playerTimeScale: 0.15 };
  }
  if (player.geneActiveTimer > 0) {
    return { worldTimeScale: 0.5, playerTimeScale: 1.3 };
  }
  return { worldTimeScale: 1.0, playerTimeScale: 1.0 };
}
