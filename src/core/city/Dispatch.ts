import { WARDS, type Job } from '@/data/dungeons/city';
import type { Vec2 } from '../math/vec2';
import type { GridNav } from '../nav/GridNav';
import { lot, type Building } from './CityMap';

export const GUARD_RADIUS = 12;
export const LISTEN_RADIUS = 7;
export const GUARD_SEC = 48;
export const LISTEN_SEC = 10;
export const ESCORT_RANGE = 10;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

export const TASK_HINTS = {
  collect: '进楼搜索，顺序自定。楼塌后仍能翻找遗物。',
  guard: '守住 12 米内的信号，或拆楼取出记录器。按住 Shift 接入可绕行三处静默分机。',
  listen: '接通后在 7 米内按住 Shift 潜听，离开或开火会暂停。',
  escort: '在车前领跑可加速。落后 10 米会停车。按住 Shift 启动车辆可贴车潜行。',
  express: '依次送到三站。每段按时送达可得额外代金券，迟到仍能交接。',
};

export interface Transit extends Vec2 {
  path: Vec2[];
  angle: number;
  stopped: boolean;
  revision: number;
}

export class Dispatch {
  readonly block;
  stage = 0;
  bypass: Job | null = null;
  silentCart = false;
  step = 0;
  picked = new Set<number>();
  live = false;
  seconds = 0;
  cart: Transit | null = null;
  constructor(readonly ward: number) {
    this.block = WARDS[ward]!;
  }

  get job(): Job { return this.bypass ?? this.block.jobs[this.stage]!; }
  get done() { return this.stage >= this.block.jobs.length; }
  get building() { return lot(this.ward, this.job.plots[this.step]!); }
  get targets() {
    const { work, plots } = this.job;
    return work === 'collect' ? plots.filter(p => !this.picked.has(p)).map(p => lot(this.ward, p)) : [this.building];
  }

  progress() {
    if (this.done) return '已署名';
    if (this.live && (this.job.work === 'guard' || this.job.work === 'listen')) return Math.ceil(this.seconds) + ' 秒';
    if (this.job.work === 'express' && this.step) return this.seconds > 0 ? Math.ceil(this.seconds) + ' 秒' : '已迟到';
    if (this.cart?.stopped) return '等候中';
    return this.step + '/' + this.job.plots.length;
  }

  // Interaction starts a timed beat, or hands off a parcel. Returning true
  // closes one stop. Movement and listening also use the same advance path.
  interact(b: Building, at: Vec2) {
    if (this.done || !this.targets.includes(b.id) || this.live) return false;
    switch (this.job.work) {
      case 'collect': this.picked.add(b.plot); return true;
      case 'express': return true;
      case 'escort':
        this.cart = { x: at.x, z: at.z, angle: 0, path: [], stopped: false, revision: -1 };
        return true;
      case 'guard':
        if (!b.hp) return true;
        this.live = true;
        this.seconds = GUARD_SEC;
        return false;
      case 'listen':
        this.live = true;
        this.seconds = LISTEN_SEC;
        return false;
    }
  }

  advance() {
    this.step++;
    this.seconds = 0;
    if (this.step === this.job.plots.length) {
      this.stage++;
      this.bypass = null;
      this.silentCart = false;
      this.step = 0;
      this.picked.clear();
      this.cart = null;
    }
    this.live = !!this.cart;
  }

  moveCart(nav: GridNav, player: Vec2, goal: Vec2, dt: number) {
    const cart = this.cart!;
    cart.stopped = distance(player, cart) > ESCORT_RANGE;
    if (cart.stopped) return false;
    // Replan when a facade falls. The cart can use the new crossing too.
    if (!cart.path.length || cart.revision !== nav.doorRevision) {
      cart.revision = nav.doorRevision;
      cart.path = nav.findPath(cart.x, cart.z, goal.x, goal.z);
    }
    let travel = dt * 1.68;
    while (travel > 0 && cart.path[0]) {
      const next = cart.path[0];
      cart.angle = Math.atan2(next.z - cart.z, next.x - cart.x);
      const d = distance(next, cart);
      if (d <= travel) {
        cart.x = next.x;
        cart.z = next.z;
        cart.path.shift();
      } else {
        cart.x += Math.cos(cart.angle) * travel;
        cart.z += Math.sin(cart.angle) * travel;
      }
      travel -= d;
    }
    return distance(cart, goal) < .15;
  }
}
