import { getBloodline } from '@/data/index';
import type { EventBus } from '../EventBus';
import type { InputState } from '../InputState';
import { normalize } from '../math/vec2';
import type { GridNav } from '../nav/GridNav';
import type { PlayerState } from '../types';

const BASE_MOVE_SPEED = 4.6;
const SNEAK_SPEED_MULT = 0.55;
const DASH_DURATION = 0.24;
const DASH_COOLDOWN = 0.75;
const DASH_STAMINA_COST = 28;
const DASH_SPEED = 13.5;

export function updatePlayerMovement(
  player: PlayerState,
  input: InputState,
  nav: GridNav,
  playerDt: number,
  events: EventBus
): void {
  const bloodline = getBloodline(player.bloodlineId);

  // Facing direction always tracks mouse aim point
  const aimDx = input.aimX - player.x;
  const aimDz = input.aimZ - player.z;
  if (aimDx * aimDx + aimDz * aimDz > 0.0001) {
    player.facingAngle = Math.atan2(aimDz, aimDx);
  }

  // Cooldowns & timers
  player.dashCooldown = Math.max(0, player.dashCooldown - playerDt);
  player.invulnTimer = Math.max(0, player.invulnTimer - playerDt);
  player.activeSkillCooldown = Math.max(0, player.activeSkillCooldown - playerDt);
  player.eyeOfHeavenTimer = Math.max(0, player.eyeOfHeavenTimer - playerDt);

  if (player.shieldTimer > 0) {
    player.shieldTimer = Math.max(0, player.shieldTimer - playerDt);
    if (player.shieldTimer === 0) {
      player.shield = 0;
    }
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

  // Spirit natural regen for Maoshan bloodline
  if (bloodline.passiveEffects.includes('spirit_regen') && player.spirit < player.maxSpirit) {
    player.spirit = Math.min(player.maxSpirit, player.spirit + 6.5 * playerDt);
  }

  // Trigger tactical dash / blood_mist / spirit_step
  if (input.dashPressed && player.dashTimer <= 0 && player.dashCooldown <= 0) {
    if (player.stamina >= DASH_STAMINA_COST) {
      player.stamina -= DASH_STAMINA_COST;
      const moveDir = normalize(input.moveX, input.moveZ);
      const dirX =
        moveDir.x !== 0 || moveDir.z !== 0 ? moveDir.x : Math.cos(player.facingAngle);
      const dirZ =
        moveDir.x !== 0 || moveDir.z !== 0 ? moveDir.z : Math.sin(player.facingAngle);

      const startX = player.x;
      const startZ = player.z;
      player.dashDirX = dirX;
      player.dashDirZ = dirZ;
      player.dashTimer = DASH_DURATION;
      player.dashCooldown = DASH_COOLDOWN;
      player.dashKind = bloodline.dashOverride ?? 'roll';
      player.invulnTimer = player.dashKind === 'blood_mist' ? 0.36 : 0.28;

      events.emit('dash', {
        x: startX,
        z: startZ,
        toX: startX + dirX * DASH_SPEED * DASH_DURATION,
        toZ: startZ + dirZ * DASH_SPEED * DASH_DURATION,
        kind: player.dashKind,
      });
    }
  }

  // Stamina regeneration
  if (player.dashTimer <= 0) {
    const regenRate = player.geneBacklashTimer > 0 ? 11 : 22;
    player.stamina = Math.min(player.maxStamina, player.stamina + regenRate * playerDt);
  }

  player.isSneaking = input.sneak && player.dashTimer <= 0;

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
  if (player.isSneaking) {
    moveSpeed *= SNEAK_SPEED_MULT;
  }

  if (player.dashTimer > 0) {
    player.dashTimer = Math.max(0, player.dashTimer - playerDt);
    const dashMult = player.dashKind === 'blood_mist' ? 1.25 : 1.0;
    player.vx = player.dashDirX * DASH_SPEED * dashMult;
    player.vz = player.dashDirZ * DASH_SPEED * dashMult;
  } else {
    const dir = normalize(input.moveX, input.moveZ);
    player.vx = dir.x * moveSpeed;
    player.vz = dir.z * moveSpeed;
  }

  const speedSq = player.vx * player.vx + player.vz * player.vz;
  player.isMoving = speedSq > 0.04;

  const nextX = player.x + player.vx * playerDt;
  const nextZ = player.z + player.vz * playerDt;
  const resolved = nav.resolveCircleCollision(nextX, nextZ, player.radius);
  player.x = resolved.x;
  player.z = resolved.z;

  // Footstep sound ripples
  if (player.isMoving && player.dashTimer <= 0) {
    player.footstepTimer -= playerDt;
    if (player.footstepTimer <= 0) {
      player.footstepTimer = player.isSneaking ? 0.65 : 0.36;
      const noiseRadius = player.isSneaking ? 2.4 : 6.2;
      events.emit('sound_ripple', {
        x: player.x,
        z: player.z,
        radius: noiseRadius,
        source: 'player',
        intensity: player.isSneaking ? 0.25 : 0.6,
      });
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
  // Cast several rays inside flashlight cone to mark explored tiles
  const coneHalf = (34 * Math.PI) / 180;
  for (let i = -4; i <= 4; i++) {
    const angle = player.facingAngle + (coneHalf * i) / 4;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const hit = nav.raycastWall(player.x, player.z, dx, dz, 12);
    const steps = Math.ceil(hit.distance / (nav.tileSize * 0.7));
    for (let s = 1; s <= steps; s++) {
      const t = (s / steps) * hit.distance;
      const tile = nav.worldToGrid(player.x + dx * t, player.z + dz * t);
      nav.markExplored(tile.gx, tile.gz);
    }
  }
}
