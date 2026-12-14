import { getConsumable, type DungeonDef } from '@/data';
import { ENTRANCES, PATIENTS, STRUCTURES, WARDS, type Entrance } from '@/data/dungeons/city';
import { Care, CARE_RADIUS } from './Care';
import { LOST_PROPERTY, type CityPerk } from '@/data/dungeons/lostProperty';
import { createRng, distSq, type Vec2 } from '../math/vec2';
import type { EventBus } from '../EventBus';
import type { GridNav } from '../nav/GridNav';
import type { CityRecord, InteractableEntity, LoreNoteEntry, PlayerState, QuestRuntimeState } from '../types';
import { completeSideQuest } from '../systems/QuestSystem';
import { INTERACT_RANGE } from '../systems/InteractionSystem';
import { demolish, district, lot, type buildCity, type Building } from './CityMap';
import { Dispatch, GUARD_RADIUS, GUARD_SEC, LISTEN_RADIUS, TASK_HINTS } from './Dispatch';
import { grantItem, resupply, stockShop, type Goods, type Wallet } from './Market';

type Role = 'phone' | 'work' | 'shop' | 'cache' | 'gate' | 'pickup' | 'delivery' | 'incident' | 'lost';
export interface CityPoint extends InteractableEntity {
  kind: 'city';
  role: Role;
  building: Building;
  gridX: number;
  gridZ: number;
}
type Loot = 'tickets' | 'core' | 'med' | 'ammo' | 'shield' | 'charge' | 'spirit' | 'rare';
export interface Drop extends Vec2 { id: number; kind: Loot; amount: number }
const LOOT = ['tickets', 'med', 'ammo', 'shield', 'charge', 'spirit'] as const;

const INCIDENTS = {
  cargo: ['偏航空投', '取走空投箱，获得弹药和代金券。'],
  aid: ['流动诊所', '前往急救车，免费恢复生命和灵力。'],
  sale: ['末班清仓', '所有营业商店半价。'],
  rain: ['暴雨掩护', '雨声淹没了跑步声。'],
  surge: ['电网回光', '引导车、守频和收听加快 50%。'],
  alarm: ['防空警报', '感染者正在追逐警笛，远离声源或趁乱回收电池。'],
  blackout: ['白塔停电', '附近爬行者出没，拾取应急灯照出敌人的位置。'],
  trader: ['旧货回收', '趁收购员还在，回收建筑可获得双倍代金券。'],
} as const;
type Incident = keyof typeof INCIDENTS;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
interface CityContext {
  player: PlayerState;
  quest: QuestRuntimeState;
  nav: GridNav;
  events: EventBus;
  open: (note: LoreNoteEntry) => void;
  wave: (center: Vec2, count: number, fast: boolean) => void;
  noise: (center: Vec2, radius: number) => void;
}

export class CitySystem {
  readonly points: CityPoint[] = [];
  readonly drops: Drop[] = [];
  readonly shops = new Map<number, Goods[]>();
  readonly calls = new Map<number, Dispatch>();
  readonly signatures: number[] = [];
  readonly buildings: Building[];
  readonly stats: CityRecord = { signed: 0, finds: 0, deliveries: 0, cores: 0, demolished: 0, incidents: 0 };
  readonly perks = new Set<CityPerk>();
  private quietStreetsUntil = 0;
  readonly wallet: Wallet = { tickets: 12, breaker: false, amplifier: false, vest: false, boots: false };
  readonly rng: () => number;
  private readonly eventRng: () => number;
  private nextEvent = 55;
  private ringAt = 2.2;
  private deck: Incident[] = [];
  private previousIncident?: Incident;
  private nextDrop = 1;
  private pickupsAfter = 0;
  private quietAfter = 0;
  private incoming = 0;
  private hitTime = 0;
  incident: { type: Incident; name: string; detail: string; remaining: number; point?: CityPoint } | null = null;
  active: Dispatch | null = null;
  parcel: CityPoint | null = null;
  care: Care | null = null;
  lastHit: Building | null = null;
  masked = false;
  revision = 0;
  elapsed = 0;

