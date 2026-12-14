import { getConsumable, getWeapon } from '@/data';
import type { InputState } from '../InputState';
import { angleDiff, dist, pointToSegmentDistance } from '../math/vec2';
import type { RunContext } from '../RunContext';
import type { EnemyEntity, GrenadeEntity, PlayerState, WeaponRuntimeState } from '../types';
import { updateAbilities, useSpecialSupply } from './AbilitySystem';
import { applyDamageToEnemy, applyDamageToPlayer, heal, stun } from './DamageSystem';
import { addGeneCharge } from './GeneLockSystem';
import { hasPassiveItemEffect } from './PassiveItemEffects';
import { checkRedCandleActionViolation } from './RuleSystem';

export const PERFECT_WINDOW_START = 0.48;
export const PERFECT_WINDOW_END = 0.72;

export function isInPerfectReloadWindow(player: PlayerState): boolean {
  if (player.reloadTimer <= 0 || player.reloadDuration <= 0 || player.perfectReloadUsed) {
    return false;
  }
  const progress = 1 - player.reloadTimer / player.reloadDuration;
  return progress >= PERFECT_WINDOW_START && progress <= PERFECT_WINDOW_END;
}

export function updateCombat(
  ctx: RunContext,
  input: InputState,
  playerDt: number,
  worldDt: number
): void {
  const { player, events } = ctx;

  updateAbilities(ctx, input);

  const activeRuntime = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
  const weapon = getWeapon(activeRuntime.weaponId);

  // Cooldowns
  const fireRateMult = player.geneActiveTimer > 0 ? 1.4 : 1.0;
  // Capture one deliberate tap in the last 90 ms, before subtracting dt.
  // Released auto-fire, early clicks and long item channels don't queue.
  const windowSec = .09;
  const wait = Math.max(player.fireCooldown / fireRateMult, player.reloadTimer, player.useItemTimer);
  if (input.firePressed && wait <= windowSec + 1e-6) player.pendingAttack = windowSec;
  const queued = player.pendingAttack > 0 && wait <= player.pendingAttack + 1e-6;
  player.pendingAttack = Math.max(0, player.pendingAttack - playerDt);
  // Carry only the fractional interval of a continuing attack, never idle time.
  const carry = player.fireCooldown > 0 && !player.reloadTimer && !player.useItemTimer
    ? Math.max(0, playerDt * fireRateMult - player.fireCooldown) : 0;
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
    }
    if (player.reloadTimer > 0) {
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
    player.reloadTimer = player.reloadDuration;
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
          const restored = Math.min(player.maxHp - player.hp, cDef.effectValue);
          const cleared = Math.min(player.viralToxin, 50);
          player.hp += restored;
          player.viralToxin -= cleared;
          events.emit('heal', { x: player.x, z: player.z, amount: restored });
          const effects = [];
          if (restored > 0) effects.push(`生命 +${restored}`);
          if (cleared > 0) effects.push(`病毒 -${Math.ceil(cleared)}`);
          events.emit('toast', { level: 'success', text: effects.join(' · ') || '止血完成' });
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
  const wantsFire = input.firePressed || input.fireDown || queued;
  if (wantsFire && player.fireCooldown <= 1e-6 && player.reloadTimer <= 0 && player.useItemTimer <= 0) {
    player.pendingAttack = 0;
    if (weapon.slotType === 'melee') {
      performMeleeAttack(ctx, weapon, carry);
    } else {
      performRangedAttack(ctx, activeRuntime, weapon, carry);
    }
    if (player.hp <= 0) return;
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

export function updateEnemyProjectiles(
  ctx: RunContext,
  worldDt: number
): boolean {
  const { player, enemies, nav, events } = ctx;

  for (let i = ctx.enemyProjectiles.length - 1; i >= 0; i--) {
    const proj = ctx.enemyProjectiles[i]!;
    proj.lifeTimer -= worldDt;
    if (proj.lifeTimer <= 0) {
      ctx.enemyProjectiles.splice(i, 1);
      continue;
    }

    const nextX = proj.x + proj.vx * worldDt;
    const nextZ = proj.z + proj.vz * worldDt;
    const { gx, gz } = nav.worldToGrid(nextX, nextZ);
    if (!nav.isWalkable(gx, gz)) {
      ctx.enemyProjectiles.splice(i, 1);
      continue;
    }
    proj.x = nextX;
    proj.z = nextZ;

    if (proj.reflected) {
      let hit = false;
      for (const enemy of enemies) {
        if (enemy.hp <= 0) continue;
        if (dist(proj.x, proj.z, enemy.x, enemy.z) <= enemy.radius + 0.35) {
          applyDamageToEnemy(ctx, enemy, proj.damage * 1.6, 'piercing', proj.vx * 0.12, proj.vz * 0.12, false);
          hit = true;
          break;
        }
      }
      if (hit) {
        ctx.enemyProjectiles.splice(i, 1);
      }
      continue;
    }

    // Check hit against player
    if (dist(proj.x, proj.z, player.x, player.z) <= player.radius + 0.28) {
      // Vibro Blade / Melee parry reflects enemy projectiles!
      if (player.parryWindowTimer > 0 && player.isBlocking) {
        proj.reflected = true;
        proj.vx = -proj.vx * 1.35;
        proj.vz = -proj.vz * 1.35;
        proj.lifeTimer = 1.6;
        player.parryWindowTimer = 0;
        addGeneCharge(player, 18);
        if (hasPassiveItemEffect(player, 'parry_heal')) heal(ctx, 18);
        events.emit('parry', { x: player.x, z: player.z, reflected: true });
        events.emit('toast', {
          level: 'success',
          text: '【高频弹反】精准反弹敌方射弹！潜能 +18%',
        });
        continue;
      }

      const res = applyDamageToPlayer(ctx, proj.damage, proj.damageType, {
        id: 'rival_wolf_k', name: '孤狼 K 的电磁射弹', fromAngle: Math.atan2(-proj.vz, -proj.vx),
      });
      if (res.died) return true;
      ctx.enemyProjectiles.splice(i, 1);
    }
  }

  return false;
}

function finishReload(runtime: WeaponRuntimeState, magSize: number): void {
  const needed = magSize - runtime.ammoInMag;
  const taken = Math.min(needed, runtime.reserveAmmo);
  runtime.ammoInMag += taken;
  runtime.reserveAmmo -= taken;
}

function performRangedAttack(
  ctx: RunContext,
  runtime: WeaponRuntimeState,
  weapon: ReturnType<typeof getWeapon>,
  carry: number
): void {
  const { player, events } = ctx;
  if (weapon.slotType === 'talisman') {
    const cost = weapon.spiritCost!;
    if (player.spirit < cost) {
      player.fireCooldown = .35;
      events.emit('toast', { level: 'warning', text: '灵力不足！' });
      return;
    }
    player.spirit -= cost;
  } else if (runtime.ammoInMag <= 0) {
    if (runtime.reserveAmmo > 0) {
      player.reloadDuration = weapon.reloadTime;
      player.reloadTimer = player.reloadDuration;
      player.perfectReloadUsed = false;
      events.emit('reload', { weaponId: weapon.id, state: 'start' });
    } else {
      player.fireCooldown = 0.35;
      events.emit('toast', { level: 'warning', text: '弹药耗尽！切换武器或搜刮补给箱' });
    }
    return;
  }

  if (weapon.magazineSize) runtime.ammoInMag -= 1;
  player.fireCooldown = 1 / weapon.fireRate - carry;
  if (checkRedCandleActionViolation(ctx)) return;

  const spreadFactor = player.isAiming ? 0.35 : 1.0;
  const effectiveRange = player.isAiming ? weapon.range * 1.2 : weapon.range;
  const spreadRad = ((weapon.spreadDeg * spreadFactor) * Math.PI) / 180;
  for (let p = 0; p < weapon.pellets; p++) {
    const offset = (ctx.rng() - 0.5) * spreadRad;
    const angle = player.facingAngle + offset;
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);

    const wallHit = ctx.nav.raycastWall(player.x, player.z, dirX, dirZ, effectiveRange);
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
        weapon.baseDamage * (weapon.id === 'brush' && hitEnemy.hp < hitEnemy.maxHp * .3 ? 2 : 1),
        weapon.damageType,
        dirX * weapon.knockback,
        dirZ * weapon.knockback,
        false
      );
      if (weapon.id === 'sunwheel') player.stamina = Math.min(player.maxStamina, player.stamina + 2);
      if (weapon.id === 'disco') {
        let echo: EnemyEntity | undefined;
        let nearest = 4;
        for (const e of ctx.enemies) {
          if (e === hitEnemy || e.hp <= 0) continue;
          const d = dist(endX, endZ, e.x, e.z);
          if (d <= nearest && ctx.nav.hasLineOfSight(endX, endZ, e.x, e.z)) {
            nearest = d;
            echo = e;
          }
        }
        if (echo) {
          events.emit('fire', { ray: 'echo', x: endX, z: endZ, endX: echo.x, endZ: echo.z, weaponId: weapon.id, damageType: 'mental', isCrit: false });
          applyDamageToEnemy(ctx, echo, weapon.baseDamage / 2, 'mental', 0, 0, false);
        }
      }
    }

    if (!hitEnemy && wallHit.hit) ctx.city?.impact(wallHit, weapon.baseDamage);
    events.emit('fire', {
      ray: p === 0 ? 'primary' : 'extra',
      x: player.x,
      z: player.z,
      endX,
      endZ,
      weaponId: weapon.id,
      damageType: weapon.damageType,
      isCrit: player.geneActiveTimer > 0,
    });
  }

  // Emit gunshot noise ripple & alert enemies (reduced by Acoustic Suppressor passiveItem)
  const effectiveNoise = hasPassiveItemEffect(player, 'noise_reduce_45')
    ? weapon.noiseRadius * 0.55
    : weapon.noiseRadius;
  events.emit('sound_ripple', {
    x: player.x,
    z: player.z,
    radius: effectiveNoise,
    source: 'player',
    intensity: hasPassiveItemEffect(player, 'noise_reduce_45') ? 0.55 : 1.0,
  });
  ctx.alertEnemiesAt(player.x, player.z, effectiveNoise);
}

