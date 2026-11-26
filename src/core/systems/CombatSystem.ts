import {
  getBloodline,
  getConsumable,
  getDamageMultiplier,
  getEnemy,
  getWeapon,
  TRAUMA_MAP,
  type DamageType,
  type TraumaId,
} from '@/data/index';
import type { EventBus } from '../EventBus';
import type { InputState } from '../InputState';
import { angleDiff, dist, pointToSegmentDistance } from '../math/vec2';
import type { GridNav } from '../nav/GridNav';
import type {
  EnemyEntity,
  FlareEntity,
  GrenadeEntity,
  PlayerState,
  QuestRuntimeState,
} from '../types';
import { addGeneCharge } from './GeneLockSystem';

export interface CombatContext {
  player: PlayerState;
  enemies: EnemyEntity[];
  grenades: GrenadeEntity[];
  flares: FlareEntity[];
  nav: GridNav;
  quest: QuestRuntimeState;
  events: EventBus;
  rng: () => number;
  alertEnemiesAt: (x: number, z: number, radius: number) => void;
  onPlayerActionForRules: (action: 'fire' | 'move') => void;
  nextEntityId: () => string;
}

export function isInPerfectReloadWindow(player: PlayerState): boolean {
  if (player.reloadTimer <= 0 || player.reloadDuration <= 0 || player.perfectReloadUsed) {
    return false;
  }
  const progress = 1 - player.reloadTimer / player.reloadDuration;
  return progress >= 0.48 && progress <= 0.72;
}

export function applyDamageToEnemy(
  ctx: CombatContext,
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

  let dmg = baseDamage;
  if (isMelee && bloodline.passiveEffects.includes('melee_damage_25')) {
    dmg *= 1.25;
  }

  const critChance = geneActive ? 0.55 : 0.08;
  const isCrit = ctx.rng() < critChance;
  if (isCrit) {
    dmg *= 1.5;
  }

  // Maoshan passive: ranged weapons convert 20% damage to occult
  let finalDamage = 0;
  let effectiveMult = getDamageMultiplier(damageType, enemyDef.resistances, geneActive);
  if (!isMelee && damageType !== 'occult' && bloodline.passiveEffects.includes('ranged_occult_20')) {
    const occultMult = getDamageMultiplier('occult', enemyDef.resistances, geneActive);
    finalDamage = dmg * 0.8 * effectiveMult + dmg * 0.2 * occultMult;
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
    ctx.quest.pointsEarnedInRun += enemyDef.rewardPoints;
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
      rewardPoints: enemyDef.rewardPoints,
      isBoss: enemyDef.tier === 'boss',
    });
  }
}

