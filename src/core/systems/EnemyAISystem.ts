import { getEnemy } from '@/data/index';
import type { EventBus } from '../EventBus';
import { angleDiff, dist, normalize } from '../math/vec2';
import type { GridNav } from '../nav/GridNav';
import type { EnemyEntity, FlareEntity, PlayerState } from '../types';
import { hasPassiveItemEffect } from './PassiveItemEffects';
import { applyDamageToPlayer, type CombatContext } from './CombatSystem';
import { addGeneCharge } from './GeneLockSystem';

export const FLASHLIGHT_RANGE = 14.5;
export const FLASHLIGHT_HALF_ANGLE_RAD = (35 * Math.PI) / 180;
export const CLOSE_SENSE_RADIUS = 2.6;

export function isPointVisibleToPlayer(
  player: PlayerState,
  flares: readonly FlareEntity[],
  nav: GridNav,
  x: number,
  z: number
): boolean {
  if (player.eyeOfHeavenTimer > 0) {
    return dist(player.x, player.z, x, z) <= 22;
  }
  if (player.sonarActiveTimer > 0) {
    return dist(player.x, player.z, x, z) <= 24;
  }

  const d = dist(player.x, player.z, x, z);
  if (d <= CLOSE_SENSE_RADIUS && nav.hasLineOfSight(player.x, player.z, x, z)) {
    return true;
  }

  if (d <= FLASHLIGHT_RANGE) {
    const ang = Math.atan2(z - player.z, x - player.x);
    if (
      Math.abs(angleDiff(player.facingAngle, ang)) <= FLASHLIGHT_HALF_ANGLE_RAD &&
      nav.hasLineOfSight(player.x, player.z, x, z)
    ) {
      return true;
    }
  }

  for (const flare of flares) {
    if (dist(flare.x, flare.z, x, z) <= flare.radius && nav.hasLineOfSight(flare.x, flare.z, x, z)) {
      return true;
    }
  }

  return false;
}

export function alertEnemiesInRadius(
  enemies: EnemyEntity[],
  x: number,
  z: number,
  radius: number,
  acousticHordeActive: boolean
): void {
  const ruleMult = acousticHordeActive ? 1.3 : 1.0;
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    const def = getEnemy(enemy.defId);
    const effectiveRange = (radius + def.hearingRadius * 0.4) * ruleMult;
    if (dist(enemy.x, enemy.z, x, z) <= effectiveRange) {
      if (enemy.state === 'idle' || enemy.state === 'alert') {
        enemy.state = 'alert';
      }
      enemy.alertTargetX = x;
      enemy.alertTargetZ = z;
      enemy.repathTimer = 0;
    }
  }
}