  constructor(private map: ReturnType<typeof buildCity>, seed: number, private ctx: CityContext, private ammoScale: number) {
    this.rng = createRng(seed ^ 0x7727);
    this.eventRng = createRng(seed ^ 0xe733);
    this.buildings = map.buildings;
    ctx.quest.cityRecord = this.stats;
    const hidden = createRng(seed ^ 0x1e77);
    const secrets = WARDS.map(() => 1 + Math.floor(hidden() * 7));
    for (const b of this.buildings) {
      if (b.plot === 4) this.place(b, 'phone', '接听电话', b.doorX - 2, b.gz + b.h);
      if (b.shop) {
        this.shops.set(b.id, stockShop(b.shop));
        this.place(b, 'shop', b.name, b.doorX + 1, b.gz + b.h);
        if (b.shop === 'clinic') this.place(b, 'pickup', '领取送药箱', b.doorX - 2, b.gz + b.h);
      }
      if (secrets[b.ward] === b.plot) this.place(b, 'lost', '翻开失物袋', b.gx + 1, b.gz + 1);
      else if (!b.shop || this.rng() < .5) this.place(b, 'cache', '搜索遗留物', b.gx + 1, b.gz + 1);
    }
    for (const e of ENTRANCES) {
      const b = this.buildings[lot(e.ward, e.plot)]!;
      this.place(b, 'gate', e.name, b.doorX + 2, b.gz + b.h);
    }
  }

  get def(): DungeonDef { return this.map.def; }
  get nav() { return this.ctx.nav; }
  get started() { return this.calls.size > 0; }
  get mission() { return this.points.find(p => p.role === 'work' && !p.completed); }
  get bedside() { return !!this.parcel && !!this.care && distance(this.ctx.player, this.parcel) <= CARE_RADIUS; }
  get amplification() {
    return (this.wallet.amplifier ? 1.35 : 1) * (this.perks.has('frequency') ? 1.2 : 1) * (this.incident?.type === 'surge' ? 1.5 : 1);
  }
  get quietStreets() { return this.incident?.type === 'rain' || this.elapsed < this.quietStreetsUntil; }
  get canDescend() { return ENTRANCES.some(e => this.available(e)); }
  available(e: Entrance) {
    const { signed, deliveries, cores } = this.stats;
    return e.id === 'metro' ? signed >= 7 : signed >= 6 && (e.id === 'medical' ? deliveries >= 3 : cores >= 6);
  }
  location(p: Vec2) {
    const { gx, gz } = this.nav.worldToGrid(p.x, p.z);
    const ward = district(gx, gz);
    const b = this.buildings.find(b => b.ward === ward && gx >= b.gx && gx < b.gx + b.w && gz >= b.gz && gz < b.gz + b.h);
    return (WARDS[ward]?.name ?? '临湾市') + (b ? ' · ' + b.name + (!b.hp ? '废墟' : '') : '');
  }
  private place(b: Building, role: Role, label: string, gridX: number, gridZ: number): CityPoint {
    const point: CityPoint = {
      id: role + '_' + b.id, kind: 'city', role, label, gridX, gridZ, building: b, completed: false,
      roomName: role === 'phone' ? WARDS[b.ward]!.name : b.name, ...this.nav.gridToWorldCenter(gridX, gridZ),
    };
    this.points.push(point);
    this.revision++;
    return point;
  }
  private toast(text: string, level: 'success' | 'warning' | 'info' | 'danger' = 'info') {
    this.ctx.events.emit('toast', { text, level });
  }
  private note(note: LoreNoteEntry) {
    if (!this.ctx.quest.discoveredNotes.some(n => n.id === note.id)) this.ctx.quest.discoveredNotes.push(note);
  }
  private reward(id: string) {
    const side = this.def.sideQuests.find(s => s.id === id);
    if (side) completeSideQuest(this.ctx.quest, side, this.ctx.events);
  }