export function applyDamageToPlayer(
  ctx: CombatContext,
  rawDamage: number,
  damageType: DamageType,
  sourceLabel: string,
  ignoreInvuln = false
): { died: boolean; mitigatedBySubstitute: boolean } {
  const player = ctx.player;
  if (player.hp <= 0) return { died: true, mitigatedBySubstitute: false };
  if (!ignoreInvuln && player.invulnTimer > 0) {
    return { died: false, mitigatedBySubstitute: false };
  }

  const bloodline = getBloodline(player.bloodlineId);
  let dmg = rawDamage;
  if (damageType === 'fire' && bloodline.passiveEffects.includes('fire_vuln_25')) {
    dmg *= 1.25;
  }
  dmg = Math.round(dmg);

  // Energy shield absorbs damage first
  if (player.shield > 0) {
    const absorbed = Math.min(player.shield, dmg);
    player.shield -= absorbed;
    dmg -= absorbed;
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
  if (dmg > 0) {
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
    });

    // Heavy hit > 35% Max HP inflicts Fracture trauma
    if (dmg >= player.maxHp * 0.35) {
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

export function updateCombat(
  ctx: CombatContext,
  input: InputState,
  playerDt: number,
  worldDt: number
): void {
  const { player, events } = ctx;

  // Switch active weapon slot
  if (input.switchWeaponPressed && player.weapons[1] !== null) {
    player.activeWeaponSlot = player.activeWeaponSlot === 0 ? 1 : 0;
    player.reloadTimer = 0;
    player.reloadDuration = 0;
    player.fireCooldown = 0.15;
  }

  const activeRuntime = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
  const weapon = getWeapon(activeRuntime.weaponId);

  // Cooldowns
  const fireRateMult = player.geneActiveTimer > 0 ? 1.4 : 1.0;
  player.fireCooldown = Math.max(0, player.fireCooldown - playerDt * fireRateMult);

  // Reload handling + active/perfect reload
  if (player.reloadTimer > 0) {
    if (input.reloadPressed && !player.perfectReloadUsed) {
      if (isInPerfectReloadWindow(player)) {
        finishReload(activeRuntime, weapon.magazineSize);
        player.reloadTimer = 0;
        player.reloadDuration = 0;
        events.emit('reload', { weaponId: weapon.id, state: 'perfect' });
        events.emit('toast', { level: 'success', text: '完美换弹！瞬间装填完毕' });
      } else {
        player.perfectReloadUsed = true;
      }
    } else {
      player.reloadTimer = Math.max(0, player.reloadTimer - playerDt);
      if (player.reloadTimer === 0) {
        finishReload(activeRuntime, weapon.magazineSize);
        player.reloadDuration = 0;
        events.emit('reload', { weaponId: weapon.id, state: 'complete' });
      }
    }
  } else if (
    input.reloadPressed &&
    weapon.magazineSize > 0 &&
    activeRuntime.ammoInMag < weapon.magazineSize &&
    activeRuntime.reserveAmmo > 0
  ) {
    player.reloadDuration = weapon.reloadTime;
    player.reloadTimer = weapon.reloadTime;
    player.perfectReloadUsed = false;
    events.emit('reload', { weaponId: weapon.id, state: 'start' });
  }

  // Channeling consumable (e.g. med_spray)
  if (player.useItemTimer > 0 && player.useItemSlot !== null) {
    player.useItemTimer = Math.max(0, player.useItemTimer - playerDt);
    if (player.useItemTimer === 0) {
      const slot = player.consumables[player.useItemSlot];
      if (slot && slot.count > 0) {
        const cDef = getConsumable(slot.id);
        if (cDef.effectType === 'heal') {
          player.hp = Math.min(player.maxHp, player.hp + cDef.effectValue);
          player.viralToxin = Math.max(0, player.viralToxin - 50);
          events.emit('heal', { x: player.x, z: player.z, amount: cDef.effectValue });
          events.emit('toast', { level: 'success', text: `止血喷雾生效：回复 ${cDef.effectValue} HP` });
        }
        slot.count -= 1;
        if (slot.count <= 0) {
          player.consumables[player.useItemSlot] = null;
        }
      }
      player.useItemSlot = null;
    }
  }

  // Trigger consumable slot (1-4)
  if (input.consumableSlotPressed !== null && player.useItemTimer <= 0) {
    useConsumableSlot(ctx, input.consumableSlotPressed, input);
  }

  // Firing / Melee Attack
  const wantsFire = input.firePressed || input.fireDown;
  if (wantsFire && player.fireCooldown <= 0 && player.reloadTimer <= 0 && player.useItemTimer <= 0) {
    if (weapon.slotType === 'melee') {
      performMeleeAttack(ctx, weapon);
    } else {
      performRangedAttack(ctx, activeRuntime, weapon);
    }
  }

  // Update active grenades
  for (let i = ctx.grenades.length - 1; i >= 0; i--) {
    const g = ctx.grenades[i]!;
    g.fuseTimer -= worldDt;
    const progress = 1 - Math.max(0, g.fuseTimer) / g.maxFuse;
    const travel = Math.min(1, progress * 2.2);
    const nextX = g.startX + (g.targetX - g.startX) * travel;
    const nextZ = g.startZ + (g.targetZ - g.startZ) * travel;
    const resolved = ctx.nav.resolveCircleCollision(nextX, nextZ, 0.2);
    g.x = resolved.x;
    g.z = resolved.z;

    if (g.fuseTimer <= 0) {
      detonateGrenade(ctx, g);
      ctx.grenades.splice(i, 1);
    }
  }

  // Update active flares
  for (let i = ctx.flares.length - 1; i >= 0; i--) {
    const f = ctx.flares[i]!;
    f.remainingSec -= worldDt;
    if (f.remainingSec <= 0) {
      ctx.flares.splice(i, 1);
    }
  }
}

function finishReload(runtime: { ammoInMag: number; reserveAmmo: number }, magSize: number): void {
  const needed = magSize - runtime.ammoInMag;
  const taken = Math.min(needed, runtime.reserveAmmo);
  runtime.ammoInMag += taken;
  runtime.reserveAmmo -= taken;
}

function performRangedAttack(
  ctx: CombatContext,
  runtime: { ammoInMag: number; reserveAmmo: number; weaponId: string },
  weapon: ReturnType<typeof getWeapon>
): void {
  const { player, events } = ctx;
  if (runtime.ammoInMag <= 0) {
    if (runtime.reserveAmmo > 0) {
      player.reloadDuration = weapon.reloadTime;
      player.reloadTimer = weapon.reloadTime;
      player.perfectReloadUsed = false;
      events.emit('reload', { weaponId: weapon.id, state: 'start' });
    } else {
      player.fireCooldown = 0.35;
      events.emit('toast', { level: 'warning', text: '弹药耗尽！切换武器或搜刮补给箱' });
    }
    return;
  }

  runtime.ammoInMag -= 1;
  player.fireCooldown = 1 / weapon.fireRate;
  ctx.onPlayerActionForRules('fire');

  const spreadRad = (weapon.spreadDeg * Math.PI) / 180;
  for (let p = 0; p < weapon.pellets; p++) {
    const offset = (ctx.rng() - 0.5) * spreadRad;
    const angle = player.facingAngle + offset;
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);

    const wallHit = ctx.nav.raycastWall(player.x, player.z, dirX, dirZ, weapon.range);
    let endX = wallHit.x;
    let endZ = wallHit.z;
    let bestT = 1.0;
    let hitEnemy: EnemyEntity | null = null;

    for (const enemy of ctx.enemies) {
      if (enemy.hp <= 0) continue;
      const seg = pointToSegmentDistance(enemy.x, enemy.z, player.x, player.z, wallHit.x, wallHit.z);
      if (seg.distance <= enemy.radius + 0.14 && seg.t < bestT) {
        bestT = seg.t;
        hitEnemy = enemy;
      }
    }

    if (hitEnemy) {
      endX = player.x + (wallHit.x - player.x) * bestT;
      endZ = player.z + (wallHit.z - player.z) * bestT;
      applyDamageToEnemy(
        ctx,
        hitEnemy,
        weapon.baseDamage,
        weapon.damageType,
        dirX * weapon.knockback,
        dirZ * weapon.knockback,
        false
      );
    }

    events.emit('fire', {
      x: player.x,
      z: player.z,
      endX,
      endZ,
      weaponId: weapon.id,
      damageType: weapon.damageType,
      isCrit: player.geneActiveTimer > 0,
    });
  }

  // Emit gunshot noise ripple & alert enemies
  events.emit('sound_ripple', {
    x: player.x,
    z: player.z,
    radius: weapon.noiseRadius,
    source: 'player',
    intensity: 1.0,
  });
  ctx.alertEnemiesAt(player.x, player.z, weapon.noiseRadius);
}

function performMeleeAttack(ctx: CombatContext, weapon: ReturnType<typeof getWeapon>): void {
  const { player, events } = ctx;
  const spiritCost = weapon.spiritCost ?? 0;
  if (spiritCost > 0 && player.spirit < spiritCost) {
    player.fireCooldown = 0.35;
    events.emit('toast', { level: 'warning', text: '灵力不足！' });
    return;
  }
  if (spiritCost > 0) {
    player.spirit -= spiritCost;
  }

  player.fireCooldown = 1 / weapon.fireRate;
  ctx.onPlayerActionForRules('fire');

  const arcDeg = weapon.meleeArcDeg ?? 110;
  const halfArcRad = ((arcDeg * 0.5) * Math.PI) / 180;

  events.emit('melee_swing', {
    x: player.x,
    z: player.z,
    angle: player.facingAngle,
    range: weapon.range,
    arcDeg,
    weaponId: weapon.id,
    damageType: weapon.damageType,
  });

  for (const enemy of ctx.enemies) {
    if (enemy.hp <= 0) continue;
    const d = dist(player.x, player.z, enemy.x, enemy.z);
    if (d > weapon.range + enemy.radius) continue;
    const toEnemyAngle = Math.atan2(enemy.z - player.z, enemy.x - player.x);
    if (Math.abs(angleDiff(player.facingAngle, toEnemyAngle)) <= halfArcRad) {
      if (!ctx.nav.hasLineOfSight(player.x, player.z, enemy.x, enemy.z)) continue;
      const dirX = Math.cos(toEnemyAngle);
      const dirZ = Math.sin(toEnemyAngle);
      applyDamageToEnemy(
        ctx,
        enemy,
        weapon.baseDamage,
        weapon.damageType,
        dirX * weapon.knockback,
        dirZ * weapon.knockback,
        true
      );
      if (weapon.id === 'peachwood_sword') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.5);
      }
    }
  }

  if (weapon.noiseRadius > 0) {
    events.emit('sound_ripple', {
      x: player.x,
      z: player.z,
      radius: weapon.noiseRadius,
      source: 'player',
      intensity: 0.35,
    });
    ctx.alertEnemiesAt(player.x, player.z, weapon.noiseRadius);
  }
}

