import { getBloodline, getDamageMultiplier, getEnemy, TRAUMA_MAP, type DamageType, type TraumaId } from '@/data';
import type { EventBus } from '../EventBus';
import { dist } from '../math/vec2';
import type { RunContext } from '../RunContext';
import type { EnemyEntity, PlayerState } from '../types';
import { addGeneCharge } from './GeneLockSystem';
import { hasPassiveItemEffect } from './PassiveItemEffects';

export function stun(enemy: EnemyEntity, seconds: number) {
  enemy.stunTimer = Math.max(enemy.stunTimer, seconds);
  enemy.state = 'stunned';
  enemy.windupTimer = 0;
}

export function heal(ctx: RunContext, value: number) {
  const p = ctx.player;
  const amount = Math.min(value, p.maxHp - p.hp);
  if (amount <= 0) return;
  p.hp += amount;
  ctx.events.emit('heal', { x: p.x, z: p.z, amount });
}

export function applyDamageToEnemy(
  ctx: RunContext,
  enemy: EnemyEntity,
  baseDamage: number,
  damageType: DamageType,
  knockbackX: number,
  knockbackZ: number,
  isMelee: boolean
): void {
  if (enemy.hp <= 0) return;
  const enemyDef = getEnemy(enemy.defId);
  const bloodline = getBloodline(ctx.player.bloodlineId);
  const geneActive = ctx.player.geneActiveTimer > 0;
  const armorPiercing = geneActive || hasPassiveItemEffect(ctx.player, 'boss_pierce_15');

  let dmg = baseDamage;
  const p = ctx.player;
  if (damageType === 'fire') {
    if (bloodline.passiveEffects.includes('embers')) dmg *= 1.3;
    if (hasPassiveItemEffect(p, 'flame_guard')) dmg *= 1.3;
  }
  if (damageType === 'mental' && bloodline.passiveEffects.includes('mind_guard')) dmg *= 1.3;
  if (p.hp < p.maxHp * .4 && hasPassiveItemEffect(p, 'last_stand')) dmg *= 1.4;
  if ((enemy.stunTimer || enemy.slowTimer) && hasPassiveItemEffect(p, 'stun_bonus')) dmg *= 1.35;
  if (isMelee && bloodline.passiveEffects.includes('melee_damage_25')) {
    dmg *= 1.25;
  }
  if (
    hasPassiveItemEffect(ctx.player, 'boss_pierce_15') &&
    (enemyDef.tier === 'elite' || enemyDef.tier === 'boss')
  ) {
    dmg *= 1.15;
  }

  let critChance = geneActive ? (ctx.player.geneLockTier >= 2 ? 0.75 : 0.55) : 0.08;
  if (!isMelee && ctx.player.isAiming) {
    critChance += 0.15;
  }
  const isCrit = ctx.rng() < critChance || (enemy.hp === enemy.maxHp && hasPassiveItemEffect(p, 'opening_crit'));
  if (isCrit && hasPassiveItemEffect(p, 'lucky_coin')) ctx.quest.pointsEarnedInRun += 3;
  if (isCrit) {
    dmg *= 1.5;
  }

  // Occult conversion from Maoshan passive (20% ranged) and/or Occult Enchant passiveItem (35% all weapons)
  let occultConvertRatio = 0;
  if (ctx.quest.flags.cinnabar && (damageType === 'physical' || damageType === 'piercing')) {
    occultConvertRatio += 0.4;
  }
  if (damageType !== 'occult') {
    if (!isMelee && bloodline.passiveEffects.includes('ranged_occult_20')) {
      occultConvertRatio += 0.2;
    }
    if (hasPassiveItemEffect(ctx.player, 'weapon_occult_35')) {
      occultConvertRatio += 0.35;
    }
  }
  occultConvertRatio = Math.min(0.85, occultConvertRatio);

  let finalDamage = 0;
  let effectiveMult = getDamageMultiplier(damageType, enemyDef.resistances, armorPiercing);
  if (occultConvertRatio > 0) {
    const occultMult = getDamageMultiplier('occult', enemyDef.resistances, armorPiercing);
    finalDamage =
      dmg * (1 - occultConvertRatio) * effectiveMult + dmg * occultConvertRatio * occultMult;
    effectiveMult = finalDamage / dmg;
  } else {
    finalDamage = dmg * effectiveMult;
  }

  finalDamage = Math.max(1, Math.round(finalDamage));
  enemy.hp = Math.max(0, enemy.hp - finalDamage);
  enemy.hitFlashTimer = 0.14;

  // Knockback
  const kbResist = enemyDef.tier === 'boss' ? 0.25 : 1.0;
  const pushed = ctx.nav.resolveCircleCollision(
    enemy.x + knockbackX * 0.14 * kbResist,
    enemy.z + knockbackZ * 0.14 * kbResist,
    enemy.radius
  );
  enemy.x = pushed.x;
  enemy.z = pushed.z;

  // The capacitor's cap applies to its own recharge, never to a stronger shield.
  if (isMelee && ctx.player.shield <= 60 && hasPassiveItemEffect(ctx.player, 'melee_shield_charge')) {
    ctx.player.shield = Math.min(60, ctx.player.shield + 8);
    ctx.player.shieldTimer = Math.max(ctx.player.shieldTimer, 8);
  }

  // Vampire lifesteal (12% on melee or close-range <= 4.5m)
  if (
    bloodline.passiveEffects.includes('lifesteal_12') &&
    (isMelee || dist(ctx.player.x, ctx.player.z, enemy.x, enemy.z) <= 4.5)
  ) {
    const healAmt = Math.max(1, Math.round(finalDamage * 0.12));
    ctx.player.hp = Math.min(ctx.player.maxHp, ctx.player.hp + healAmt);
  }

  // Alert enemy on hit
  if (enemy.state === 'idle' || enemy.state === 'alert') {
    enemy.state = 'chase';
    enemy.alertTargetX = ctx.player.x;
    enemy.alertTargetZ = ctx.player.z;
  }

  ctx.events.emit('hit', {
    x: enemy.x,
    z: enemy.z,
    amount: finalDamage,
    damageType,
    isCrit,
    resisted: effectiveMult < 0.75,
    weakness: effectiveMult > 1.15,
    target: 'enemy',
  });

  if (enemy.hp <= 0) {
    ctx.quest.kills += 1;
    if (hasPassiveItemEffect(p, 'kill_spirit')) {
      p.spirit = Math.min(p.maxSpirit, p.spirit + 12);
      p.sanity = Math.min(p.maxSanity, p.sanity + 4);
    }
    // Street encounters pay mostly in local goods. Preserve the first-cycle
    // exchange economy even on a long detour through all nine districts.
    const rewardPoints = ctx.city ? Math.ceil(enemyDef.rewardPoints / 5) : enemyDef.rewardPoints;
    ctx.quest.pointsEarnedInRun += rewardPoints;
    addGeneCharge(ctx.player, enemyDef.tier === 'boss' ? 30 : 8);

    if (enemyDef.tier === 'boss') {
      ctx.quest.bossesKilled.push(enemyDef.id);
    }

    ctx.events.emit('enemy_death', {
      id: enemy.id,
      enemyDefId: enemy.defId,
      name: enemyDef.name,
      x: enemy.x,
      z: enemy.z,
      rewardPoints,
      isBoss: enemyDef.tier === 'boss',
    });
  }
}