  nearby() {
    const { player } = this.ctx;
    let best: CityPoint | null = null;
    let closestSq = INTERACT_RANGE * INTERACT_RANGE;
    for (const p of this.points) {
      if (p.completed || (p.role === 'work' && this.active?.live)) continue;
      if (p.role === 'phone' && p.building.ward === this.active?.ward) continue;
      const d = distSq(player.x, player.z, p.x, p.z);
      if (d > closestSq || !this.nav.hasLineOfSight(player.x, player.z, p.x, p.z)) continue;
      closestSq = d;
      best = p;
    }
    if (!best) return null;
    const label = best.role === 'delivery' && this.care
      ? this.care.ready ? '跟随心跳 · 加快救护' : '等下一次心跳'
      : best.role === 'work' && this.active?.job.work === 'guard' && best.building.hp
      ? this.ctx.player.isSneaking ? '切到静默分机' : '守频 · Shift + F 静默接入'
      : best.role === 'work' && this.active?.job.work === 'escort'
      ? this.ctx.player.isSneaking ? '静默启动引导车' : '启动引导车 · Shift + F 静默启动'
      : best.role === 'phone' && this.calls.has(best.building.ward) ? '继续' + best.roomName + '委托'
      : best.role === 'shop' ? '交易 · ' + best.label : best.label;
    return { entity: best, hint: '[F] ' + label, locked: false };
  }

  interact(quiet = this.ctx.player.isSneaking) {
    const p = this.nearby()?.entity;
    if (!p) return;
    const { open, events } = this.ctx;
    const b = p.building;
    const note = { id: p.id, title: p.label, roomName: WARDS[b.ward]!.name, body: '' };
    events.emit('interact', { id: p.id, kind: p.role, label: p.label, x: p.x, z: p.z });
    switch (p.role) {
      case 'shop':
        open({ ...note, shopId: b.id });
        break;
      case 'phone': {
        const call = this.calls.get(b.ward) ?? new Dispatch(b.ward);
        const first = !this.calls.has(b.ward);
        this.calls.set(b.ward, call);
        this.active = call;
        this.targets();
        if (first) {
          note.title = call.block.caller + '的来电';
          note.body = call.block.incident + '\n\n' + '「帮我办完三件事，我替你在蜂巢的夜班名单上签名。」';
          this.note(note);
          open(note);
        } else this.toast('继续 · ' + call.job.title);
        break;
      }
      case 'work': {
        const call = this.active!;
        if (quiet && call.job.work === 'guard' && b.hp) {
          const plots = [0, 2, 6, 8].filter(plot => plot !== b.plot).slice(0, 3);
          call.bypass = { work: 'listen', title: '静默分机', plots };
          this.targets();
          this.toast(TASK_HINTS.listen);
          break;
        }
        if (call.job.work === 'escort') call.silentCart = quiet;
        if (call.interact(b, p)) this.advance(p);
        else if (call.live) {
          this.toast(TASK_HINTS[call.job.work]);
          if (call.job.work === 'guard') this.ctx.wave(p, 2, false);
        }
        break;
      }
      case 'gate': {
        const gate = ENTRANCES.find(e => e.name === p.label)!;
        note.body = gate.requires + '可通行。' + gate.benefit + '。\n\n进入地下后，无法返回临湾市。余下时间、装备和伤势保留，代金券作废。';
        open({ ...note, entrance: gate.id });
        break;
      }
      case 'pickup': {
        if (this.parcel) { this.toast('先把药箱送到' + this.parcel.roomName, 'warning'); break; }
        p.completed = true;
        const target = this.buildings[lot(b.ward === 1 ? 0 : b.ward === 4 ? 7 : 5, 6)]!;
        this.parcel = this.place(target, 'delivery', '交付药箱', target.doorX + 1, target.gz + target.h);
        this.toast('送药 · ' + WARDS[target.ward]!.name + '的' + target.name);
        break;
      }
      case 'delivery':
        if (!this.care) {
          this.care = new Care();
          this.toast('照看' + PATIENTS[b.ward]!.name + ' · 留在 7 米内，听见心跳时贴近按 F 可加速。');
        } else if (this.care.press()) {
          events.emit('heartbeat', { synced: true });
          if (this.care.remaining <= 0) this.finishCare();
        }
        break;
      case 'lost': {
        const found = LOST_PROPERTY[b.ward]!;
        open({ ...note, title: found.title, body: found.body, lostWard: b.ward });
        break;
      }
      case 'cache':
        p.completed = true;
        this.drop(p, this.rng() < .25 ? 'rare' : this.roll(), 1);
        this.drop(p, 'tickets', 3);
        if (this.ctx.player.canteen) this.heal(15);
        this.revision++;
        break;
      case 'incident':
        this.collectIncident();
        break;
    }
  }

