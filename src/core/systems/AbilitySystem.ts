import { getBloodline, getConsumable, getEnemy, TECHNIQUE_MAP } from '@/data';
import type { InputState } from '../InputState';
import { dist } from '../math/vec2';
import type { EnemyEntity, PlayerState } from '../types';
import type { RunContext } from '../RunContext';
import { applyDamageToEnemy, heal, stun } from './DamageSystem';
import { hasPassiveItemEffect } from './PassiveItemEffects';
import { consumeOne } from './Inventory';
import { addGeneCharge } from './GeneLockSystem';

type Point = { x: number; z: number };

function warn(ctx: RunContext, text: string) {
  ctx.events.emit('toast', { level: 'warning', text });
}

function shield(p: PlayerState, amount: number, seconds: number) {
  if (amount > p.shield) {
    p.shield = amount;
    p.shieldTimer = seconds;
  } else if (amount === p.shield) {
    p.shieldTimer = Math.max(p.shieldTimer, seconds);
  }
}

function aim(ctx: RunContext, input: InputState, range: number) {
  const p = ctx.player;
  const d = Math.min(range, dist(p.x, p.z, input.aimX, input.aimZ));
  const hit = ctx.nav.raycastWall(p.x, p.z, Math.cos(p.facingAngle), Math.sin(p.facingAngle), d);
  const length = Math.max(0, hit.distance - (hit.hit ? ctx.nav.tileSize * 0.15 : 0));
  return { x: p.x + Math.cos(p.facingAngle) * length, z: p.z + Math.sin(p.facingAngle) * length };
}

function pulse(ctx: RunContext, center: Point, radius: number, effect: (e: EnemyEntity) => void) {
  const { x, z } = center;
  ctx.events.emit('seal_cast', { x, z, radius });
  for (const e of ctx.enemies) {
    if (e.hp > 0 && dist(x, z, e.x, e.z) <= radius && ctx.nav.hasLineOfSight(x, z, e.x, e.z)) effect(e);
  }
}

function clearShots(ctx: RunContext, radius: number, reflect: boolean) {
  let count = 0;
  const { player: p, enemyProjectiles: shots } = ctx;
  for (let i = shots.length - 1; i >= 0; i--) {
    const shot = shots[i]!;
    if (shot.reflected || dist(p.x, p.z, shot.x, shot.z) > radius) continue;
    if (reflect) {
      shot.reflected = true;
      shot.vx *= -1;
      shot.vz *= -1;
      shot.lifeTimer = 2;
    } else shots.splice(i, 1);
    count++;
  }
  return count;
}