export function applyDamageToPlayer(
  ctx: RunContext,
  rawDamage: number,
  damageType: DamageType,
  source: { id: string; name: string; fromAngle?: number },
  ignoreInvuln = false,
  attackerEnemy?: EnemyEntity
): { died: boolean; mitigatedBySubstitute: boolean } {
  const player = ctx.player;
  if (player.hp <= 0) return { died: true, mitigatedBySubstitute: false };
  const sourceLabel = source.name;

  // Melee Perfect Parry window (Right-click timing, enhanced with Vibro Blade)
  if (!ignoreInvuln && player.parryWindowTimer > 0 && player.isBlocking) {
    player.parryWindowTimer = 0;
    addGeneCharge(player, 18);
    if (hasPassiveItemEffect(player, 'parry_heal')) heal(ctx, 18);
    if (attackerEnemy) stun(attackerEnemy, 1.5);
    ctx.events.emit('parry', { x: player.x, z: player.z, reflected: false });
    ctx.events.emit('toast', {
      level: 'success',
      text: `【精准弹反】化解了 ${sourceLabel} 的攻击！潜能 +18%`,
    });
    return { died: false, mitigatedBySubstitute: false };
  }

  if (!ignoreInvuln && player.invulnTimer > 0) {
    return { died: false, mitigatedBySubstitute: false };
  }

  const bloodline = getBloodline(player.bloodlineId);
  let dmg = rawDamage;
  if ((damageType === 'physical' || damageType === 'piercing') && bloodline.passiveEffects.includes('stone_skin')) dmg *= .8;
  if (damageType === 'fire' && hasPassiveItemEffect(player, 'flame_guard')) dmg *= .6;
  if (damageType === 'fire' && bloodline.passiveEffects.includes('fire_vuln_25')) {
    dmg *= 1.25;
  }
  // Melee Guard reduces incoming non-rule damage by 60%
  if (!ignoreInvuln && player.isBlocking) {
    dmg *= 0.4;
    player.stamina = Math.max(0, player.stamina - 12);
  }
  // Tier 2 Gene Lock body hardening reduces all damage by 40%
  if (player.geneActiveTimer > 0 && player.geneLockTier >= 2) {
    dmg *= 0.6;
  }
  dmg = Math.round(dmg);

  const fromAngle = attackerEnemy
    ? Math.atan2(attackerEnemy.z - player.z, attackerEnemy.x - player.x)
    : source.fromAngle;
  // Energy shield absorbs damage first
  if (player.shield > 0) {
    const absorbed = Math.min(player.shield, dmg);
    player.shield -= absorbed;
    dmg -= absorbed;
    if (absorbed > 0) ctx.events.emit('shield_hit', {
      x: player.x, z: player.z, absorbed, broken: player.shield === 0, fromAngle,
    });
  }

  // Tier 2 Gene Lock fatal-blow hardening save (once per activation)
  if (
    dmg >= player.hp &&
    player.geneActiveTimer > 0 &&
    player.geneLockTier >= 2 &&
    !player.geneTier2SaveUsed
  ) {
    player.geneTier2SaveUsed = true;
    player.hp = 1;
    player.invulnTimer = 0.85;
    ctx.events.emit('toast', {
      level: 'warning',
      text: '【二阶基因锁·肉体硬化】强行锁住 1 HP 抗下致命伤！',
    });
    return { died: false, mitigatedBySubstitute: false };
  }

  if (dmg >= player.hp && !player.catSaveUsed && bloodline.passiveEffects.includes('nine_lives')) {
    player.catSaveUsed = true;
    player.hp = 1;
    player.invulnTimer = 1.5;
    ctx.events.emit('novelty', { cue: 'cat' });
    ctx.events.emit('toast', { level: 'warning', text: '橘座借了你一条命。记得还罐头！' });
    return { died: false, mitigatedBySubstitute: false };
  }

  // Check passive Paper Substitute death save!
  if (dmg >= player.hp) {
    const subIdx = player.consumables.findIndex(
      (slot) => slot !== null && slot.id === 'paper_substitute' && slot.count > 0
    );
    if (subIdx !== -1) {
      const slot = player.consumables[subIdx]!;
      slot.count -= 1;
      if (slot.count <= 0) player.consumables[subIdx] = null;
      player.invulnTimer = 2.0;
      player.hp = Math.max(player.hp, Math.round(player.maxHp * 0.25));
      ctx.events.emit('toast', {
        level: 'success',
        text: `【替死纸人】自动碎裂，替你挡下了来自 ${sourceLabel} 的致命一击！（无敌 2 秒）`,
      });
      return { died: false, mitigatedBySubstitute: true };
    }
  }

  player.hp = Math.max(0, player.hp - dmg);
  if (!player.hp) ctx.quest.fatalHit = { id: source.id, name: sourceLabel, damage: dmg };
  if (dmg > 0) {
    // Clustered strikes should leave a short window to escape a doorway.
    if (!ignoreInvuln) player.invulnTimer = Math.max(player.invulnTimer, 0.32);
    addGeneCharge(player, (dmg / player.maxHp) * 40);
    ctx.events.emit('hit', {
      x: player.x,
      z: player.z,
      amount: dmg,
      damageType,
      isCrit: false,
      resisted: false,
      weakness: false,
      target: 'player',
      fromAngle,
      guarded: !ignoreInvuln && player.isBlocking,
    });

    if (player.hp > 0 && attackerEnemy && hasPassiveItemEffect(player, 'thorn_coat')) {
      applyDamageToEnemy(ctx, attackerEnemy, 28, 'mental', 0, 0, false);
    }

    // Heavy hit > 35% Max HP inflicts Fracture trauma
    if (!ignoreInvuln && dmg >= player.maxHp * 0.35) {
      grantTrauma(player, 'fracture', ctx.events);
    }
  }

  return { died: player.hp <= 0, mitigatedBySubstitute: false };
}

export function grantTrauma(player: PlayerState, traumaId: TraumaId, events: EventBus): void {
  if (player.traumas.includes(traumaId)) return;
  player.traumas.push(traumaId);
  player.newTraumasThisRun.push(traumaId);
  const def = TRAUMA_MAP.get(traumaId);
  events.emit('trauma_gained', { traumaId, name: def?.name ?? traumaId });
  events.emit('toast', {
    level: 'danger',
    text: `触发战后创伤【${def?.name ?? traumaId}】(${def?.penaltySummary ?? ''})，需回主神空间修复！`,
  });
}
