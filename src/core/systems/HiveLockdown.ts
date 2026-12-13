import type { DungeonDef } from '@/data';
import { WARDS } from '@/data/dungeons/city';
import { resupply } from '../city/Market';
import type { HiveLockdown, InteractableEntity } from '../types';
import { heal, stun } from './AbilitySystem';
import { applyDamageToPlayer, type CombatContext } from './CombatSystem';
import { completeSideQuest } from './QuestSystem';
import { refreshExtraction } from './RouteSystem';

export const PURGE_RADIUS = 3.2;
export const PURGE_WARNING = 2.4;

// The three buried telephone exchanges mirror the three rows of districts.
// A late signer gets the last word, even if their request was picked up first.
export function phoneRelay(id: string, contacts: HiveLockdown['contacts']) {
  const row = id === 'res_pulse' ? 0 : id === 'res_dream' ? 1 : 2;
  const callers = contacts.filter(n => Math.floor(n / 3) === row).map(n => WARDS[n]!);
  const count = callers.length;
  const amount = count * (row === 1 ? 15 : 12);
  const benefit = !count ? '无人应答' : row === 0 ? '护盾 +' + amount :
    row === 1 ? '感知敌人 ' + amount + ' 秒' : '弹药与灵力 +' + amount;
  return { row, callers, amount, benefit };
}

function reconnect(ctx: CombatContext, lock: HiveLockdown, pillar: InteractableEntity) {
  const { player, events, quest } = ctx;
  const { row, callers, amount, benefit } = phoneRelay(pillar.id, lock.contacts);
  const speaker = callers.at(-1);
  let reply = '电话响了很久。没有人接。';
  if (speaker) {
    if (row === 0) {
      player.shield += amount;
      player.shieldTimer = Math.max(player.shieldTimer, 90);
    } else if (row === 1) player.eyeOfHeavenTimer += amount;
    else {
      resupply(player, amount);
      player.spirit = Math.min(player.maxSpirit, player.spirit + amount);
    }
    reply = '接通了' + callers.map(c => c.caller).join('、') + '。\n' + speaker.caller + '说，“' + speaker.callback + '”';
    events.emit('telephone', { strength: .7 });
    events.emit('toast', { level: 'success', text: speaker.caller + '回电 · ' + benefit });
  }
  if (pillar.noteTitle && pillar.noteBody) quest.discoveredNotes.push({
    id: pillar.id, title: pillar.noteTitle, body: pillar.noteBody + '\n\n' + reply, roomName: pillar.roomName,
  });
}

function discharge(ctx: CombatContext, center: { x: number; z: number }, radius: number) {
  const { x, z } = center;
  ctx.events.emit('seal_cast', { x, z, radius });
  for (const enemy of ctx.enemies) {
    if (enemy.hp > 0 && Math.hypot(enemy.x - x, enemy.z - z) <= radius) stun(enemy, 4.5);
  }
}

// Targeting samples the current location once. Walking away, rolling and
// luring a pursuing enemy into the circle are all valid, including at 0 kills.
export function updateLockdown(ctx: CombatContext, dungeon: DungeonDef, items: InteractableEntity[], dt: number) {
  const { quest, player, events } = ctx;
  const lock = quest.lockdown;
  if (!lock) return false;
  if (quest.flags.scanned && !quest.flags.coldBurst) {
    quest.flags.coldBurst = true;
    const scanner = items.find(i => i.id === 'hive_scan')!;
    discharge(ctx, scanner, 9);
    events.emit('toast', { level: 'success', text: '冷链卸压 · 检验站周围的感染者已冻结' });
  }
  if (lock.broken === 3) return false;
  const final = quest.committedRoute && !quest.bossesKilled.length
    && (!quest.extractionActive || quest.extractionRemainingSec > 0)
    && (quest.committedRoute !== 'alternate' || quest.flags.scanned);
  const pillar = lock.active ? items.find(i => i.id === lock.active) : undefined;
  if (!pillar && !final) {
    lock.pulse = null;
    return false;
  }
  if (!lock.pulse) {
    if (pillar && Math.hypot(pillar.x - player.x, pillar.z - player.z) > 13) {
      lock.active = null;
      events.emit('toast', { level: 'info', text: '已断开共振柱 · 过载进度保留' });
      return false;
    }
    lock.delay -= dt;
    if (lock.delay <= 0) {
      lock.pulse = { x: player.x, z: player.z, remaining: PURGE_WARNING };
      events.emit('purge_lock', { x: player.x, z: player.z });
    }
    return false;
  }

  const pulse = lock.pulse;
  pulse.remaining -= dt;
  if (pulse.remaining > 0) return false;
  const { x, z } = pulse;
  const inside = (p: { x: number; z: number }) => Math.hypot(x - p.x, z - p.z) <= PURGE_RADIUS;
  lock.pulse = null;
  lock.delay = pillar ? 4.2 : 6;
  events.emit('seal_cast', { x, z, radius: PURGE_RADIUS });
  let overload = 1;
  for (const enemy of ctx.enemies) {
    if (enemy.hp <= 0 || !inside(enemy)) continue;
    stun(enemy, enemy.defId === 'tyrant_zero' ? 1.3 : 3);
    enemy.tell = undefined;
    overload = 2;
  }
  if (inside(player) && applyDamageToPlayer(ctx, 14, 'mental', { id: 'hive_purge', name: '蜂巢消杀' }).died) return true;
  if (!pillar) return false;
  if (!inside(pillar)) {
    events.emit('toast', { level: 'info', text: '消杀偏离 · 等下一次锁定前靠近柱心' });
    return false;
  }
  const hits = Math.min(lock.layers, (lock.hits[pillar.id] ?? 0) + overload);
  lock.hits[pillar.id] = hits;
  if (hits < lock.layers) {
    events.emit('toast', { level: 'success', text: (overload > 1 ? '感染者反冲 · ' : '') + pillar.label + '　' + hits + '/' + lock.layers });
    return false;
  }

  lock.active = null;
  pillar.completed = true;
  lock.broken++;
  reconnect(ctx, lock, pillar);
  heal(ctx, 30);
  discharge(ctx, pillar, 8);
  refreshExtraction(quest);
  if (lock.broken === 3) {
    const bonus = dungeon.sideQuests.find(s => s.id === 'hive_silence');
    if (bonus) completeSideQuest(quest, bonus, events);
  }
  const response = lock.broken === 1 ? '“护士，七号醒了。” 还有一座。'
    : lock.broken === 2 ? '“七号，就是你。” 封锁解除，按 Tab 选择出路。'
    : '全部过载 · 消杀系统离线';
  events.emit('toast', { level: 'success', text: response });
  return false;
}
