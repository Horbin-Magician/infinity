import type { GameWorld } from '@/core/GameWorld';
import { createEmptyInput, type InputState } from '@/core/InputState';
import type { Vec2 } from '@/core/math/vec2';
import { ENTRANCES, type Entrance } from '@/data/dungeons/city';
import { findNearbyInteractable } from '@/core/systems/QuestSystem';
import { PURGE_RADIUS } from '@/core/systems/HiveLockdown';
import { isSealed } from '@/core/systems/RouteSystem';
import { milestones, planRoute, type Route } from '@/ui/hud/navigation';

function respond(w: GameWorld, input: InputState, sneak: boolean, distance: (v: Vec2) => number) {
  const p = w.player!, nav = w.nav!;
  const danger = w.enemies.find(e => e.state === 'windup' && e.windupTimer <= .13 && distance(e) < 2.65);
  if (danger && (!input.moveX && !input.moveZ)) {
    input.moveX = p.x - danger.x;
    input.moveZ = p.z - danger.z;
  }
  input.dashPressed = !!danger;
  if (p.hp < 54 && !p.useItemTimer && p.consumables[0]?.id === 'med_spray') input.consumableSlotPressed = 0;
  if (!sneak) {
    const e = w.enemies.filter(e => distance(e) < 11 && nav.hasLineOfSight(p.x, p.z, e.x, e.z))
      .sort((a, b) => distance(a) - distance(b))[0];
    const gun = p.weapons[0];
    if (e) {
      input.aimX = e.x;
      input.aimZ = e.z;
      input.fireDown = distance(e) < (p.activeWeaponSlot ? 2.7 : 11);
    }
    if (p.activeWeaponSlot && gun.reserveAmmo > 0) input.switchWeaponPressed = true;
    else if (!p.activeWeaponSlot && !gun.ammoInMag) {
      if (gun.reserveAmmo) input.reloadPressed = true;
      else input.switchWeaponPressed = true;
    }
  }
}

