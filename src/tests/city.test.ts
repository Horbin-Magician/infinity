import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { createEmptyInput, type InputState } from '@/core/InputState';
import type { Vec2 } from '@/core/math/vec2';
import { ENTRANCES, STRUCTURES, WARDS } from '@/data/dungeons/city';
import { LOST_PROPERTY } from '@/data/dungeons/lostProperty';
import { lot, type Building } from '@/core/city/CityMap';
import { GUARD_SEC, LISTEN_SEC } from '@/core/city/Dispatch';
import type { CityPoint } from '@/core/city/CitySystem';
import { cityGoals } from '@/ui/hud/cityNavigation';
import { ventilation } from '@/core/systems/RouteSystem';

function street(seed = 42) {
  const w = new GameWorld({ storage: null, seed });
  w.enterHub();
  w.startDungeon();
  const city = w.city!, p = w.player!, nav = w.nav!, q = w.quest!;
  const place = (at: Vec2) => { p.x = at.x; p.z = at.z; };
  const point = (role: CityPoint['role'], ward?: number) =>
    city.points.find(t => t.role === role && !t.completed && (ward == null || t.building.ward === ward))!;
  const use = (at: CityPoint, quiet = false) => {
    place(at);
    expect(city.nearby()?.entity.id).toBe(at.id);
    city.interact(quiet);
  };
  const wall = (b: Building) => nav.gridToWorldCenter(b.gx, b.gz);
  const tick = (input: Partial<InputState> = {}) => w.tick(.05, { ...createEmptyInput(), ...input });
  return { w, city, p, q, nav, place, point, use, wall, tick };
}