function useTechnique(ctx: RunContext, input: InputState, factor: number) {
  const { player: p, events } = ctx;
  const def = TECHNIQUE_MAP.get(p.techniqueId ?? '');
  if (!def) return warn(ctx, '可在主神兑换中装备一门奇术');
  if (p.techniqueCooldown > 0 && !p.recall) return warn(ctx, `${def.name}冷却中`);
  const { x, z } = p;
  let message = def.name;
  switch (def.id) {
    case 'recess':
      pulse(ctx, p, 4, e => stun(e, getEnemy(e.defId).tier === 'boss' ? 1 : 2));
      events.emit('novelty', { cue: 'bell' });
      message = '叮铃铃！老师说再讲两分钟。';
      break;
    case 'spring_wind':
      if (p.hp >= p.maxHp && !p.viralToxin) return warn(ctx, '无需治疗');
      if (p.spirit < 20) return warn(ctx, '回春诀需要 20 灵力');
      p.spirit -= 20;
      heal(ctx, 35);
      p.viralToxin = Math.max(0, p.viralToxin - 30);
      break;
    case 'recall':
      if (!p.recall) {
        p.recall = { x, z, remaining: 8 };
        events.emit('seal_cast', { x, z, radius: 1.2 });
        message = '已记录坐标，8 秒内再按 C 返回';
      } else {
        const mark = p.recall;
        const dest = ctx.nav.moveCircle(x, z, p.radius, mark.x - x, mark.z - z);
        if (dist(dest.x, dest.z, mark.x, mark.z) > .05 || !ctx.nav.hasLineOfSight(x, z, mark.x, mark.z)) {
          return warn(ctx, '归途被阻，请回到能看见坐标的位置');
        }
        p.x = dest.x;
        p.z = dest.z;
        p.pendingDash = null;
        p.dashTimer = 0;
        p.invulnTimer = Math.max(p.invulnTimer, .8);
        p.recall = null;
        events.emit('dash', { x, z, toX: p.x, toZ: p.z, kind: 'spirit_step' });
        events.emit('toast', { level: 'success', text: '已返回坐标' });
        return;
      }
      break;
    case 'mirror': {
      const count = clearShots(ctx, 8, true);
      if (!count) return warn(ctx, '附近没有可反射的飞弹');
      shield(p, Math.min(count * 15, 75), 8);
      events.emit('parry', { x, z, reflected: true });
      message += ` · 反射 ${count} 枚`;
      break;
    }
    case 'gale':
      p.stamina = p.maxStamina;
      p.dashCooldown = 0;
      p.hasteTimer = Math.max(p.hasteTimer, 5);
      break;
    case 'night_watch':
      ctx.flares.push({ id: ctx.nextEntityId(), x, z, radius: 10, remainingSec: 12 });
      events.emit('flare_deployed', { x, z, radius: 10 });
      p.sanity = Math.min(p.maxSanity, p.sanity + 25);
      p.spirit = Math.min(p.maxSpirit, p.spirit + 25);
      break;
    case 'vortex': {
      const center = aim(ctx, input, 8);
      pulse(ctx, center, 5, e => {
        e.slowTimer = Math.max(e.slowTimer, 4);
        if (getEnemy(e.defId).tier === 'boss') return;
        const scale = 3 / Math.max(3, dist(e.x, e.z, center.x, center.z));
        const end = ctx.nav.moveCircle(e.x, e.z, e.radius, (center.x - e.x) * scale, (center.z - e.z) * scale);
        e.x = end.x;
        e.z = end.z;
        e.repathTimer = 0;
      });
      break;
    }
    case 'borrow_time':
      if (p.geneActiveTimer || p.stasisTimer) return warn(ctx, '时间已经减速');
      if (p.geneCharge < 25) return warn(ctx, '借一秒需要 25 点潜能');
      p.geneCharge -= 25;
      p.stasisTimer = 3;
      break;
  }
  p.techniqueCooldown = def.cooldown * factor;
  events.emit('toast', { level: 'success', text: message });
}

export function updateAbilities(ctx: RunContext, input: InputState) {
  if (!input.techniquePressed && !input.skillPressed) return;
  const { player: p, events } = ctx;
  const factor = hasPassiveItemEffect(p, 'timepiece') ? .75 : 1;
  if (input.techniquePressed) useTechnique(ctx, input, factor);
  if (!input.skillPressed) return;
  const def = getBloodline(p.bloodlineId);
  if (!def.activeSkillId) return warn(ctx, '当前血统没有主动技能');
  if (p.activeSkillCooldown > 0) return warn(ctx, `${def.activeSkillName}冷却中`);
  switch (def.activeSkillId) {
    case 'eye_of_heaven':
      if (p.spirit < 15) return warn(ctx, '天眼通需要 15 灵力');
      p.spirit -= 15;
      p.eyeOfHeavenTimer = 6;
      break;
    case 'bastion':
      if (p.shield >= 55) return warn(ctx, '已有更强的护盾');
      shield(p, 55, 8);
      break;
    case 'tailwind':
      p.stamina = p.maxStamina;
      p.dashCooldown = 0;
      p.invulnTimer = Math.max(p.invulnTimer, 1);
      break;
    case 'fire_ring':
      if (p.spirit < 20) return warn(ctx, '焚羽需要 20 灵力');
      p.spirit -= 20;
      pulse(ctx, p, 5, e => applyDamageToEnemy(ctx, e, 80, 'fire', 0, 0, false));
      events.emit('explosion', { x: p.x, z: p.z, radius: 5 });
      break;
    case 'dream':
      pulse(ctx, p, 6, e => {
        applyDamageToEnemy(ctx, e, 45, 'mental', 0, 0, false);
        p.sanity = Math.min(p.maxSanity, p.sanity + 10);
      });
      break;
    case 'recycle':
      if (p.spirit < 12) return warn(ctx, '拆件需要 12 灵力');
      if (p.shield >= 30 && (p.geneActiveTimer || p.geneCharge >= 100)) return warn(ctx, '无需拆件');
      p.spirit -= 12;
      shield(p, 30, 10);
      addGeneCharge(p, 15);
      break;
    case 'meow':
      pulse(ctx, p, 5, e => { e.slowTimer = Math.max(e.slowTimer, 5); });
      events.emit('novelty', { cue: 'cat' });
      break;
    default: return;
  }
  p.activeSkillCooldown = (def.activeSkillCooldown ?? 18) * factor;
  events.emit('toast', { level: 'success', text: def.activeSkillName + (p.eyeOfHeavenTimer ? ' · 透视 6 秒' : ' · 已发动') });
}