function performMeleeAttack(ctx: RunContext, weapon: ReturnType<typeof getWeapon>, carry: number): void {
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

  player.fireCooldown = 1 / weapon.fireRate - carry;
  if (checkRedCandleActionViolation(ctx)) return;

  let hits = 0;
  let interrupted = false;
  const arcDeg = weapon.meleeArcDeg ?? 110;
  const halfArcRad = ((arcDeg * 0.5) * Math.PI) / 180;

  for (const enemy of ctx.enemies) {
    if (enemy.hp <= 0) continue;
    const d = dist(player.x, player.z, enemy.x, enemy.z);
    if (d > weapon.range + enemy.radius) continue;
    // After crossing a foe during a dodge the swing's origin can be inside
    // its collision disk. Every sector touches that disk at its origin.
    const toEnemyAngle = d < enemy.radius ? player.facingAngle : Math.atan2(enemy.z - player.z, enemy.x - player.x);
    if (Math.abs(angleDiff(player.facingAngle, toEnemyAngle)) <= halfArcRad) {
      if (!ctx.nav.hasLineOfSight(player.x, player.z, enemy.x, enemy.z)) continue;
      const dirX = Math.cos(toEnemyAngle);
      const dirZ = Math.sin(toEnemyAngle);
      applyDamageToEnemy(
        ctx,
        enemy,
        weapon.baseDamage * (weapon.id === 'fan' && enemy.slowTimer > 0 ? 1.5 : 1),
        weapon.damageType,
        dirX * weapon.knockback,
        dirZ * weapon.knockback,
        true
      );
      hits++;
      if (weapon.id === 'pan' && enemy.state === 'windup') {
        stun(enemy, 1.2);
        if (enemy.hp > 0) interrupted = true;
      }
      if (weapon.id === 'fan') enemy.slowTimer = Math.max(enemy.slowTimer, 2);
      if (weapon.id === 'peachwood_sword') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.5);
      }
    }
  }

  if (ctx.city && !hits) {
    const wall = ctx.nav.raycastWall(player.x, player.z, Math.cos(player.facingAngle), Math.sin(player.facingAngle), weapon.range);
    if (wall.hit) ctx.city.impact(wall, weapon.baseDamage);
  }
  const refund = weapon.id === 'lantern' && hits >= 3;
  if (refund) player.spirit = Math.min(player.maxSpirit, player.spirit + spiritCost);
  // One swing has one sound and one hand gesture, even in a crowd.
  events.emit('melee_swing', {
    x: player.x, z: player.z, angle: player.facingAngle, range: weapon.range, arcDeg,
    weaponId: weapon.id, damageType: weapon.damageType, contacts: hits,
    bonus: refund ? 'refund' : interrupted ? 'interrupt' : undefined,
  });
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

function useConsumableSlot(ctx: RunContext, slotIndex: 0 | 1 | 2 | 3, input: InputState): void {
  const { player, events } = ctx;
  const slot = player.consumables[slotIndex];
  if (!slot || slot.count <= 0) return;

  const def = getConsumable(slot.id);

  if (def.effectType === 'substitute_death') {
    events.emit('toast', {
      level: 'info',
      text: '【替死纸人】为被动道具，携带在快捷栏中即自动生效。',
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
    default:
      if (!useSpecialSupply(ctx, input, def)) return;
  }
  slot.count--;
  if (slot.count <= 0) player.consumables[slotIndex] = null;
}

function detonateGrenade(ctx: RunContext, g: GrenadeEntity): void {
  ctx.events.emit('explosion', { x: g.x, z: g.z, radius: g.radius });
  ctx.events.emit('sound_ripple', {
    x: g.x,
    z: g.z,
    radius: 22,
    source: 'player',
    intensity: 1.2,
  });
  ctx.alertEnemiesAt(g.x, g.z, 22);
  ctx.city?.blast(g, g.radius, g.damage);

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
