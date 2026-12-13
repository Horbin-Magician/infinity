import { getBloodline, getWeapon } from '@/data/index';
import type { EventBus } from '../EventBus';
import type { InputState } from '../InputState';
import { normalize } from '../math/vec2';
import type { GridNav } from '../nav/GridNav';
import { dashStride, FIRST_HEARING_PULSE, FIRST_STRIDE, MIN_STRIDE_SPEED, strideFrequency } from '../stride';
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

export function dashCooldownFor(bloodlineId: string) {
  return DASH_COOLDOWN * (getBloodline(bloodlineId).passiveEffects.includes('fleet') ? .7 : 1);
}

export function parryDuration(weaponId: string) {
  return weaponId === 'vibro_blade' ? .38 : .25;
}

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
  alertEnemiesAt?: (x: number, z: number, radius: number) => void,
  city = false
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
  player.hasteTimer = Math.max(0, player.hasteTimer - playerDt);
  player.stasisTimer = Math.max(0, player.stasisTimer - playerDt);
  player.techniqueCooldown = Math.max(0, player.techniqueCooldown - playerDt);
  if (player.recall) {
    player.recall.remaining -= playerDt;
    if (player.recall.remaining <= 0) player.recall = null;
  }
  player.activeSkillCooldown = Math.max(0, player.activeSkillCooldown - playerDt);
  player.eyeOfHeavenTimer = Math.max(0, player.eyeOfHeavenTimer - playerDt);
  player.sonarCooldown = Math.max(0, player.sonarCooldown - playerDt);
  player.sonarActiveTimer = Math.max(0, player.sonarActiveTimer - playerDt);
  player.parryWindowTimer = player.parryWindowTimer <= playerDt + 1e-6
    ? 0 : player.parryWindowTimer - playerDt;

  if (player.shieldTimer > 0) {
    player.shieldTimer = Math.max(0, player.shieldTimer - playerDt);
    if (player.shieldTimer === 0) {
      player.shield = 0;
    }
  }

  // Right-click secondary action: ADS for ranged weapons, Guard/Parry for melee weapons
  const canUseSecondary = player.dashTimer <= 0 && player.useItemTimer <= 0;
  const melee = activeWeapon.slotType === 'melee';
  // A click can start and end between two frames. Finish the short parry
  // window on a tap. Only a held button maintains a guard afterwards.
  if (canUseSecondary && (input.secondaryDown || (melee && (input.secondaryPressed || player.parryWindowTimer > 0)))) {
    if (activeWeapon.slotType === 'melee') {
      player.isAiming = false;
      if (player.stamina > 4) {
        player.isBlocking = true;
        if (input.secondaryPressed) {
          player.parryWindowTimer = parryDuration(activeWeapon.id);
        }
      } else {
        player.isBlocking = false;
        player.parryWindowTimer = 0;
      }
    } else {
      player.isBlocking = false;
      player.isAiming = player.reloadTimer <= 0;
    }
  } else {
    player.isAiming = false;
    player.isBlocking = false;
    player.parryWindowTimer = 0;
  }

  // Advisor active skill (E) — Sonar Pulse Scan
  if (input.sonarPressed) {
    if (!player.advisorHired) {
      events.emit('toast', {
        level: 'warning',
        text: '尚未在主神空间雇佣【后方智者】，无法发动声呐扫描！',
      });
    } else if (player.sonarCooldown <= 0) {
      player.sonarCooldown = SONAR_COOLDOWN_SEC * (hasPassiveItemEffect(player, 'timepiece') ? 0.75 : 1);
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
  // Even without a spirit bloodline a held talisman can recover between casts.
  let spiritRegen = activeWeapon.slotType === 'talisman' && !input.fireDown && !input.firePressed ? 3 : 0;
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
    if (hasPassiveItemEffect(player, 'roll_refund')) player.stamina += 9;
    player.dashDirX = player.pendingDash.x;
    player.dashDirZ = player.pendingDash.z;
    player.pendingDash = null;
    // Clear only the old buffered click. Combat still sees the current
    // input, so an intentional attack during this dash is unaffected.
    player.pendingAttack = 0;
    player.isBlocking = player.isAiming = false;
    player.parryWindowTimer = 0;
    player.dashTimer = DASH_DURATION;
    player.dashCooldown = dashCooldownFor(player.bloodlineId);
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

  // A dash replaces the guard on its first frame. Charge only the stance
  // that is actually active, even at exactly the advertised stamina cost.
  if (player.isBlocking) player.stamina = Math.max(0, player.stamina - 14 * playerDt);
  if (player.dashTimer <= 0 && !player.isBlocking) {
    const regenRate = (player.geneBacklashTimer > 0 ? 11 : 22) * (hasPassiveItemEffect(player, 'fast_recovery') ? 1.5 : 1);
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
  if (player.hasteTimer > 0) moveSpeed *= 1.35;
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
    // Ambient rain covers a faster quiet stride above ground.
    const sneakMult = (city ? .72 : SNEAK_SPEED_MULT) * (hasPassiveItemEffect(player, 'noise_reduce_45') ? 1.2 : 1);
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

    // Sample the hearing pulse at its point along this frame's path.
    player.footstepTimer -= walkTime;
    if (player.footstepTimer <= 1e-6) {
      const past = Math.min(1, Math.max(0, -player.footstepTimer / walkTime));
      const x = player.x + past * (walkX - player.x);
      const z = player.z + past * (walkZ - player.z);
      player.footstepTimer += player.isSneaking ? 0.68 : 0.36;
      const baseNoise = player.isSneaking ? 2.2 : 6.4;
      const noiseRadius = hasPassiveItemEffect(player, 'noise_reduce_45') ? baseNoise * 0.55 : baseNoise;
      events.emit('sound_ripple', {
        x, z,
        radius: noiseRadius,
        source: 'player',
        intensity: player.isSneaking ? 0.22 : 0.6,
        step: player.isSneaking ? 'sneak' : 'run',
      });
      // Running footsteps alert nearby monsters; sneaking keeps noise tiny
      if (!player.isSneaking && alertEnemiesAt) {
        alertEnemiesAt(x, z, noiseRadius);
      }
    }
  } else {
    player.footstepTimer = FIRST_HEARING_PULSE;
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