// Pilot the surface through movement and interaction input. Do not advance
// clocks, teleport actors or edit quest or inventory state.
export function crossCity(w: GameWorld, sneak = false, via: Entrance['id'] = 'metro', allWards = false) {
  if (!w.city) return 0;
  const p = w.player!, nav = w.nav!, city = w.city;
  const distance = (v: Vec2) => Math.hypot(v.x - p.x, v.z - p.z);
  let path: Vec2[] = [], key = '';
  const order = [4, 7, 6, 3, 0, 1, 2, 5, 8];
  const gate = ENTRANCES.find(e => e.id === via)!;
  const supplies = sneak ? ['outfit', 'clinic'] : [];
  let nextNest: (Vec2 & { id: string; building: number }) | undefined;
  const nextGoal = (): Vec2 & { id: string } => {
    if (city.mission) return city.mission;
    if (city.available(gate) && (!allWards || city.stats.signed === order.length)) {
      const shop = supplies.length && city.points.find(t => !t.completed && t.role === 'shop' && t.building.shop === supplies[0]);
      if (shop) return shop;
      return city.points.find(t => t.role === 'gate' && t.label === gate.name)!;
    }
    if (city.stats.signed < (allWards ? order.length : 6) || via === 'metro') {
      return city.points.find(t => t.role === 'phone' && t.building.ward === order[city.stats.signed])!;
    }
    if (via === 'medical') return city.parcel ?? city.points.filter(t => !t.completed && t.role === 'pickup')
      .sort((a, b) => distance(a) - distance(b))[0]!;
    const core = city.drops.find(d => d.kind === 'core');
    if (core) return { ...core, id: 'core/' + core.id };
    if (!nextNest || !city.buildings[nextNest.building]?.hp) {
      nextNest = city.buildings.filter(b => b.nest && b.hp).map(b => ({
        ...nav.gridToWorldCenter(b.gx + 1, b.gz + b.h), id: 'wall/' + b.id, building: b.id,
      })).sort((a, b) => distance(a) - distance(b))[0];
    }
    return nextNest!;
  };
  for (let frame = 0; frame < 45000 && w.city && w.phase === 'dungeon'; frame++) {
    if (w.activeNoteModal?.entrance) {
      if (!w.descend()) throw new Error('Gate denied');
      return city.elapsed;
    }
    if (w.activeNoteModal?.shopId !== undefined) {
      const kind = supplies.shift();
      w.buyInCity(0);
      if (kind === 'clinic') {
        w.buyInCity(1);
        w.buyInCity(1);
      }
    }
    if (w.activeNoteModal) w.closeNoteModal();
    const input = createEmptyInput();
    const call = city.active;
    const goal = nextGoal();
    const cart = call?.cart;
    const target = cart ?? goal;
    const next = [goal.id, call?.stage, call?.step, cart && Math.floor(frame / 7)].join('/');
    if (key !== next || (frame % 15 === 0 && distance(target) > 2)) {
      key = next;
      path = nav.findPath(p.x, p.z, target.x, target.z);
    }
    while (path[0] && distance(path[0]) < .2) path.shift();
    const step = path[0];
    if (step && (!cart || distance(cart) > 1.6)) {
      input.moveX = step.x - p.x;
      input.moveZ = step.z - p.z;
    }
    const nearest = city.nearby();
    input.interactPressed = !call?.live && nearest?.entity.id === goal.id && (!city.care || city.care.ready);
    const chase = w.enemies.some(e => (e.state === 'chase' || e.state === 'windup') && distance(e) < 7);
    input.sneak = (sneak && (!chase || !!cart || distance(target) < 4)) || (call?.job.work === 'listen' && call.live);
    respond(w, input, sneak, distance);
    if (goal === nextNest && distance(goal) < .5 && !chase) {
      input.switchWeaponPressed = !p.activeWeaponSlot;
      input.aimX = goal.x;
      input.aimZ = goal.z - 2;
      input.fireDown = true;
    }
    w.tick(.05, input);
  }
  throw new Error([w.lastRunResult?.outcome, city.elapsed, p.hp, city.stats.signed, key, city.active?.job.title,
    city.active?.progress(), city.location(p), Math.floor(p.x), Math.floor(p.z), 'kills', w.quest?.kills].join(' / '));
}

// Follow the wristwatch to the two nearest remaining resonators, using a
// perpendicular step out of the red circle once the pulse has locked.
export function openHive(w: GameWorld, sneak = false) {
  const q = w.quest!, p = w.player!, nav = w.nav!;
  if (!q.lockdown) return 0;
  const started = q.timeRemainingSec;
  const distance = (v: Vec2) => Math.hypot(v.x - p.x, v.z - p.z);
  let route: Route | null = null;
  for (let frame = 0; frame < 4200 && w.phase === 'dungeon' && isSealed(q); frame++) {
    const input = createEmptyInput();
    const { active, pulse } = q.lockdown;
    if (w.activeNoteModal) w.closeNoteModal();
    if (frame % 16 === 0 || !route?.path.length) {
      route = planRoute(nav, w.dungeon!, p, milestones(w.interactables, w.echo, q), false, active);
    }
    if (!route) throw new Error('No path to the next hive resonator');
    while (route.path[0] && distance(route.path[0]) < .18) route.path.shift();
    const next = route.path[0];
    if (pulse && active) {
      if (distance(pulse) < PURGE_RADIUS + .6) input.moveX = 1;
    } else if (next) {
      input.moveX = next.x - p.x;
      input.moveZ = next.z - p.z;
    }
    input.interactPressed = !active && findNearbyInteractable(p, w.interactables, q, nav)?.entity.id === route.target.id;
    input.sneak = sneak && !pulse && !w.enemies.some(e => e.state === 'chase' && distance(e) < 8);
    respond(w, input, sneak, distance);
    w.tick(.05, input);
  }
  if (isSealed(q)) throw new Error([w.lastRunResult?.outcome, w.getCurrentRoomName(),
    'hp', p.hp, q.fatalHit?.name, JSON.stringify(q.lockdown), Math.round(q.timeRemainingSec)].join(' / '));
  return started - q.timeRemainingSec;
}
