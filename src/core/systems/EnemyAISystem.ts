import { getEnemy } from '@/data/index';
import type { EventBus } from '../EventBus';
import { angleDiff, clamp, dist, normalize } from '../math/vec2';
import type { GridNav } from '../nav/GridNav';
import type { EnemyEntity, FlareEntity, PlayerState } from '../types';
import { hasPassiveItemEffect } from './PassiveItemEffects';
import { applyDamageToPlayer, type CombatContext } from './CombatSystem';
import { addGeneCharge } from './GeneLockSystem';
import { steamLoss, wardStrength } from './RouteSystem';

export const FLASHLIGHT_RANGE = 14.5;
export const FLASHLIGHT_HALF_ANGLE_RAD = (35 * Math.PI) / 180;
export const CLOSE_SENSE_RADIUS = 2.6;
export const BOSS_WARNING = { rush: .7, blink: .85, shot: .58, fastShot: .38, lock: .22 } as const;

// A non-directional warning. It does not reveal positions in unexplored rooms.
export function nearbyThreat(player: PlayerState, enemies: EnemyEntity[]): 'quiet' | 'search' | 'chase' {
  let searching = false;
  for (const enemy of enemies) {
    if (enemy.hp <= 0 || dist(enemy.x, enemy.z, player.x, player.z) > 12) continue;
    if (enemy.state === 'chase' || enemy.state === 'windup') return 'chase';
    if (enemy.state === 'alert') searching = true;
  }
  return searching ? 'search' : 'quiet';
}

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
      enemy.searchRemaining = 5;
      enemy.repathTimer = 0;
    }
  }
}