  resolveFind(ward: number, take: boolean) {
    const point = this.nearby()?.entity;
    const story = LOST_PROPERTY[ward];
    if (!story || point?.role !== 'lost' || point.building.ward !== ward) return '失物已不在这里';
    const p = this.ctx.player;
    if (take) {
      const reason = grantItem(p, story.item);
      if (reason) return reason;
    } else {
      this.perks.add(story.perk);
      if (story.perk === 'beacon') p.eyeOfHeavenTimer += 120;
      if (story.perk === 'softSteps') this.quietStreetsUntil = this.elapsed + 180;
      if (story.perk === 'ward') {
        p.maxHp += 15;
        this.heal(p.maxHp);
      }
    }
    const answer = take ? '带走了' + getConsumable(story.item).name : story.reply;
    this.note({ id: point.id, title: story.title, roomName: point.roomName, body: story.body + '\n\n' + answer });
    this.toast(answer, 'success');
    point.completed = true;
    this.stats.finds++;
    if (this.stats.finds === 3) this.reward('city_lost');
    this.revision++;
    return null;
  }

  private finishCare() {
    const delivery = this.parcel!;
    const patient = PATIENTS[delivery.building.ward]!;
    const reward = 12 + this.care!.synced * 2;
    this.note({ id: delivery.id, title: patient.name + '的口信', roomName: delivery.roomName, body: patient.reply });
    this.parcel = this.care = null;
    delivery.completed = true;
    this.stats.deliveries++;
    this.wallet.tickets += reward;
    this.heal(35);
    this.toast(patient.reply + '　代金券 +' + reward, 'success');
    if (this.stats.deliveries === 3) this.reward('city_aid');
    this.revision++;
  }

  // Only the selected line is live. Switching phones retains every stage,
  // including the exact position of a stopped cart.
  private targets() {
    for (let i = this.points.length - 1; i >= 0; i--)
      if (this.points[i]!.role === 'work') this.points.splice(i, 1);
    this.revision++;
    if (!this.active) return;
    const { job, step } = this.active;
    const verb = job.work === 'escort' ? step ? '接驳站' : '启动引导车'
      : job.work === 'express' ? step ? '交接' : '取件' : job.title;
    for (const id of this.active.targets) {
      const b = this.buildings[id]!;
      this.place(b, 'work', verb, b.doorX, b.gz + 2);
    }
  }

  private advance(p: CityPoint) {
    const call = this.active!;
    const previous = call.stage;
    const express = call.job.work === 'express';
    if (express && call.seconds > 0) {
      this.wallet.tickets += 3;
      this.toast('准时交接 · 代金券 +3', 'success');
    }
    const wasCart = !!call.cart;
    call.advance();
    if (call.done) {
      this.stats.signed = this.signatures.push(call.ward);
      const phone = this.points.find(i => i.role === 'phone' && i.building.ward === call.ward)!;
      phone.completed = true;
      this.wallet.tickets += 10;
      this.heal(this.perks.has('meals') ? 45 : 25);
      resupply(this.ctx.player, Math.round(18 * this.ammoScale));
      this.note({ id: 'reply_' + call.ward, roomName: call.block.name, title: call.block.caller + '的回信', body: call.block.reply });
      this.toast(call.block.caller + '已署名 · ' + call.block.reply, 'success');
      if (this.stats.signed === 7) this.reward('city_sign');
      if (this.stats.signed === 9) this.reward('city_all');
      this.active = null;
      this.targets();
      return;
    }
    this.targets();
    if (previous !== call.stage) {
      this.wallet.tickets += 4;
      this.toast(call.job.title + ' · ' + TASK_HINTS[call.job.work]);
    } else if (express) {
      const goal = this.mission!;
      const path = this.nav.findPath(p.x, p.z, goal.x, goal.z);
      call.seconds = Math.ceil(path.length * this.nav.tileSize / 3.4 + 4) + (this.perks.has('express') ? 8 : 0);
      this.ctx.noise(p, 12);
    } else if (wasCart && !call.silentCart) {
      this.ctx.wave(this.mission!, 1, false);
    } else if (call.cart && !wasCart) {
      this.toast(TASK_HINTS.escort);
    }
  }