function throwTarget(p: PlayerState, input: InputState) {
  const distance = Math.min(7.5, dist(p.x, p.z, input.aimX, input.aimZ));
  return { x: p.x + Math.cos(p.facingAngle) * distance, z: p.z + Math.sin(p.facingAngle) * distance };
}

function finishHealing(ctx: RunContext, index: number) {
  const { player: p, events } = ctx;
  const slot = p.consumables[index];
  if (!slot) return;
  const def = getConsumable(slot.id);
  if (def.effectType !== 'heal') return;
  const restored = Math.min(p.maxHp - p.hp, def.effectValue);
  const cleared = Math.min(p.viralToxin, 50);
  p.hp += restored;
  p.viralToxin -= cleared;
  p.consumables = consumeOne(p.consumables, index);
  events.emit('heal', { x: p.x, z: p.z, amount: restored });
  const effects = [];
  if (restored > 0) effects.push(`生命 +${restored}`);
  if (cleared > 0) effects.push(`病毒 -${Math.ceil(cleared)}`);
  events.emit('toast', { level: 'success', text: effects.join(' · ') || '止血完成' });
}

// Channelled healing spends the item on completion. Immediate effects only
// spend a charge after their preconditions have passed.
export function updateConsumables(ctx: RunContext, input: InputState, dt: number) {
  const { player: p, events } = ctx;
  if (p.useItemSlot !== null) {
    const index = p.useItemSlot;
    p.useItemTimer = Math.max(0, p.useItemTimer - dt);
    if (p.useItemTimer > 0) return;
    p.useItemSlot = null;
    finishHealing(ctx, index);
  }

  const index = input.consumableSlotPressed;
  if (index === null) return;
  const slot = p.consumables[index];
  if (!slot) return;
  const def = getConsumable(slot.id);
  const { effectValue: value } = def;
  let message: string | null = def.name;
  switch (def.effectType) {
    case 'substitute_death':
      events.emit('toast', { level: 'info', text: '【替死纸人】为被动道具，携带在快捷栏中即自动生效。' });
      return;
    case 'heal':
      if (p.hp >= p.maxHp && p.viralToxin <= 0) {
        events.emit('toast', { level: 'info', text: '生命值已满，无需使用止血喷雾' });
        return;
      }
      p.useItemTimer = def.useTime;
      p.useItemSlot = index;
      return;
    case 'grenade': {
      const target = throwTarget(p, input);
      ctx.grenades.push({
        id: ctx.nextEntityId(), x: p.x, z: p.z, startX: p.x, startZ: p.z,
        targetX: target.x, targetZ: target.z, fuseTimer: def.duration, maxFuse: def.duration,
        damage: value, radius: def.radius,
      });
      events.emit('toast', { level: 'warning', text: '高爆破片手雷已投出！' });
      message = null;
      break;
    }
    case 'flare': {
      const target = throwTarget(p, input);
      const at = ctx.nav.resolveCircleCollision(target.x, target.z, .25);
      ctx.flares.push({ id: ctx.nextEntityId(), ...at, radius: def.radius, remainingSec: def.duration });
      events.emit('flare_deployed', { ...at, radius: def.radius });
      message = null;
      break;
    }
    case 'seal_ghost': {
      const at = throwTarget(p, input);
      let hits = 0;
      for (const enemy of ctx.enemies) {
        if (enemy.hp <= 0 || dist(at.x, at.z, enemy.x, enemy.z) > def.radius + enemy.radius) continue;
        stun(enemy, def.duration);
        applyDamageToEnemy(ctx, enemy, 25, 'occult', 0, 0, false);
        hits++;
      }
      events.emit('seal_cast', { ...at, radius: def.radius });
      message = hits ? `镇魂定身符命中 ${hits} 个目标（定身 ${def.duration}s）！` : '镇魂符已掷出';
      break;
    }
    case 'shield':
      p.shield = value;
      p.shieldTimer = def.duration;
      events.emit('toast', { level: 'info', text: `光学护盾展开：+${value} 临时护盾（持续 ${def.duration}s）` });
      message = null;
      break;
    case 'restore_spirit':
      if (p.spirit >= p.maxSpirit) return warn(ctx, '灵力已满');
      p.spirit = Math.min(p.maxSpirit, p.spirit + value);
      break;
    case 'restore_sanity':
      if (p.sanity >= p.maxSanity) return warn(ctx, '理智已满');
      p.sanity = Math.min(p.maxSanity, p.sanity + value);
      break;
    case 'purify':
      if (!p.viralToxin) return warn(ctx, '当前没有尸毒积累');
      p.viralToxin = Math.max(0, p.viralToxin - value);
      break;
    case 'coffee':
      p.stamina = p.maxStamina;
      p.hasteTimer = Math.max(p.hasteTimer, def.duration);
      break;
    case 'charge':
      if (p.geneActiveTimer || p.geneCharge >= 100) return warn(ctx, '目前无法充能');
      p.geneCharge = Math.min(100, p.geneCharge + value);
      break;
    case 'ice':
      pulse(ctx, p, def.radius, e => {
        e.slowTimer = Math.max(e.slowTimer, def.duration);
        applyDamageToEnemy(ctx, e, value, 'occult', 0, 0, false);
      });
      break;
    case 'air_horn': {
      const at = aim(ctx, input, 7.5);
      ctx.alertEnemiesAt(at.x, at.z, value);
      events.emit('sound_ripple', { ...at, radius: value, source: 'player', intensity: 1 });
      events.emit('novelty', { cue: 'duck' });
      pulse(ctx, at, def.radius, e => stun(e, def.duration));
      message = '嘎！浴鸭申请加入调查。';
      break;
    }
    case 'stasis':
      if (p.geneActiveTimer || p.stasisTimer) return warn(ctx, '时间已经减速');
      p.stasisTimer = value;
      break;
    case 'feast':
      if (p.hp >= p.maxHp && p.spirit >= p.maxSpirit && p.sanity >= p.maxSanity) return warn(ctx, '已经吃饱了');
      heal(ctx, value);
      p.spirit = Math.min(p.maxSpirit, p.spirit + value);
      p.sanity = Math.min(p.maxSanity, p.sanity + value);
      break;
    case 'blink':
      p.dashCooldown = 0;
      p.invulnTimer = Math.max(p.invulnTimer, value);
      break;
    case 'bargain':
      if (p.hp >= p.maxHp) return warn(ctx, '生命已满');
      if (ctx.quest.pointsEarnedInRun < 100) return warn(ctx, '本局战斗与搜刮收益不足 100 点');
      ctx.quest.pointsEarnedInRun -= 100;
      heal(ctx, value);
      message += ' · 本局收益 −100';
      break;
    case 'sweep': {
      const count = clearShots(ctx, def.radius, false);
      if (!count) return warn(ctx, '附近没有可清除的飞弹');
      p.spirit = Math.min(p.maxSpirit, p.spirit + value * count);
      message += ` · 清除 ${count} 枚`;
      events.emit('seal_cast', { x: p.x, z: p.z, radius: def.radius });
      break;
    }
  }
  p.consumables = consumeOne(p.consumables, index);
  if (message) events.emit('toast', { level: 'success', text: message });
}
