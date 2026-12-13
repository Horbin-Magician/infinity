import { getBloodline, getWeapon } from '@/data/index';
import type { EventBus } from '../EventBus';
import type { InputState } from '../InputState';
import { normalize } from '../math/vec2';
import type { GridNav } from '../nav/GridNav';
import { dashStride, FIRST_STRIDE, MIN_STRIDE_SPEED, strideFrequency } from '../stride';
import type { PlayerState } from '../types';
import { hasPassiveItemEffect } from './PassiveItemEffects';

const BASE_MOVE_SPEED = 4.6;
const SNEAK_SPEED_MULT = 0.55;
export const DASH_DURATION = 0.24;
export const DASH_COOLDOWN = 0.75;
const DASH_BUFFER = 0.1;
export const DASH_STAMINA_COST = 28;
const DASH_SPEED = 13.5;
const SONAR_COOLDOWN_SEC = 22;
const SONAR_DURATION_SEC = 5.0;
const SONAR_RADIUS = 24;

function dashDistance(kind: PlayerState['dashKind']) {
  return DASH_SPEED * DASH_DURATION * (kind === 'blood_mist' ? 1.25 : 1);
}

// Strong first step, softer exit. Integrate the curve by endpoints so every
// frame rate covers the same distance in the same time.
function dashProgress(remaining: number) {
  const t = 1 - remaining / DASH_DURATION;
  return t + 0.5 * t * (1 - t);
}