export function updateEnemies(
  ctx: CombatContext,
  worldDt: number,
  events: EventBus
): { playerDied: boolean } {
  const { player, enemies, flares, nav } = ctx;
  let playerDied = false;

  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i]!;
    if (enemy.hp <= 0) {
      enemies.splice(i, 1);
      continue;
    }

    const def = getEnemy(enemy.defId);
    enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - worldDt);
    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - worldDt);
    enemy.slowTimer = Math.max(0, enemy.slowTimer - worldDt);
    enemy.specialCooldown = Math.max(0, enemy.specialCooldown - worldDt);
    enemy.rangedCooldown = Math.max(0, enemy.rangedCooldown - worldDt);
    enemy.dashCooldown = Math.max(0, enemy.dashCooldown - worldDt);
    enemy.geneActiveTimer = Math.max(0, enemy.geneActiveTimer - worldDt);

    // Visibility check against player's flashlight cone / flares / Eye of Heaven / Sonar
    enemy.visibleToPlayer = isPointVisibleToPlayer(player, flares, nav, enemy.x, enemy.z);

    // Sanity drain from nearby occult entities (mitigated 35% by Spirit Conduit passiveItem)
    const distToPlayer = dist(enemy.x, enemy.z, player.x, player.z);
    if (def.sanityDrainPerSec > 0 && distToPlayer <= 6.5 && enemy.visibleToPlayer) {
      const sanityMult = hasPassiveItemEffect(player, 'spirit_sanity_guard') ? 0.65 : 1.0;
      player.sanity = Math.max(0, player.sanity - def.sanityDrainPerSec * sanityMult * worldDt);
    }

    // Stunned (e.g. Seal Talisman)
    if (enemy.stunTimer > 0) {
      enemy.stunTimer = Math.max(0, enemy.stunTimer - worldDt);
      enemy.state = 'stunned';
      enemy.vx = 0;
      enemy.vz = 0;
      if (enemy.stunTimer === 0) {
        enemy.state = 'chase';
      }
      continue;
    }

    // Vision / proximity detection of player
    const canSeePlayer =
      distToPlayer <= def.visionRadius && nav.hasLineOfSight(enemy.x, enemy.z, player.x, player.z);

    if (canSeePlayer || def.tier === 'boss') {
      enemy.state = enemy.state === 'windup' ? 'windup' : 'chase';
      enemy.alertTargetX = player.x;
      enemy.alertTargetZ = player.z;
    }

    // Attack windup state
    if (enemy.state === 'windup') {
      enemy.vx = 0;
      enemy.vz = 0;
      enemy.windupTimer -= worldDt;
      enemy.facingAngle = Math.atan2(player.z - enemy.z, player.x - enemy.x);

      // Near-miss dodge detection: player dashes right through attack windup
      if (
        canSeePlayer && player.dashTimer > 0 && player.invulnTimer > 0 &&
        !enemy.nearMissAwarded &&
        distToPlayer <= def.attackRange + player.radius + 0.9
      ) {
        enemy.nearMissAwarded = true;
        const before = player.geneCharge;
        addGeneCharge(player, 15);
        const gain = Math.round(player.geneCharge - before);
        events.emit('toast', { level: 'info', text: '极限闪避' + (gain ? ` · 潜能 +${gain}%` : '') });
      }

      if (enemy.windupTimer <= 0) {
        enemy.attackCooldown = def.attackCooldown;
        enemy.state = 'chase';
        enemy.nearMissAwarded = false;
        // A door can close after the windup has begun.
        if (canSeePlayer && distToPlayer <= def.attackRange + player.radius + 0.55) {
          const res = applyDamageToPlayer(ctx, def.contactDamage, def.damageType, def.name, false, enemy);
          if (res.died) playerDied = true;
        }
      }
      continue;
    }

    // Start melee attack windup if close enough
    if (
      (enemy.state === 'chase' || enemy.state === 'alert') &&
      canSeePlayer &&
      distToPlayer <= def.attackRange + player.radius &&
      enemy.attackCooldown <= 0
    ) {
      enemy.state = 'windup';
      enemy.windupTimer = def.tier === 'boss' ? 0.42 : 0.28;
      enemy.nearMissAwarded = false;
      continue;
    }

    // Rival Reincarnator AI: Gene Lock trigger, tactical roll, and electromagnetic burst fire
    if (def.aiBehavior === 'rival_gunner' && enemy.state === 'chase') {
      // Trigger Rival Tier-1 Gene Lock below 45% HP
      if (!enemy.geneUsed && enemy.hp / enemy.maxHp <= 0.45) {
        enemy.geneUsed = true;
        enemy.geneActiveTimer = 7.0;
        events.emit('sound_ripple', {
          x: enemy.x,
          z: enemy.z,
          radius: 12,
          source: 'enemy',
          intensity: 1.4,
        });
        events.emit('toast', {
          level: 'danger',
          text: '警告！敌对轮回者【孤狼·K】解开了一阶基因锁，攻速与移速暴涨！',
        });
      }

      // Tactical side-roll away if player gets too close
      if (distToPlayer < 3.4 && enemy.dashCooldown <= 0) {
        enemy.dashCooldown = enemy.geneActiveTimer > 0 ? 2.6 : 4.2;
        const awayAngle = Math.atan2(enemy.z - player.z, enemy.x - player.x) + (ctx.rng() > 0.5 ? 0.85 : -0.85);
        const target = nav.resolveCircleCollision(
          enemy.x + Math.cos(awayAngle) * 3.0,
          enemy.z + Math.sin(awayAngle) * 3.0,
          enemy.radius
        );
        enemy.x = target.x;
        enemy.z = target.z;
        events.emit('dash', {
          x: enemy.x,
          z: enemy.z,
          toX: target.x,
          toZ: target.z,
          kind: 'roll',
        });
      }

      // Ranged electromagnetic rifle shot
      if (distToPlayer >= 2.8 && distToPlayer <= 14.5 && canSeePlayer && enemy.rangedCooldown <= 0) {
        enemy.rangedCooldown = enemy.geneActiveTimer > 0 ? 0.72 : 1.35;
        const dir = normalize(player.x - enemy.x, player.z - enemy.z);
        const speed = enemy.geneActiveTimer > 0 ? 15.5 : 12.5;
        ctx.enemyProjectiles.push({
          id: ctx.nextEntityId(),
          x: enemy.x + dir.x * 0.55,
          z: enemy.z + dir.z * 0.55,
          vx: dir.x * speed,
          vz: dir.z * speed,
          damage: enemy.geneActiveTimer > 0 ? 26 : 20,
          damageType: 'piercing',
          lifeTimer: 1.6,
          fromEnemyId: enemy.id,
          reflected: false,
        });
        events.emit('enemy_fire', {
          x: enemy.x,
          z: enemy.z,
          endX: player.x,
          endZ: player.z,
        });
        events.emit('sound_ripple', {
          x: enemy.x,
          z: enemy.z,
          radius: 9,
          source: 'enemy',
          intensity: 0.9,
        });
      }
    }

    // Boss special abilities
    if (enemy.state === 'chase' && enemy.specialCooldown <= 0) {
      if (def.aiBehavior === 'tyrant' && distToPlayer >= 3.2 && distToPlayer <= 8.5 && canSeePlayer) {
        // Tyrant heavy rush shockwave
        enemy.specialCooldown = 5.5;
        const dir = normalize(player.x - enemy.x, player.z - enemy.z);
        const target = nav.resolveCircleCollision(
          enemy.x + dir.x * 3.0,
          enemy.z + dir.z * 3.0,
          enemy.radius
        );
        enemy.x = target.x;
        enemy.z = target.z;
        events.emit('sound_ripple', {
          x: enemy.x,
          z: enemy.z,
          radius: 10,
          source: 'enemy',
          intensity: 1.3,
        });
      } else if (def.aiBehavior === 'bride_boss' && distToPlayer >= 4.0 && distToPlayer <= 13) {
        // Ghost Bride spectral blink behind/flank player
        enemy.specialCooldown = 6.5;
        const blinkAngle = player.facingAngle + Math.PI + (ctx.rng() - 0.5) * 1.4;
        const bx = player.x + Math.cos(blinkAngle) * 2.6;
        const bz = player.z + Math.sin(blinkAngle) * 2.6;
        const resolved = nav.resolveCircleCollision(bx, bz, enemy.radius);
        enemy.x = resolved.x;
        enemy.z = resolved.z;
        events.emit('sound_ripple', {
          x: enemy.x,
          z: enemy.z,
          radius: 8,
          source: 'enemy',
          intensity: 1.0,
        });
      }
    }

    // Movement along path or direct chase
    if (enemy.state === 'chase' || enemy.state === 'alert') {
      const targetX = enemy.state === 'chase' ? player.x : enemy.alertTargetX;
      const targetZ = enemy.state === 'chase' ? player.z : enemy.alertTargetZ;
      const distToTarget = dist(enemy.x, enemy.z, targetX, targetZ);

      if (enemy.state === 'alert' && distToTarget < 0.7) {
        enemy.state = 'idle';
        enemy.path = [];
        enemy.vx = 0;
        enemy.vz = 0;
        continue;
      }

      enemy.repathTimer -= worldDt;
      if (enemy.repathTimer <= 0) {
        enemy.repathTimer = 0.45;
        if (nav.hasLineOfSight(enemy.x, enemy.z, targetX, targetZ)) {
          enemy.path = [{ x: targetX, z: targetZ }];
        } else {
          enemy.path = nav.findPath(enemy.x, enemy.z, targetX, targetZ);
        }
      }

      let moveGoalX = targetX;
      let moveGoalZ = targetZ;
      if (enemy.path.length > 0) {
        const wp = enemy.path[0]!;
        if (dist(enemy.x, enemy.z, wp.x, wp.z) < 0.45) {
          enemy.path.shift();
        }
        if (enemy.path.length > 0) {
          moveGoalX = enemy.path[0]!.x;
          moveGoalZ = enemy.path[0]!.z;
        }
      }

      const dir = normalize(moveGoalX - enemy.x, moveGoalZ - enemy.z);
      const slowMult = enemy.slowTimer > 0 ? 0.45 : 1.0;
      const rivalGeneMult = enemy.geneActiveTimer > 0 ? 1.35 : 1.0;
      const speed = def.moveSpeed * slowMult * rivalGeneMult;
      enemy.vx = dir.x * speed;
      enemy.vz = dir.z * speed;

      if (Math.hypot(enemy.vx, enemy.vz) > 0.05) {
        enemy.facingAngle = Math.atan2(enemy.vz, enemy.vx);
      }

      const nextPos = nav.resolveCircleCollision(
        enemy.x + enemy.vx * worldDt,
        enemy.z + enemy.vz * worldDt,
        enemy.radius
      );
      enemy.x = nextPos.x;
      enemy.z = nextPos.z;

      // Soft separation between enemies so they don't stack into one point
      for (const other of enemies) {
        if (other === enemy || other.hp <= 0) continue;
        const minSep = enemy.radius + other.radius;
        const dx = enemy.x - other.x;
        const dz = enemy.z - other.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 1e-5 && dSq < minSep * minSep) {
          const d = Math.sqrt(dSq);
          const push = (minSep - d) * 0.4;
          const sep = nav.resolveCircleCollision(
            enemy.x + (dx / d) * push,
            enemy.z + (dz / d) * push,
            enemy.radius
          );
          enemy.x = sep.x;
          enemy.z = sep.z;
        }
      }

      // Emit acoustic sound ripple when hidden enemy moves (unless silentSteps like Paper Wraith)
      if (!def.silentSteps && distToPlayer <= 18) {
        enemy.stepTimer -= worldDt;
        if (enemy.stepTimer <= 0) {
          enemy.stepTimer = def.tier === 'boss' ? 0.55 : 0.95;
          events.emit('sound_ripple', {
            x: enemy.x,
            z: enemy.z,
            radius: def.tier === 'boss' ? 4.8 : 2.8,
            source: 'enemy',
            intensity: def.tier === 'boss' ? 1.0 : 0.65,
          });
        }
      }
    }
  }

  return { playerDied };
}
