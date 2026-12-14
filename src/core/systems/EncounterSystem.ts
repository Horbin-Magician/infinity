import { getEnemy, type EnemySpawn } from '@/data';
import { distSq, type Vec2 } from '../math/vec2';
import type { RunContext } from '../RunContext';

function startPosition(ctx: RunContext, sp: EnemySpawn): Vec2 {
  const { nav, player, dungeon } = ctx;
  const pos = nav.gridToWorldCenter(sp.gridX, sp.gridZ);
  if (ctx.city || sp.spawnTrigger !== 'initial') return pos;
  if (ctx.firstRun && distSq(pos.x, pos.z, player.x, player.z) >= 9 * 9) return pos;

  // Keep each encounter in its authored room. Preserve the seeded candidate order.
  const room = dungeon.rooms.find(r => r.name === sp.roomName)!;
  const candidates: Vec2[] = [];
  for (let gz = Math.max(room.z, sp.gridZ - 2); gz <= sp.gridZ + 2 && gz < room.z + room.h; gz++) {
    for (let gx = Math.max(room.x, sp.gridX - 2); gx <= sp.gridX + 2 && gx < room.x + room.w; gx++) {
      if (nav.getTile(gx, gz) !== 'floor') continue;
      const candidate = nav.gridToWorldCenter(gx, gz);
      if (distSq(candidate.x, candidate.z, player.x, player.z) < 9 * 9) continue;
      if (ctx.enemies.some(e => e.x === candidate.x && e.z === candidate.z)) continue;
      if (ctx.interactables.some(i => i.gridX === gx && i.gridZ === gz)) continue;
      if (nav.hasLineOfSight(pos.x, pos.z, candidate.x, candidate.z)) candidates.push(candidate);
    }
  }
  return candidates.length ? candidates[Math.floor(ctx.rng() * candidates.length)]! : pos;
}

export function spawnEnemies(
  ctx: RunContext,
  trigger: EnemySpawn['spawnTrigger'],
  wave = ctx.dungeon.spawns,
  investigate?: Vec2
): void {
  for (const sp of wave) {
    if (sp.spawnTrigger !== trigger) continue;
    const eDef = getEnemy(sp.enemyId);
    const pos = startPosition(ctx, sp);
    const hp = Math.round(eDef.maxHp * ctx.enemyHpMultiplier);
    ctx.enemies.push({
      id: ctx.nextEntityId(sp.id),
      defId: eDef.id,
      x: pos.x,
      z: pos.z,
      vx: 0,
      vz: 0,
      facingAngle: Math.PI / 2,
      radius: eDef.radius,
      hp,
      maxHp: hp,
      state: trigger === 'initial' ? 'idle' : eDef.tier === 'boss' ? 'chase' : 'alert',
      alertTargetX: investigate?.x ?? ctx.player.x,
      alertTargetZ: investigate?.z ?? ctx.player.z,
      searchRemaining: investigate ? 10 : undefined,
      attackCooldown: 0.4,
      windupTimer: 0,
      stunTimer: 0,
      slowTimer: 0,
      path: [],
      repathTimer: 0,
      stepTimer: 0.5,
      specialCooldown: 3.0,
      rangedCooldown: 1.2,
      dashCooldown: 2.0,
      geneActiveTimer: 0,
      geneUsed: false,
      visibleToPlayer: false,
      nearMissAwarded: false,
      hitFlashTimer: 0,
    });
  }
}