function useConsumableSlot(ctx: CombatContext, slotIndex: 0 | 1 | 2 | 3, input: InputState): void {
  const { player, events } = ctx;
  const slot = player.consumables[slotIndex];
  if (!slot || slot.count <= 0) return;

  const def = getConsumable(slot.id);

  if (def.effectType === 'substitute_death') {
    events.emit('toast', {
      level: 'info',
      text: '【替死纸人】为被动底牌，携带在快捷栏中即自动生效。',
    });
    return;
  }

  if (def.effectType === 'heal') {
    if (player.hp >= player.maxHp && player.viralToxin <= 0) {
      events.emit('toast', { level: 'info', text: '生命值已满，无需使用止血喷雾' });
      return;
    }
    player.useItemTimer = def.useTime;
    player.useItemSlot = slotIndex;
    return;
  }

  // Instant-use items consume immediately
  slot.count -= 1;
  if (slot.count <= 0) {
    player.consumables[slotIndex] = null;
  }

  const throwDist = Math.min(7.5, dist(player.x, player.z, input.aimX, input.aimZ));
  const targetX = player.x + Math.cos(player.facingAngle) * throwDist;
  const targetZ = player.z + Math.sin(player.facingAngle) * throwDist;

  switch (def.effectType) {
    case 'grenade': {
      const fuse = def.duration ?? 1.4;
      ctx.grenades.push({
        id: ctx.nextEntityId(),
        x: player.x,
        z: player.z,
        startX: player.x,
        startZ: player.z,
        targetX,
        targetZ,
        fuseTimer: fuse,
        maxFuse: fuse,
        damage: def.effectValue,
        radius: def.radius ?? 3.8,
      });
      events.emit('toast', { level: 'warning', text: '高爆破片手雷已投出！' });
      break;
    }
    case 'flare': {
      const resolved = ctx.nav.resolveCircleCollision(targetX, targetZ, 0.25);
      ctx.flares.push({
        id: ctx.nextEntityId(),
        x: resolved.x,
        z: resolved.z,
        radius: def.radius ?? 8,
        remainingSec: def.duration ?? 25,
      });
      events.emit('flare_deployed', { x: resolved.x, z: resolved.z, radius: def.radius ?? 8 });
      break;
    }
    case 'seal_ghost': {
      const stunRadius = def.radius ?? 4.5;
      const stunDur = def.duration ?? 3.5;
      let hitCount = 0;
      for (const enemy of ctx.enemies) {
        if (enemy.hp <= 0) continue;
        if (dist(targetX, targetZ, enemy.x, enemy.z) <= stunRadius + enemy.radius) {
          enemy.stunTimer = Math.max(enemy.stunTimer, stunDur);
          enemy.state = 'stunned';
          enemy.windupTimer = 0;
          applyDamageToEnemy(ctx, enemy, 25, 'occult', 0, 0, false);
          hitCount++;
        }
      }
      events.emit('seal_cast', { x: targetX, z: targetZ, radius: stunRadius });
      events.emit('toast', {
        level: 'success',
        text: hitCount > 0 ? `镇魂定身符命中 ${hitCount} 个目标（定身 ${stunDur}s）！` : '镇魂符已掷出',
      });
      break;
    }
    case 'shield': {
      player.shield = def.effectValue;
      player.shieldTimer = def.duration ?? 12;
      events.emit('toast', {
        level: 'info',
        text: `光学护盾展开：+${def.effectValue} 临时护盾（持续 ${def.duration ?? 12}s）`,
      });
      break;
    }
  }
}

function detonateGrenade(ctx: CombatContext, g: GrenadeEntity): void {
  ctx.events.emit('explosion', { x: g.x, z: g.z, radius: g.radius });
  ctx.events.emit('sound_ripple', {
    x: g.x,
    z: g.z,
    radius: 22,
    source: 'player',
    intensity: 1.2,
  });
  ctx.alertEnemiesAt(g.x, g.z, 22);

  for (const enemy of ctx.enemies) {
    if (enemy.hp <= 0) continue;
    const d = dist(g.x, g.z, enemy.x, enemy.z);
    if (d <= g.radius + enemy.radius) {
      const falloff = Math.max(0.45, 1 - d / (g.radius + 1));
      const angle = Math.atan2(enemy.z - g.z, enemy.x - g.x);
      // Half fire, half piercing hybrid damage
      applyDamageToEnemy(
        ctx,
        enemy,
        g.damage * 0.5 * falloff,
        'fire',
        Math.cos(angle) * 4,
        Math.sin(angle) * 4,
        false
      );
      applyDamageToEnemy(
        ctx,
        enemy,
        g.damage * 0.5 * falloff,
        'piercing',
        0,
        0,
        false
      );
    }
  }
}