export function updateEnemies(
  ctx: CombatContext,
  worldDt: number,
  events: EventBus,
  stillness = false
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
    const streetLight = ctx.city && ctx.city.incident?.type !== 'blackout'
      && dist(player.x, player.z, enemy.x, enemy.z) <= 10
      && nav.hasLineOfSight(player.x, player.z, enemy.x, enemy.z);
    enemy.visibleToPlayer = !!streetLight || isPointVisibleToPlayer(player, flares, nav, enemy.x, enemy.z);
    if (stillness || enemy.stunTimer > 0) enemy.tell = undefined;
    if (stillness) {
      // The red candle binds the procession too. Cancel a pending strike so
      // the player gets a full warning when the lanterns come back on.
      if (enemy.state === 'windup') {
        enemy.state = 'chase';
        enemy.windupTimer = 0;
      }
      enemy.vx = enemy.vz = 0;
      enemy.attackCooldown = Math.max(0.35, enemy.attackCooldown);
      continue;
    }
    enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - worldDt);
    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - worldDt);
    enemy.slowTimer = Math.max(0, enemy.slowTimer - worldDt);
    enemy.specialCooldown = Math.max(0, enemy.specialCooldown - worldDt);
    enemy.rangedCooldown = Math.max(0, enemy.rangedCooldown - worldDt);
    enemy.dashCooldown = Math.max(0, enemy.dashCooldown - worldDt);
    enemy.geneActiveTimer = Math.max(0, enemy.geneActiveTimer - worldDt);

    // Sanity drain from nearby occult entities (mitigated 35% by Spirit Conduit passiveItem)
    const distToPlayer = dist(enemy.x, enemy.z, player.x, player.z);
    if (def.sanityDrainPerSec > 0 && distToPlayer <= 6.5 && enemy.visibleToPlayer) {
      const sanityMult = hasPassiveItemEffect(player, 'spirit_sanity_guard') ? 0.65 : 1.0;
      player.sanity = Math.max(0, player.sanity - def.sanityDrainPerSec * sanityMult * (1 - wardStrength(ctx.quest)) * worldDt);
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
    const concealed = player.isSneaking && (enemy.state === 'idle' || enemy.state === 'alert');
    const canSeePlayer = !ctx.city?.masked &&
      distToPlayer <= def.visionRadius * (concealed ? 0.55 : 1) &&
      nav.hasLineOfSight(enemy.x, enemy.z, player.x, player.z);

    if (canSeePlayer || def.tier === 'boss') {
      if (enemy.state === 'alert') enemy.repathTimer = 0;
      enemy.state = enemy.state === 'windup' ? 'windup' : 'chase';
      enemy.alertTargetX = player.x;
      enemy.alertTargetZ = player.z;
    } else if (enemy.state === 'chase') {
      // Search the last known position, not the player's live coordinates.
      enemy.state = 'alert';
      enemy.searchRemaining = 5;
      enemy.repathTimer = 0;
    }

    // Resolve the advertised target. The last part of K's aim is locked,
    // giving a sidestep, a parry or a closing door time to matter.
    if (enemy.tell) {
      const cue = enemy.tell;
      enemy.vx = enemy.vz = 0;
      cue.remaining -= worldDt;
      if (cue.kind === 'shot' && cue.remaining > BOSS_WARNING.lock && canSeePlayer) {
        cue.x = player.x;
        cue.z = player.z;
      }
      enemy.facingAngle = Math.atan2(cue.z - enemy.z, cue.x - enemy.x);
      if (cue.remaining > 0) continue;
      enemy.tell = undefined;
      enemy.repathTimer = 0;
      if (cue.kind === 'shot') {
        enemy.rangedCooldown = enemy.geneActiveTimer > 0 ? 0.64 : 1.05;
        enemy.attackCooldown = 0.5;
        if (!nav.hasLineOfSight(enemy.x, enemy.z, cue.x, cue.z)) continue;
        const dir = normalize(cue.x - enemy.x, cue.z - enemy.z);
        const speed = enemy.geneActiveTimer > 0 ? 15.5 : 12.5;
        ctx.enemyProjectiles.push({
          id: ctx.nextEntityId(),
          x: enemy.x + dir.x * 0.55, z: enemy.z + dir.z * 0.55,
          vx: dir.x * speed, vz: dir.z * speed,
          damage: enemy.geneActiveTimer > 0 ? 26 : 20, damageType: 'piercing',
          lifeTimer: 1.6, fromEnemyId: enemy.id, reflected: false,
        });
        events.emit('enemy_fire', { x: enemy.x, z: enemy.z, endX: cue.x, endZ: cue.z });
      } else {
        const target = cue.kind === 'rush'
          ? nav.moveCircle(enemy.x, enemy.z, enemy.radius, cue.x - enemy.x, cue.z - enemy.z)
          : nav.resolveCircleCollision(cue.x, cue.z, enemy.radius);
        const origin = enemy.visibleToPlayer ? { x: enemy.x, z: enemy.z } : undefined;
        enemy.x = target.x;
        enemy.z = target.z;
        events.emit('boss_arrival', { kind: cue.kind, ...target, origin });
      }
      events.emit('sound_ripple', { x: enemy.x, z: enemy.z, radius: 9, source: 'enemy', intensity: 1 });
      continue;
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
        events.emit('evade', { x: player.x, z: player.z, angle: Math.atan2(player.dashDirZ, player.dashDirX) });
        events.emit('toast', { level: 'info', text: '极限闪避' + (gain ? ` · 潜能 +${gain}%` : '') });
      }

      if (enemy.windupTimer <= 0) {
        enemy.attackCooldown = def.attackCooldown;
        enemy.state = 'chase';
        enemy.nearMissAwarded = false;
        // A door can close after the windup has begun.
        if (canSeePlayer && distToPlayer <= def.attackRange + player.radius + 0.55) {
          const res = applyDamageToPlayer(ctx, def.contactDamage, def.damageType, def, false, enemy);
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
      if (canSeePlayer && distToPlayer < 3.4 && enemy.dashCooldown <= 0) {
        enemy.dashCooldown = enemy.geneActiveTimer > 0 ? 2.6 : 4.2;
        const awayAngle = Math.atan2(enemy.z - player.z, enemy.x - player.x) + (ctx.rng() > 0.5 ? 0.85 : -0.85);
        const target = nav.moveCircle(enemy.x, enemy.z, enemy.radius,
          Math.cos(awayAngle) * 3, Math.sin(awayAngle) * 3);
        events.emit('dash', {
          x: enemy.x,
          z: enemy.z,
          toX: target.x,
          toZ: target.z,
          kind: 'roll',
        });
        enemy.x = target.x;
        enemy.z = target.z;
        enemy.repathTimer = 0;
        continue;
      }

      if (distToPlayer >= 2.8 && distToPlayer <= 14.5 && canSeePlayer &&
          enemy.rangedCooldown <= 0 && enemy.attackCooldown <= 0) {
        const duration = enemy.geneActiveTimer > 0 ? BOSS_WARNING.fastShot : BOSS_WARNING.shot;
        enemy.tell = { kind: 'shot', x: player.x, z: player.z, remaining: duration, duration };
        events.emit('boss_warning', { kind: 'shot' });
        continue;
      }
    }

    if (enemy.state === 'chase' && enemy.specialCooldown <= 0) {
      if (def.aiBehavior === 'tyrant' && distToPlayer >= 3.2 && distToPlayer <= 8.5 && canSeePlayer) {
        enemy.specialCooldown = 5.5;
        const dir = normalize(player.x - enemy.x, player.z - enemy.z);
        const range = Math.min(distToPlayer, 5);
        enemy.tell = { kind: 'rush', x: enemy.x + dir.x * range, z: enemy.z + dir.z * range,
          duration: BOSS_WARNING.rush, remaining: BOSS_WARNING.rush };
        events.emit('boss_warning', { kind: 'rush' });
        continue;
      }
      if (def.aiBehavior === 'bride_boss' && distToPlayer >= 4 && distToPlayer <= 13) {
        const angle = player.facingAngle + Math.PI + (ctx.rng() - 0.5) * 1.4;
        const spot = nav.moveCircle(player.x, player.z, enemy.radius, Math.cos(angle) * 2.6, Math.sin(angle) * 2.6);
        enemy.specialCooldown = 1;
        if (dist(player.x, player.z, spot.x, spot.z) >= 1.9) {
          enemy.specialCooldown = 6.5;
          enemy.tell = { kind: 'blink', ...spot, duration: BOSS_WARNING.blink, remaining: BOSS_WARNING.blink };
          events.emit('boss_warning', { kind: 'blink' });
          continue;
        }
      }
    }

    // Movement along path or direct chase
    if (enemy.state === 'chase' || enemy.state === 'alert') {
      const targetX = enemy.state === 'chase' ? player.x : enemy.alertTargetX;
      const targetZ = enemy.state === 'chase' ? player.z : enemy.alertTargetZ;
      const distToTarget = dist(enemy.x, enemy.z, targetX, targetZ);

      if (enemy.state === 'alert') enemy.searchRemaining = (enemy.searchRemaining ?? 5) - worldDt;
      if (enemy.state === 'alert' && (distToTarget < 0.7 || enemy.searchRemaining! <= 0)) {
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
      const pressure = def.id === 'steam_automaton' ? 1 - steamLoss(ctx.quest) : 1;
      const speed = def.moveSpeed * slowMult * rivalGeneMult * pressure;
      const startX = enemy.x, startZ = enemy.z;
      if (dir.x || dir.z) enemy.facingAngle = Math.atan2(dir.z, dir.x);
      const stride = speed * worldDt;
      const nextPos = nav.resolveCircleCollision(
        startX + dir.x * stride,
        startZ + dir.z * stride,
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

      // Cooldown is not permission to chase through the player. Apply
      // contact after crowd separation, without moving the player, blocking
      // a dodge or changing an advertised rush / teleport destination.
      const contact = player.radius + enemy.radius;
      if (canSeePlayer && player.dashTimer <= 0 && dist(enemy.x, enemy.z, player.x, player.z) < contact) {
        const angle = distToPlayer > 1e-5 ? Math.atan2(player.z - startZ, player.x - startX) : enemy.facingAngle;
        // If the player walked into a foe, back out at most one step.
        const advance = clamp(distToPlayer - contact, -stride, stride);
        const edge = nav.moveCircle(startX, startZ, enemy.radius, Math.cos(angle) * advance, Math.sin(angle) * advance);
        enemy.x = edge.x;
        enemy.z = edge.z;
        enemy.facingAngle = angle;
      }
      // Drive animation and sound from resolved travel, including a
      // completely stationary contact or a slide along the wall.
      enemy.vx = worldDt > 0 ? (enemy.x - startX) / worldDt : 0;
      enemy.vz = worldDt > 0 ? (enemy.z - startZ) / worldDt : 0;
      if (!def.silentSteps && distToPlayer <= 18 && Math.hypot(enemy.vx, enemy.vz) > .05) {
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