  price(goods: Goods) {
    return Math.ceil(goods.price * (this.perks.has('discount') ? .8 : 1) * (this.incident?.type === 'sale' ? .5 : 1));
  }
  buy(shopId: number, index: number) {
    const goods = this.shops.get(shopId)?.[index];
    const counter = this.nearby()?.entity;
    if (!goods || !this.buildings[shopId]?.hp || counter?.building.id !== shopId || counter.role !== 'shop') return '店铺已关闭';
    if (!goods.stock) return '已售罄';
    const cost = this.price(goods);
    if (cost > this.wallet.tickets) return '代金券不足';
    const reason = goods.grant(this.ctx.player, this.wallet);
    if (reason) return reason;
    this.wallet.tickets -= cost;
    goods.stock--;
    return null;
  }

  buildingAt(at: Vec2) {
    const { gx, gz } = this.nav.worldToGrid(at.x, at.z);
    if (!this.nav.inBounds(gx, gz)) return undefined;
    const b = this.buildings[this.map.owners[gz * this.nav.width + gx]!];
    return b?.hp ? b : undefined;
  }

  impact(at: Vec2, damage: number) {
    const b = this.buildingAt(at);
    if (!b || !(damage > 0)) return;
    b.hp = Math.max(0, b.hp - Math.round(damage * (this.wallet.breaker ? 2 : 1)));
    if (b.flash <= 0) this.ctx.events.emit('masonry', { heavy: b.tier >= 2 });
    b.flash = .16;
    this.lastHit = b;
    this.hitTime = 2.2;
    if (b.hp) return;
    demolish(b, this.nav, this.def.layout);
    this.stats.demolished++;
    this.revision++;
    const shop = this.points.find(p => p.role === 'shop' && p.building === b);
    if (shop) shop.completed = true;
    const center = this.nav.gridToWorldCenter(b.doorX, b.gz + 2);
    const coins = (3 + b.tier * 2 + (this.perks.has('debris') ? 5 : 0)) * (this.incident?.type === 'trader' ? 2 : 1);
    this.drop(at, 'tickets', coins);
    this.drop(center, b.nest ? 'core' : this.roll(), 1);
    if (b.tier >= 2 || b.shop) this.drop(this.nav.gridToWorldCenter(b.gx + 1, b.gz + 2), 'rare', 1);
    this.ctx.noise(at, 16 + b.tier * 3);
    this.ctx.events.emit('explosion', { ...at, radius: 2.7 });
    if (b.nest) this.ctx.wave(center, 3, true);
    this.toast(b.name + (b.shop ? '倒塌 · 商店停业' : b.nest ? '崩塌 · 巢核暴露' : '倒塌'), 'warning');
  }

  blast(at: Vec2, radius: number, damage: number) {
    const hit = new Map<Building, Vec2>();
    const { gx, gz } = this.nav.worldToGrid(at.x, at.z);
    const range = Math.ceil(radius / this.nav.tileSize);
    for (let x = gx - range; x <= gx + range; x++)
      for (let z = gz - range; z <= gz + range; z++) {
        const pos = this.nav.gridToWorldCenter(x, z);
        const b = this.buildingAt(pos);
        if (b && distance(at, pos) <= radius + this.nav.tileSize / 2 && !hit.has(b)) hit.set(b, pos);
      }
    for (const pos of hit.values()) this.impact(pos, damage * 2.5);
  }

