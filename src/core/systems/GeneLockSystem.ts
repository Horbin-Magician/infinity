import { getBloodline } from '@/data/index';
import type { EventBus } from '../EventBus';
import type { PlayerState } from '../types';
import { hasPassiveItemEffect } from './PassiveItemEffects';

export const GENE_LOCK_DURATION_T1 = 6.0;
export const GENE_LOCK_DURATION_T2 = 8.0;
const GENE_LOCK_BACKLASH_DURATION = 8.0;

export function addGeneCharge(player: PlayerState, rawAmount: number): void {
  if (player.geneActiveTimer > 0) return; // Cannot recharge while active
  const bloodline = getBloodline(player.bloodlineId);
  let mult = 1.0;
  if (bloodline.passiveEffects.includes('gene_charge_20')) {
    mult += 0.2;
  }
  if (hasPassiveItemEffect(player, 'gene_overclock')) {
    mult += 0.25;
  }
  // Low HP (< 40%) doubles charge gain per GDD
  if (player.hp / player.maxHp < 0.4) {
    mult *= 2.0;
  }
  player.geneCharge = Math.min(100, player.geneCharge + rawAmount * mult);
}

export function tryActivateGeneLock(player: PlayerState, events: EventBus): boolean {
  if (player.stasisTimer > 0) {
    events.emit('toast', { level: 'info', text: '时间减速期间无法开启基因锁' });
    return false;
  }
  if (player.geneCharge < 100 || player.geneActiveTimer > 0) {
    return false;
  }
  const tier = player.geneLockTier;
  player.geneCharge = 0;
  player.geneActiveTimer = tier >= 2 ? GENE_LOCK_DURATION_T2 : GENE_LOCK_DURATION_T1;
  player.geneBacklashTimer = 0;
  player.geneTier2SaveUsed = false;

  if (tier >= 2) {
    const heal = Math.round(player.maxHp * 0.2);
    player.hp = Math.min(player.maxHp, player.hp + heal);
    player.viralToxin = Math.max(0, player.viralToxin - 50);
  }

  events.emit('gene_lock_start', { x: player.x, z: player.z, tier });
  events.emit('toast', {
    level: 'danger',
    text:
      tier >= 2
        ? '【二阶基因锁·肉体掌控已开启】子弹时间 8 秒 · 暴击 +67% · 减伤 40% · 绝境锁血！'
        : '【一阶基因锁已开启】子弹时间 6 秒 · 暴击 +50% · 破甲生效！',
  });
  return true;
}

export function updateGeneLock(player: PlayerState, rawDt: number, events: EventBus): void {
  if (player.geneActiveTimer > 0) {
    player.geneActiveTimer = Math.max(0, player.geneActiveTimer - rawDt);
    if (player.geneActiveTimer === 0) {
      const backlash = hasPassiveItemEffect(player, 'gene_overclock')
        ? GENE_LOCK_BACKLASH_DURATION * 0.5
        : GENE_LOCK_BACKLASH_DURATION;
      player.geneBacklashTimer = backlash;
      events.emit('gene_lock_end', { backlashSec: backlash });
      events.emit('toast', {
        level: 'warning',
        text: `基因锁反噬：肌肉撕裂与神经疲劳（${backlash} 秒内移速 -20%、体力恢复减半）`,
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

const SCALES = {
  normal: { worldTimeScale: 1, playerTimeScale: 1 },
  watch: { worldTimeScale: .15, playerTimeScale: .15 },
  tier1: { worldTimeScale: .5, playerTimeScale: 1.3 },
  tier2: { worldTimeScale: .42, playerTimeScale: 1.4 },
  stasis: { worldTimeScale: .25, playerTimeScale: 1 },
} as const;

export function getTimeScales(player: PlayerState, watchOpen: boolean) {
  if (watchOpen) return SCALES.watch;
  if (player.geneActiveTimer > 0) return player.geneLockTier >= 2 ? SCALES.tier2 : SCALES.tier1;
  return player.stasisTimer > 0 ? SCALES.stasis : SCALES.normal;
}