export function updatePlayerMovement(
  player: PlayerState,
  input: InputState,
  nav: GridNav,
  playerDt: number,
  events: EventBus,
  alertEnemiesAt?: (x: number, z: number, radius: number) => void
): void {
  const bloodline = getBloodline(player.bloodlineId);
  const activeRuntime = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
  const activeWeapon = getWeapon(activeRuntime.weaponId);

  // Facing direction always tracks mouse aim point
  const aimDx = input.aimX - player.x;
  const aimDz = input.aimZ - player.z;
  if (aimDx * aimDx + aimDz * aimDz > 0.0001) {
    player.facingAngle = Math.atan2(aimDz, aimDx);
  }

  // Cooldowns & timers
  const canBufferDash = player.dashTimer <= 0 && player.dashCooldown <= DASH_BUFFER + 1e-6;
  player.dashCooldown = Math.max(0, player.dashCooldown - playerDt);
  player.invulnTimer = Math.max(0, player.invulnTimer - playerDt);
  player.activeSkillCooldown = Math.max(0, player.activeSkillCooldown - playerDt);
  player.eyeOfHeavenTimer = Math.max(0, player.eyeOfHeavenTimer - playerDt);
  player.sonarCooldown = Math.max(0, player.sonarCooldown - playerDt);
  player.sonarActiveTimer = Math.max(0, player.sonarActiveTimer - playerDt);
  player.parryWindowTimer = Math.max(0, player.parryWindowTimer - playerDt);

  if (player.shieldTimer > 0) {
    player.shieldTimer = Math.max(0, player.shieldTimer - playerDt);
    if (player.shieldTimer === 0) {
      player.shield = 0;
    }
  }

  // Right-click secondary action: ADS for ranged weapons, Guard/Parry for melee weapons
  const canUseSecondary = player.dashTimer <= 0 && player.useItemTimer <= 0;
  if (canUseSecondary && input.secondaryDown) {
    if (activeWeapon.slotType === 'melee') {
      player.isAiming = false;
      if (player.stamina > 4) {
        player.isBlocking = true;
        player.stamina = Math.max(0, player.stamina - 14 * playerDt);
        if (input.secondaryPressed) {
          player.parryWindowTimer = activeWeapon.id === 'vibro_blade' ? 0.38 : 0.25;
        }
      } else {
        player.isBlocking = false;
      }
    } else {
      player.isBlocking = false;
      player.isAiming = player.reloadTimer <= 0;
    }
  } else {
    player.isAiming = false;
    player.isBlocking = false;
  }

  // Bloodline active skill (Q) — Eye of Heaven for Maoshan
  if (input.skillPressed && bloodline.activeSkillId === 'eye_of_heaven') {
    if (player.activeSkillCooldown <= 0 && player.spirit >= 15) {
      player.spirit -= 15;
      player.activeSkillCooldown = bloodline.activeSkillCooldown ?? 18;
      player.eyeOfHeavenTimer = 6.0;
      events.emit('toast', {
        level: 'info',
        text: '【天眼通】已开启：6 秒内透视迷雾中的灵异与隐匿目标！',
      });
    } else if (player.activeSkillCooldown > 0) {
      events.emit('toast', {
        level: 'warning',
        text: `天眼通冷却中（${player.activeSkillCooldown.toFixed(1)}s）`,
      });
    }
  }

  // Advisor active skill (E) — Sonar Pulse Scan
  if (input.sonarPressed) {
    if (!player.advisorHired) {
      events.emit('toast', {
        level: 'warning',
        text: '尚未在主神空间雇佣【后方智者】，无法发动声呐扫描！',
      });
    } else if (player.sonarCooldown <= 0) {
      player.sonarCooldown = SONAR_COOLDOWN_SEC;
      player.sonarActiveTimer = SONAR_DURATION_SEC;
      events.emit('sonar_pulse', { x: player.x, z: player.z, radius: SONAR_RADIUS });
      events.emit('toast', {
        level: 'info',
        text: '【智者声呐脉冲】已扫描周边 24m，隐匿敌方目标显形 5 秒！',
      });
    } else {
      events.emit('toast', {
        level: 'warning',
        text: `声呐脉冲充能中（${player.sonarCooldown.toFixed(1)}s）`,
      });
    }
  }

  // Spirit natural regen for Maoshan bloodline & Spirit Conduit passiveItem
  let spiritRegen = 0;
  if (bloodline.passiveEffects.includes('spirit_regen')) spiritRegen += 6.5;
  if (hasPassiveItemEffect(player, 'spirit_sanity_guard')) spiritRegen += 3.5;
  if (spiritRegen > 0 && player.spirit < player.maxSpirit) {
    player.spirit = Math.min(player.maxSpirit, player.spirit + spiritRegen * playerDt);
  }

  const tap = input.moveX || input.moveZ ? null : input.movePressed;
  const dir = tap ? normalize(tap.x, tap.z) : normalize(input.moveX, input.moveZ);

  // Remember a slightly early press, including the intended direction, but
  // never spend stamina or grant protection until the roll actually starts.
  if (input.dashPressed && canBufferDash) {
    const requested = input.dashDirection ? normalize(input.dashDirection.x, input.dashDirection.z) : dir;
    const direction = requested.x || requested.z
      ? requested
      : { x: Math.cos(player.facingAngle), z: Math.sin(player.facingAngle) };
    player.pendingDash = { ...direction, remaining: DASH_BUFFER };
  } else if (player.pendingDash) {
    player.pendingDash.remaining -= playerDt;
    if (player.pendingDash.remaining < -1e-6) player.pendingDash = null;
  }
  if (player.pendingDash && player.dashCooldown <= 1e-6 && player.stamina >= DASH_STAMINA_COST) {
    player.stamina -= DASH_STAMINA_COST;
    player.dashDirX = player.pendingDash.x;
    player.dashDirZ = player.pendingDash.z;
    player.pendingDash = null;
    player.dashTimer = DASH_DURATION;
    player.dashCooldown = DASH_COOLDOWN;
    player.dashKind = bloodline.dashOverride ?? 'roll';
    player.invulnTimer = Math.max(player.invulnTimer, player.dashKind === 'blood_mist' ? 0.36 : 0.28);

    const distance = dashDistance(player.dashKind);
    events.emit('dash', {
      x: player.x,
      z: player.z,
      toX: player.x + player.dashDirX * distance,
      toZ: player.z + player.dashDirZ * distance,
      kind: player.dashKind,
    });
  }

  // Stamina regeneration (paused while dashing or actively blocking)
  if (player.dashTimer <= 0 && !player.isBlocking) {
    const regenRate = player.geneBacklashTimer > 0 ? 11 : 22;
    player.stamina = Math.min(player.maxStamina, player.stamina + regenRate * playerDt);
  }

  // Resolve the dash and any walking left in its last frame separately. A
  // reversed input can then move away from a wall immediately on landing.
  const startX = player.x;
  const startZ = player.z;
  const dashTime = Math.min(player.dashTimer, playerDt);
  const walkTime = playerDt - dashTime;
  if (dashTime > 0) {
    player.stridePhase = dashStride(player.stridePhase ?? FIRST_STRIDE, player.dashTimer, dashTime);
    const from = dashProgress(player.dashTimer);
    player.dashTimer -= dashTime;
    const distance = (dashProgress(player.dashTimer) - from) * dashDistance(player.dashKind);
    const end = nav.moveCircle(startX, startZ, player.radius, player.dashDirX * distance, player.dashDirZ * distance);
    player.x = end.x;
    player.z = end.z;
    if (player.dashTimer <= 0) {
      // Use the resolved landing, before any walking left in this frame.
      events.emit('landing', {
        x: player.x, z: player.z, angle: Math.atan2(player.dashDirZ, player.dashDirX),
        kind: player.dashKind,
      });
    }
  }

  player.isSneaking = (input.sneak || !!tap?.sneak) && player.dashTimer <= 0;

  let moveSpeed = BASE_MOVE_SPEED * bloodline.moveSpeedMult;
  if (player.traumas.includes('fracture')) {
    moveSpeed *= 0.85;
  }
  if (player.geneBacklashTimer > 0) {
    moveSpeed *= 0.8;
  }
  if (player.useItemTimer > 0) {
    moveSpeed *= 0.55;
  }
  if (player.isAiming) {
    moveSpeed *= 0.72;
  } else if (player.isBlocking) {
    moveSpeed *= 0.65;
  }
  if (player.isSneaking) {
    const sneakMult = hasPassiveItemEffect(player, 'noise_reduce_45')
      ? SNEAK_SPEED_MULT * 1.2
      : SNEAK_SPEED_MULT;
    moveSpeed *= sneakMult;
  }

  const walkX = player.x, walkZ = player.z;
  if (walkTime > 0) {
    const distance = moveSpeed * walkTime;
    const end = nav.moveCircle(player.x, player.z, player.radius, dir.x * distance, dir.z * distance);
    player.x = end.x;
    player.z = end.z;
  }
  // Drive footsteps and animation from real travel, including wall slides.
  player.vx = playerDt > 0 ? (player.x - startX) / playerDt : 0;
  player.vz = playerDt > 0 ? (player.z - startZ) / playerDt : 0;
  const speedSq = player.vx * player.vx + player.vz * player.vz;
  player.isMoving = speedSq > MIN_STRIDE_SPEED ** 2;

  // Sample only resolved travel. A landing can leave a fraction of a
  // frame for walking. Never include the roll distance in that step.
  const speed = walkTime > 0 ? Math.hypot(player.x - walkX, player.z - walkZ) / walkTime : 0;
  if (speed > MIN_STRIDE_SPEED) {
    const phase = player.stridePhase ?? FIRST_STRIDE;
    const end = phase + walkTime * strideFrequency(speed, player.isSneaking);
    player.stridePhase = end % 1;
    if (Math.floor(2 * end) !== Math.floor(2 * phase)) {
      events.emit('footfall', {
        foot: end >= 1 ? 'L' : 'R', speed, sneak: player.isSneaking,
        muffled: hasPassiveItemEffect(player, 'noise_reduce_45'),
      });
    }
  }

  // Footstep sound ripples + actual enemy hearing alert!
  if (player.isMoving && player.dashTimer <= 0) {
    player.footstepTimer -= walkTime;
    if (player.footstepTimer <= 0) {
      player.footstepTimer = player.isSneaking ? 0.68 : 0.36;
      const baseNoise = player.isSneaking ? 2.2 : 6.4;
      const noiseRadius = hasPassiveItemEffect(player, 'noise_reduce_45') ? baseNoise * 0.55 : baseNoise;
      events.emit('sound_ripple', {
        x: player.x,
        z: player.z,
        radius: noiseRadius,
        source: 'player',
        intensity: player.isSneaking ? 0.22 : 0.6,
        step: player.isSneaking ? 'sneak' : 'run',
      });
      // Running footsteps alert nearby monsters; sneaking keeps noise tiny
      if (!player.isSneaking && alertEnemiesAt) {
        alertEnemiesAt(player.x, player.z, noiseRadius);
      }
    }
  } else {
    player.footstepTimer = 0.1;
  }

  // Mark tiles explored around player & within flashlight cone
  const { gx, gz } = nav.worldToGrid(player.x, player.z);
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      nav.markExplored(gx + dx, gz + dz);
    }
  }
  const coneHalf = (34 * Math.PI) / 180;
  for (let i = -4; i <= 4; i++) {
    const angle = player.facingAngle + (coneHalf * i) / 4;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const hit = nav.raycastWall(player.x, player.z, dx, dz, player.isAiming ? 15 : 12);
    const steps = Math.ceil(hit.distance / (nav.tileSize * 0.7));
    for (let s = 1; s <= steps; s++) {
      const t = (s / steps) * hit.distance;
      const tile = nav.worldToGrid(player.x + dx * t, player.z + dz * t);
      nav.markExplored(tile.gx, tile.gz);
    }
  }
}