  onKill(at: Vec2) {
    this.drop(at, this.rng() < .4 ? 'tickets' : this.roll(), 2);
  }
  private roll() { return LOOT[Math.floor(this.rng() * LOOT.length)]!; }
  private drop(at: Vec2, kind: Loot, amount: number) {
    this.drops.push({ x: at.x, z: at.z, kind, amount, id: this.nextDrop++ });
  }
  private heal(hp: number) {
    const p = this.ctx.player;
    const amount = Math.min(p.maxHp - p.hp, hp);
    if (amount > 0) {
      p.hp += amount;
      this.ctx.events.emit('heal', { x: p.x, z: p.z, amount });
    }
  }

  private collect(d: Drop) {
    const p = this.ctx.player;
    switch (d.kind) {
      case 'core':
        this.stats.cores++;
        if (this.stats.cores === 6) this.reward('city_nests');
        this.revision++;
        return '巢核 +1';
      case 'tickets': this.wallet.tickets += d.amount; return '代金券 +' + d.amount;
      case 'med':
        if (p.hp < p.maxHp) { this.heal(22); return '包扎伤口'; }
        break;
      case 'shield':
        if (p.shield >= 150) break;
        p.shield = Math.min(150, p.shield + 24);
        p.shieldTimer = Math.max(p.shieldTimer, 90);
        return '护盾充能';
      case 'ammo': {
        const amount = Math.round(15 * this.ammoScale);
        if (resupply(p, amount)) return '备用弹药 +' + amount;
        break;
      }
      case 'charge':
        if (p.geneCharge < 100) { p.geneCharge = Math.min(100, p.geneCharge + 20); return '潜能充能'; }
        break;
      case 'spirit':
        if (p.spirit < p.maxSpirit) { p.spirit = Math.min(p.maxSpirit, p.spirit + 30); return '恢复灵力'; }
        break;
      case 'rare': {
        const id = ['dew', 'med_spray', 'flare_stick', 'duck', 'frag_grenade', 'espresso'][Math.floor(this.rng() * 6)]!;
        if (!grantItem(p, id)) return getConsumable(id).name + ' +1';
        break;
      }
    }
    this.wallet.tickets += 2;
    return '折换代金券 +2';
  }

  private startIncident() {
    if (!this.deck.length) this.deck = Object.keys(INCIDENTS) as Incident[];
    // The last card in a deck cannot immediately lead the next one.
    const choices = this.deck.filter(card => card !== this.previousIncident);
    const type = choices[Math.floor(this.eventRng() * choices.length)]!;
    this.deck.splice(this.deck.indexOf(type), 1);
    this.previousIncident = type;
    const [name, detail] = INCIDENTS[type];
    const { player } = this.ctx;
    const range = (b: Building) => distance(player, this.nav.gridToWorldCenter(b.doorX, b.gz + b.h));
    const nearby = this.buildings.filter(b => range(b) >= 16 && range(b) <= 42);
    const host = nearby[Math.floor(this.eventRng() * nearby.length)] ??
      this.buildings.reduce((a, b) => range(a) < range(b) ? a : b);
    const point = ['cargo', 'aid', 'alarm', 'blackout'].includes(type)
      ? this.place(host, 'incident', name, host.doorX, host.gz + host.h + 1) : undefined;
    this.incident = { type, name, detail, point, remaining: 45 };
    this.nextEvent = this.elapsed + 68 + Math.floor(this.eventRng() * 31);
    this.stats.incidents++;
    if (point && type === 'alarm') {
      this.ctx.noise(point, 36);
      this.ctx.wave(point, 2, false);
    }
    if (point && type === 'blackout') this.ctx.wave(point, 2, true);
    this.toast(name + (point ? ' · ' + host.name + '门前' : '') + '　' + detail, 'info');
  }

  private collectIncident() {
    const event = this.incident;
    if (!event?.point) return;
    const p = this.ctx.player;
    switch (event.type) {
      case 'cargo': resupply(p, Math.round(48 * this.ammoScale)); this.wallet.tickets += 12; break;
      case 'aid': this.heal(100); p.spirit = p.maxSpirit; break;
      case 'alarm': p.geneCharge = 100; break;
      case 'blackout': p.eyeOfHeavenTimer += 50; break;
    }
    this.toast(event.name + ' · 已接收', 'success');
    event.point.completed = true;
    this.incident = null;
    this.revision++;
  }