describe('the streets before the hive', () => {
  it('opens by the clock without a route, modal, or underground mechanics', () => {
    const { w, city, p, q, point, tick, place } = street();
    expect(w.getCurrentRoomName()).toBe('钟楼广场');
    expect(w.paused).toBe(false);
    expect(w.activeNoteModal).toBeNull();
    expect(w.getSnapshot().toasts).toHaveLength(0);
    expect(q.timeRemainingSec).toBe(35 * 60);
    expect(cityGoals(city, p, null)).toEqual([]);
    expect(city.nearby()).toBeNull();
    expect(w.rules!.activeRules).toEqual(['acoustic_horde']);
    expect(w.startEcho()).toBe(false);
    expect(w.nav!.tiles.includes('extraction')).toBe(false);
    const rings: number[] = [];
    w.events.on('telephone', e => rings.push(e.strength));
    for (let i = 0; i < 65; i++) tick();
    expect(rings).toHaveLength(1);
    place(point('phone', 4));
    tick({ interactPressed: true });
    expect(w.activeNoteModal?.title).toContain(WARDS[4]!.caller);
    expect(cityGoals(city, p, null)).toHaveLength(3);
    const now = q.timeRemainingSec;
    tick({ firePressed: true });
    expect(q.timeRemainingSec).toBe(now);
    w.closeNoteModal();
    w.toggleWatch(true);
    tick();
    expect(q.timeRemainingSec).toBeCloseTo(now - .05 * .15);
    w.toggleWatch(false);
    w.togglePause(true);
    const elapsed = city.elapsed;
    tick();
    expect(city.elapsed).toBe(elapsed);
  });

  it.each([42, 17, 968])('connects every address, job, side entrance and street spawn in seed %d', seed => {
    const { city, nav, p } = street(seed);
    expect(city.buildings).toHaveLength(81);
    expect(city.shops.size).toBe(18);
    expect(city.buildings.filter(b => b.nest)).toHaveLength(9);
    expect(new Set(city.points.map(t => t.id)).size).toBe(city.points.length);
    expect(new Set(city.buildings.flatMap(b => b.shop ?? [])).size).toBe(6);
    const start = nav.worldToGrid(p.x, p.z);
    const visited = new Set([start.gz * nav.width + start.gx]);
    for (const id of visited) {
      for (const next of [id-1, id+1, id-nav.width, id+nav.width]) {
        if (!visited.has(next) && nav.tiles[next] === 'floor') visited.add(next);
      }
    }
    expect(visited.size).toBe(nav.tiles.filter(t => t !== 'wall').length);
    const reachable = (gx: number, gz: number) => visited.has(gz * nav.width + gx);
    for (const t of [...city.points, ...city.def.spawns]) expect(reachable(t.gridX, t.gridZ), t.id).toBe(true);
    for (const b of city.buildings) {
      expect(reachable(b.doorX, b.gz+2), b.name).toBe(true);
      expect(reachable(b.doorX, b.gz+b.h+1), b.name).toBe(true);
      expect(b.maxHp).toBe(STRUCTURES[b.tier]!.hp);
      expect(b.walls.every(i => nav.tiles[i] === 'wall')).toBe(true);
    }
    for (const [ward, data] of WARDS.entries()) {
      expect(data.jobs).toHaveLength(3);
      for (const job of data.jobs) {
        expect(new Set(job.plots).size).toBe(job.plots.length);
        expect(job.plots.every(i => city.buildings[lot(ward, i)]?.ward === ward)).toBe(true);
      }
    }
  });

  it('can tear down every address exactly once and keep phones, loot, deliveries and exits usable', () => {
    const { w, nav, city, q, wall, point, use, place } = street();
    const tickets = city.wallet.tickets;
    expect(new Set(city.buildings.map(b => b.hp)).size).toBe(4);
    for (const b of city.buildings) {
      const hit = wall(b), before = nav.topologyRevision;
      city.impact(hit, b.hp - 1);
      expect(b.hp).toBe(1);
      expect(nav.isWalkable(b.gx, b.gz)).toBe(false);
      city.impact(hit, 1);
      expect(city.buildingAt(hit)).toBeUndefined();
      expect(nav.topologyRevision).toBeGreaterThan(before);
      expect(b.walls.every(i => nav.tiles[i] === 'floor' && city.def.layout[Math.floor(i/nav.width)]![i%nav.width] === '.')).toBe(true);
      const after = city.drops.length;
      city.impact(hit, 200);
      expect(city.drops.length).toBe(after);
    }
    expect(city.stats.demolished).toBe(81);
    expect(city.points.some(t => !t.completed && t.role === 'shop')).toBe(false);
    expect(city.points.filter(t => t.role === 'gate' && !t.completed)).toHaveLength(3);
    expect(nav.tiles.filter(t => t === 'wall')).toHaveLength(2 * (nav.height + nav.width) - 4);
    expect(city.drops.filter(t => t.kind === 'core')).toHaveLength(9);
    for (const drop of city.drops.filter(d => d.kind === 'core' || d.kind === 'tickets')) {
      place(drop);
      city.tick(.2, false);
    }
    expect(city.wallet.tickets).toBeGreaterThan(tickets);
    expect(city.stats.cores).toBe(9);
    expect(q.completedSideQuestIds.filter(i => i === 'city_nests')).toHaveLength(1);
    use(point('phone', 4));
    w.closeNoteModal();
    use(point('work'));
    expect(city.active?.step).toBe(1);
    for (let i = 0; i < 3; i++) {
      use(point('pickup'));
      use(point('delivery'));
      city.tick(43, false);
    }
    expect(city.stats.deliveries).toBe(3);
    expect(q.completedSideQuestIds).toContain('city_aid');
    expect(city.canDescend).toBe(false);
    city.stats.signed = 6;
    use(point('gate', 1));
    expect(w.descend()).toBe(true);
  });

  it('resolves real shots, swings, and a single blast per building against the same collision cells', () => {
    const { w, city, p, nav, place, tick } = street();
    w.enemies = [];
    const b = city.buildings[lot(4, 4)]!;
    const target = nav.gridToWorldCenter(b.gx+1, b.gz);
    place(nav.gridToWorldCenter(b.gx+1, b.gz-1));
    const fire = { aimX: target.x, aimZ: target.z, fireDown: true };
    tick(fire);
    const first = b.hp;
    expect(first).toBeLessThan(b.maxHp);
    expect(city.lastHit).toBe(b);
    tick({ switchWeaponPressed: true });
    for (let i = 0; i < 9; i++) tick(fire);
    expect(p.activeWeaponSlot).toBe(1);
    expect(b.hp).toBeLessThan(first);
    const hp = b.hp;
    city.blast(target, 4.2, 40);
    expect(hp - b.hp).toBe(100);
    city.wallet.breaker = true;
    city.blast(target, 4.2, 40);
    expect(hp - b.hp).toBe(300);
    expect(nav.hasLineOfSight(p.x, p.z, target.x, target.z + nav.tileSize)).toBe(false);
    for (let i = 0; i < 300 && b.hp; i++) tick(fire);
    expect(b.hp).toBe(0);
    expect(nav.hasLineOfSight(p.x, p.z, target.x, target.z + nav.tileSize)).toBe(true);
  });

  it('charges the local wallet only after a valid sale and honours shop 0 and limited stock', () => {
    const { w, p, city, use, point, wall, place } = street();
    const shop = point('shop', 0);
    expect(shop.building.id).toBe(0);
    const points = w.save.points;
    expect(w.buyInCity(0)).toMatch(/关闭/);
    use(shop);
    expect(w.buyInCity(0)).toMatch(/不足/);
    expect(city.wallet.tickets).toBe(12);
    city.incident = { type:'sale', remaining: 20, name:'', detail:'' };
    expect(w.buyInCity(0)).toBeNull();
    expect(city.wallet.breaker).toBe(true);
    expect(city.wallet.tickets).toBe(5);
    expect(w.buyInCity(0)).toMatch(/售罄/);
    w.closeNoteModal();
    const clinic = point('shop', 1);
    use(clinic);
    expect(w.buyInCity(0)).toMatch(/已满/);
    const duck = { id: 'duck', count: 1 };
    p.consumables = [duck, duck, duck, duck];
    expect(w.buyInCity(1)).toMatch(/已满/);
    expect(city.wallet.tickets).toBe(5);
    p.hp -= 25;
    expect(w.buyInCity(0)).toBeNull();
    expect(city.wallet.tickets).toBe(3);
    expect(p.hp).toBe(p.maxHp);
    place(shop);
    expect(w.buyInCity(0)).toMatch(/关闭/);
    place(clinic);
    city.impact(wall(clinic.building), 5000);
    expect(w.buyInCity(0)).toMatch(/关闭/);
    expect(w.save.points).toBe(points);
    expect(street().city.shops.get(0)![0]!.stock).toBe(1);
  });

  it('hides one local story per district, protects a full bag and applies each choice once', () => {
    const { city, w, p, q, point, use, wall } = street();
    const hidden = (seed: number) => street(seed).city.points.filter(t => t.role === 'lost').map(t => t.id);
    expect(hidden(42)).toEqual(hidden(42));
    expect(hidden(42)).not.toEqual(hidden(43));
    expect(hidden(42)).toHaveLength(9);
    use(point('lost', 0));
    expect(w.activeNoteModal?.lostWard).toBe(0);
    const duck = { id: 'duck', count: 1 };
    p.consumables = [duck, duck, duck, duck];
    expect(city.resolveFind(0, true)).toBe('快捷栏已满');
    expect(city.stats.finds).toBe(0);
    p.consumables = [duck, duck, null, duck];
    expect(city.resolveFind(0, true)).toBeNull();
    expect(p.consumables[2]).toEqual({ id: LOST_PROPERTY[0].item, count: 1 });
    expect(city.resolveFind(0, true)).toBeTruthy();
    w.closeNoteModal();
    for (let ward = 1; ward < 9; ward++) {
      const t = point('lost', ward);
      if (ward === 1) city.impact(wall(t.building), 2000);
      use(t);
      expect(city.resolveFind(ward, false)).toBeNull();
      expect(city.perks.has(LOST_PROPERTY[ward]!.perk)).toBe(true);
      expect(city.resolveFind(ward, true)).toBeTruthy();
      w.closeNoteModal();
    }
    expect(city.stats.finds).toBe(9);
    expect(q.discoveredNotes).toHaveLength(9);
    expect(q.completedSideQuestIds.filter(i => i === 'city_lost')).toHaveLength(1);
    expect(p.maxHp).toBe(115);
    expect(city.amplification).toBe(1.2);
    expect(city.quietStreets).toBe(true);
    expect(city.price(city.shops.get(0)![0]!)).toBe(12);
    expect(street().city.perks.size).toBe(0);
  });

  it('retains a partially searched block and a waiting cart when calls change', () => {
    const { w, city, use, point, place, p } = street();
    use(point('phone', 4));
    w.closeNoteModal();
    const pickups = city.points.filter(t => t.role === 'work');
    use(pickups[2]!);
    use(point('phone', 3));
    w.closeNoteModal();
    use(point('phone', 4));
    expect(city.active?.step).toBe(1);
    expect(city.points.some(t => t.id === pickups[2]!.id)).toBe(false);
    use(point('work'));
    use(point('work'));
    use(point('work'), true);
    const cart = city.active!.cart!;
    const x = cart.x, z = cart.z;
    place(point('phone', 3));
    city.tick(1, false);
    expect(cart.stopped).toBe(true);
    use(point('phone', 3));
    city.tick(1, false);
    expect(city.active?.cart).toBeNull();
    use(point('phone', 4));
    expect(city.active?.cart).toBe(cart);
    expect(cart).toMatchObject({ x, z });
    place(cart);
    p.isSneaking = true;
    city.tick(1, false);
    expect(cart.stopped).toBe(false);
    expect(Math.hypot(cart.x - x, cart.z - z)).toBeGreaterThan(0);
    expect(city.masked).toBe(true);
    city.tick(.05, true);
    expect(city.masked).toBe(false);
  });

  it('supports a quiet frequency bypass, paused listening and a demolition shortcut', () => {
    const { w, city, point, use, p, place, wall } = street();
    use(point('phone', 0));
    w.closeNoteModal();
    for (let i = 0; i < 3; i++) use(point('work'));
    const guard = point('work');
    use(guard, true);
    expect(city.active!.job.work).toBe('listen');
    const station = point('work');
    use(station);
    city.tick(2, false);
    expect(city.active!.seconds).toBe(LISTEN_SEC);
    p.isSneaking = true;
    city.tick(2, false);
    expect(city.active!.seconds).toBe(LISTEN_SEC - 2);
    place(guard);
    city.tick(3, false);
    expect(city.active!.seconds).toBe(LISTEN_SEC - 2);
    use(point('phone', 5));
    w.closeNoteModal();
    for (let i = 0; i < 4; i++) use(point('work'));
    const live = point('work');
    use(live);
    place(guard);
    city.tick(1, false);
    expect(city.active!.seconds).toBe(GUARD_SEC);
    city.impact(wall(live.building), 5000);
    city.tick(.1, false);
    expect(city.active!.job.work).toBe('listen');
    expect(city.active!.stage).toBe(2);
  });

  it('suspends care out of range and rewards each beat once', () => {
    const { city, point, use, place, q } = street();
    use(point('pickup'));
    const patient = point('delivery');
    use(patient);
    place(point('phone', 4));
    city.tick(12, false);
    expect(city.care!.remaining).toBe(42);
    const wallet = city.wallet.tickets;
    for (let i = 0; i < 4; i++) {
      place(patient);
      city.tick(i ? 5 : 4, false);
      expect(city.care!.ready).toBe(true);
      use(patient);
      if (city.care) {
        use(patient);
        expect(city.care.synced).toBe(i+1);
      }
    }
    expect(city.parcel).toBeNull();
    expect(city.wallet.tickets - wallet).toBe(20);
    expect(q.discoveredNotes.at(-1)?.id).toBe(patient.id);
  });

  it('deals eight different reproducible events, expires their hooks and applies the chosen reward once', () => {
    const { city, p, use } = street();
    const mirror = street().city;
    const deck = new Set();
    city.tick(54, false);
    expect(city.incident).toBeNull();
    for (let i = 0; i < 8; i++) {
      city.tick(i ? 55 : 1, false);
      mirror.tick(55, false);
      const event = city.incident!;
      expect(event.type).toBe(mirror.incident?.type);
      deck.add(event.type);
      if (event.point) {
        const tickets = city.wallet.tickets;
        p.hp = 12;
        use(event.point);
        if (event.type === 'cargo') expect(city.wallet.tickets).toBe(tickets + 12);
        if (event.type === 'alarm') expect(p.geneCharge).toBe(100);
        if (event.type === 'aid') expect(p.hp).toBe(p.maxHp);
        if (event.type === 'blackout') expect(p.eyeOfHeavenTimer).toBe(50);
        expect(event.point.completed).toBe(true);
        expect(city.incident).toBeNull();
      }
      city.tick(45, false);
      const old = mirror.incident?.point;
      mirror.tick(45, false);
      if (old) expect(old.completed).toBe(true);
      expect(city.incident).toBeNull();
      expect(mirror.incident).toBeNull();
    }
    expect(deck.size).toBe(8);
    expect(city.stats.incidents).toBe(8);
  });

  it('avoids back-to-back repeat events even between decks along the seawall', () => {
    const { city, place, nav } = street();
    let previous;
    for (const gx of [1, nav.width - 2]) for (const gz of [1, nav.height - 2]) {
      const corner = nav.gridToWorldCenter(gx, gz);
      place(corner);
      const deck = new Set();
      for (let i = 0; i < 8; i++) {
        city.tick(100, false);
        const event = city.incident!;
        expect(event.type).not.toBe(previous);
        previous = event.type;
        deck.add(previous);
        if (event.point) expect(Math.hypot(event.point.x - corner.x, event.point.z - corner.z)).toBeLessThan(44);
      }
      expect(deck.size).toBe(8);
    }
  });

  it.each(ENTRANCES)('requires local confirmation and keeps one run across $name', gate => {
    const { w, p, q, city, nav, use, point, place, tick } = street();
    const t = point('gate', gate.ward);
    use(t);
    expect(w.descend()).toBe(false);
    expect(w.city).toBe(city);
    w.closeNoteModal();
    city.stats.signed = gate.id === 'metro' ? 7 : 6;
    if (gate.id !== 'metro') {
      expect(city.available(gate)).toBe(false);
      if (gate.id === 'medical') city.stats.deliveries = 3;
      else city.stats.cores = 6;
    }
    expect(w.descend()).toBe(false);
    use(t);
    place(point('phone', 0));
    expect(w.descend()).toBe(false);
    place(t);
    const ammo = p.weapons[0].reserveAmmo;
    const seed = w.expedition!.seed;
    p.hp = 42;
    p.maxHp += 25;
    q.timeRemainingSec -= 843;
    expect(w.descend()).toBe(true);
    expect(w.city).toBeNull();
    expect(w.descend()).toBe(false);
    expect(w.quest).toBe(q);
    expect(w.player).toBe(p);
    expect(p.maxHp).toBe(125);
    expect(q.cityRecord?.entrance).toBe(gate.id);
    expect(q.timeRemainingSec).toBe(1257);
    expect(w.expedition!.seed).toBe(seed);
    expect(w.nav).not.toBe(nav);
    expect(w.nav!.isWalkable(gate.spawn[0], gate.spawn[1])).toBe(true);
    expect(w.nav!.worldToGrid(p.x,p.z)).toEqual({ gx:gate.spawn[0], gz:gate.spawn[1] });
    expect(w.rules!.activeRules).toContain('viral_air');
    expect(w.echo?.status).toBe('available');
    expect(w.interactables.some(t => t.kind === 'city')).toBe(false);
    expect(ventilation(q)).toBe(gate.id === 'metro' ? .5 : 0);
    expect(p.hp).toBe(gate.id === 'medical' ? p.maxHp : 42);
    expect(!!q.flags.hive_access_code).toBe(gate.id === 'medical');
    expect(p.shield).toBe(gate.id === 'freight' ? 60 : 0);
    expect(p.weapons[0].reserveAmmo - ammo).toBe(gate.id === 'freight' ? 48 : 0);
    tick();
    expect(w.phase).toBe('dungeon');
    expect(q.timeRemainingSec).toBeCloseTo(1256.95);
  });
});