  tick(dt: number, attacking: boolean) {
    this.elapsed += dt;
    if (this.lastHit && (this.hitTime -= dt) <= 0) this.lastHit = null;
    for (const b of this.buildings) if (b.flash > 0) b.flash -= dt;
    if (this.incident && (this.incident.remaining -= dt) <= 0) {
      if (this.incident.point) this.incident.point.completed = true;
      this.incident = null;
      this.revision++;
    }
    if (this.elapsed >= this.nextEvent) this.startIncident();
    const { player } = this.ctx;
    if (this.elapsed >= this.ringAt) {
      this.ringAt = this.elapsed + 2;
      if (!this.active) {
        const phone = this.points.find(p => p.role === 'phone' && !p.completed && distance(player, p) < 18);
        if (phone) {
          this.ctx.events.emit('telephone', { strength: 1 - distance(player, phone) / 22 });
          this.ringAt += this.started ? 10 : 6;
        }
      }
    }
    if (this.elapsed >= this.pickupsAfter) {
      this.pickupsAfter = this.elapsed + .12;
      const collected = [];
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const drop = this.drops[i]!;
        if (distance(player, drop) < 2 && this.nav.hasLineOfSight(player.x, player.z, drop.x, drop.z)) {
          collected.push(this.collect(drop));
          this.drops.splice(i, 1);
        }
      }
      if (collected.length) this.toast(collected.join(' · '), 'success');
    }
    if (attacking) this.quietAfter = this.elapsed + .8;
    const call = this.active;
    if (this.care && this.bedside) {
      if (this.care.advance(dt)) this.ctx.events.emit('heartbeat', { synced: false });
      if (this.care.remaining <= 0) this.finishCare();
    }
    const quiet = player.isSneaking && this.elapsed >= this.quietAfter;
    this.masked = quiet && this.bedside;
    if (!call) return;
    if (call.job.work === 'express') call.seconds = Math.max(0, call.seconds - dt);
    if (!call.live) return;
    const p = this.mission!;
    // Silent frequency equipment screens a crouched courier at close range.
    // Leaving the cart or attacking exposes them immediately.
    this.masked ||= quiet && (
      (call.silentCart && !!call.cart && distance(call.cart, player) <= 4) ||
      (call.job.work === 'listen' && distance(p, player) <= LISTEN_RADIUS)
    );
    const speed = this.incident?.type === 'surge' ? 1.5 : 1;
    if (call.cart) {
      const before = call.cart.stopped;
      const lead = (player.x - call.cart.x) * Math.cos(call.cart.angle) + (player.z - call.cart.z) * Math.sin(call.cart.angle);
      const pace = (lead > 1.5 && !player.isSneaking ? 1.28 : 1) * (this.perks.has('motor') ? 1.2 : 1);
      if (call.moveCart(this.nav, player, p, dt * speed * pace)) this.advance(p);
      else if (call.cart.stopped !== before) this.revision++;
    } else if (call.job.work === 'listen') {
      if (distance(p, player) <= LISTEN_RADIUS && player.isSneaking && this.elapsed >= this.quietAfter)
        call.seconds -= dt * this.amplification;
      if (call.seconds <= 0) this.advance(p);
    } else if (call.job.work === 'guard') {
      if (distance(p, player) <= GUARD_RADIUS) {
        const before = call.seconds;
        call.seconds -= dt * this.amplification;
        for (const threshold of [GUARD_SEC * .66, GUARD_SEC * .33])
          if (before > threshold && call.seconds <= threshold) this.ctx.wave(p, 2, false);
      }
      if (call.seconds <= 0 || !p.building.hp) this.advance(p);
    }
    if (this.elapsed >= this.incoming && call.cart && !call.silentCart && !call.cart.stopped) {
      this.incoming = this.elapsed + 32;
      this.ctx.noise(call.cart, 8);
    }
  }
}

export function describeHit(b: Building) {
  return b.name + ' · ' + STRUCTURES[b.tier]!.name + '　' + b.hp + '/' + b.maxHp;
}
