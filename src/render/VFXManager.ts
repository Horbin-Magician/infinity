import * as THREE from 'three';
import { disposeModel } from './models/materials';
import type { EventBus, GameEventMap } from '@/core/EventBus';
import { LightStrokes } from './LightStrokes';

interface TimedEffect {
  age: number;
  lifetime: number;
  playerClock: boolean;
  draw: (t: number, fade: number) => void;
}

const TAU = Math.PI * 2;
const MAX_EFFECTS = 80;
const IVORY = 0xfff4ce;
const GOLD = 0xffb34d;
const JADE = 0x6fead6;

function attackDye(e: GameEventMap['fire'] | GameEventMap['melee_swing']) {
  if (e.weaponId === 'fan') return 0x8feaff;
  if (e.weaponId === 'brush') return 0xff4737;
  if (e.weaponId === 'shotgun_pump') return 0xff9a42;
  switch (e.damageType) {
    case 'fire': return 0xff6924;
    case 'mental': return 0xcb78ff;
    case 'occult': return e.weaponId === 'peachwood_sword' ? JADE : 0xff4163;
    case 'piercing': return 0x44bdff;
    default: return 'isCrit' in e && e.isCrit ? GOLD : 0xb0e6ff;
  }
}

/** Event time is local to the simulation. A pause holds the last visible
 * frame, including an effect that arrived just before opening a note. */
export class VFXManager {
  readonly root = new THREE.Group();
  private readonly ink: LightStrokes;
  private readonly sound?: LightStrokes;
  private readonly effects: TimedEffect[] = [];
  private readonly unsubscribers: Array<() => void> = [];
  private shakeCallback?: (amount: number) => void;
  private reduced = false;

  constructor(scene: 'field' | 'hub' = 'field') {
    // The hub only plays the arrival pillar. No enemy sonar or battle
    // buffers need to stay allocated behind the dungeon view.
    this.ink = new LightStrokes(true, scene === 'hub' ? 1024 : undefined);
    this.root.add(this.ink.mesh);
    if (scene === 'field') {
      this.sound = new LightStrokes(false);
      this.root.add(this.sound.mesh);
    }
  }

  setShakeCallback(cb: (amount: number) => void): void {
    this.shakeCallback = cb;
  }

  private add(lifetime: number, draw: TimedEffect['draw'], playerClock = false) {
    if (this.effects.length >= MAX_EFFECTS) this.effects.shift();
    this.effects.push({ age: 0, lifetime, draw, playerClock });
  }

  bindEvents(events: EventBus): void {
    this.unbindEvents();
    this.unsubscribers.push(
      events.on('fire', e => this.trace(e)),
      events.on('melee_swing', e => this.swing(e)),
      events.on('hit', e => {
        const hurt = e.target === 'player';
        const strong = e.weakness || e.isCrit;
        const color = hurt ? (e.guarded ? GOLD : 0xff3530) : e.resisted ? 0x89a4bf : strong ? GOLD : 0xff8537;
        let { x, z } = e;
        if (hurt && e.fromAngle !== undefined) {
          this.contact(x, z, e.fromAngle, color);
          x += .42 * Math.cos(e.fromAngle);
          z += .42 * Math.sin(e.fromAngle);
        }
        this.burst(x, .96, z, color, strong ? 1.34 : e.resisted || e.guarded ? .62 : .94);
        if (hurt) this.shakeCallback?.(e.guarded ? .12 : .32);
        else if (strong) this.shakeCallback?.(.13);
      }),
      events.on('sound_ripple', e => {
        if (e.radius <= 0) return;
        const color = e.source === 'enemy' ? 0xff5549 : e.source === 'hallucination' ? 0xc084fc :
          e.source === 'environment' ? GOLD : JADE;
        const radius = Math.min(5.2, e.radius * .55);
        const alpha = e.source === 'player' ? .11 + .16 * e.intensity : .63;
        // Preserve out-of-sight acoustic information. The player's own
        // footfall stays on the ground instead of painting over the cast.
        const brush = e.source === 'player' ? this.ink : this.sound ?? this.ink;
        this.add(.72, (t, fade) => {
          const r = .24 + radius * (this.reduced ? .55 : 1 - (1 - t) ** 2);
          brush.arc(e.x, .13, e.z, r, .049, color, alpha * fade);
        });
      }),
      events.on('echo', e => {
        if (e.status === 'expired' || e.progress === 0) return;
        this.seal(e.x, e.z, 2.7, JADE);
        this.burst(e.x, .88, e.z, JADE, 1);
      }),
      events.on('explosion', e => {
        this.burst(e.x, .55, e.z, 0xff6426, Math.min(3, e.radius), .51);
        this.add(.45, (t, fade) => {
          const r = e.radius * (this.reduced ? .85 : .22 + .78 * (1 - (1 - t) ** 3));
          this.ink.arc(e.x, .19, e.z, r, .23 * fade, GOLD, .88 * fade);
          this.ink.glow(e.x, .12, e.z, r * 1.5, 0xff4b16, 1.3 * fade);
        });
        this.shakeCallback?.(.55);
      }),
      events.on('seal_cast', e => this.seal(e.x, e.z, e.radius, GOLD)),
      events.on('gong', ({ x, z }) => {
        this.burst(x, .92, z + .18, GOLD, .75, .24);
        this.add(.91, (_t, fade) => {
          const r = this.reduced ? 1.37 : .42 + 3.68 * (1 - fade * fade);
          this.ink.arc(x, .24, z, r, .072, GOLD, fade);
          this.ink.arc(x, .18, z, r * .74, .128, 0xfe5232, .6 * fade);
        });
      }),
      events.on('dash', e => {
        const color = e.kind === 'blood_mist' ? 0xdc264a : e.kind === 'spirit_step' ? JADE : 0xff7441;
        this.burst(e.x, .18, e.z, color, .77, .29);
      }),
      events.on('landing', ({ x, z, angle, kind }) => {
        const color = kind === 'blood_mist' ? 0xed3153 : kind === 'spirit_step' ? JADE : 0xffc67a;
        this.add(.23, (t, fade) => {
          const radius = this.reduced ? .6 : .28 + .5 * (1 - fade ** 2);
          this.ink.arc(x, .13, z, radius, .09, color, .95 * fade, angle - 1.5, 3, true);
          if (this.reduced) return;
          for (let i = 0; i < 7; i++) {
            const a = angle + (i - 3) * .59;
            const r = radius * (1 + .36 * Math.cos(i * 7.81));
            const dx = Math.cos(a) * r, dz = Math.sin(a) * r;
            this.ink.line(x + .65 * dx, .12, z + .65 * dz,
              x + dx, .12 + t * fade * (i % 3 + 1) * .33, z + dz, .045, color, fade);
          }
        }, true);
      }),
      events.on('heal', e => this.seal(e.x, e.z, 1.38, 0x6ef297)),
      events.on('gene_lock_start', e => {
        this.seal(e.x, e.z, e.tier >= 2 ? 8.5 : 6, e.tier >= 2 ? 0xff7526 : GOLD);
        this.shakeCallback?.(e.tier >= 2 ? .5 : .38);
      }),
      events.on('sonar_pulse', e => this.seal(e.x, e.z, Math.min(e.radius * .45, 10), JADE)),
      events.on('parry', e => {
        this.burst(e.x, 1.2, e.z, e.reflected ? 0x53e5ff : GOLD, 1.84, .39);
        this.seal(e.x, e.z, 2.25, GOLD);
        this.shakeCallback?.(.24);
      }),
      events.on('shield_hit', ({ x, z, broken, absorbed, fromAngle }) => {
        if (fromAngle !== undefined) this.contact(x, z, fromAngle, JADE);
        const r = Math.min(.78, .49 + .009 * absorbed);
        this.add(broken ? .35 : .21, (t, fade) => {
          const spread = this.reduced ? 0 : (broken ? .91 : .21) * (1 - fade * fade);
          const count = broken ? 7 : 3;
          for (let i = 0; i < count; i++) {
            const y = .49 + (i % 3) * .38 - (broken && !this.reduced ? t * t * .54 : 0);
            const a = i * TAU / count;
            this.ink.arc(x, y, z, r + spread, .105, i % 2 ? JADE : 0xbeffff,
              1.47 * fade, a, broken ? .61 : 1.99, true, .24);
          }
        });
        if (broken) this.burst(x, .75, z, JADE, 1.03, .36);
      }),
      events.on('evade', ({ x, z, angle }) => {
        this.add(.34, (t, fade) => {
          const r = this.reduced ? .9 : .6 + t * .63;
          for (const side of [-1, 1]) {
            this.ink.arc(x, .52, z, r, .092, IVORY, fade * 1.7,
              angle + side * .27, side * 2.5, true, .42);
            this.ink.arc(x, .34, z, r * 1.18, .061, JADE, fade,
              angle + side * .86, side * 1.66, true, .18);
          }
        }, true);
      }),
      events.on('boss_arrival', e => this.arrival(e)),
      events.on('enemy_fire', e => this.burst(e.x, 1.1, e.z, 0xff3757, .63, .18)),
    );
  }

  private contact(x: number, z: number, angle: number, color: number) {
    this.add(.31, (_t, fade) => {
      const r = this.reduced ? .83 : .91 - .19 * fade ** 2;
      this.ink.arc(x, .87, z, r, .16, color, 1.65 * fade, angle - .85, 1.7, true);
      this.ink.arc(x, .89, z, r + .07, .052, IVORY, 1.32 * fade, angle - .57, 1.14, true);
    }, true);
  }

  private arrival({ x, z, origin, kind }: GameEventMap['boss_arrival']) {
    if (kind === 'blink') {
      if (origin) this.burst(origin.x, 1.01, origin.z, 0xff436f, .97, .32);
      this.add(.46, (t, fade) => {
        for (let i = 0; i < 12; i++) {
          const a = i * TAU / 12, r = this.reduced ? .82 : .62 + .94 * t;
          const y = this.reduced ? .18 : .08 + .74 * t * (i % 3 + 1);
          this.ink.arc(x, y, z, r, .126, i % 3 ? 0xff2455 : GOLD, fade * 1.23,
            a, .47, true, .31);
        }
      });
    } else {
      this.burst(x, .2, z, GOLD, 1.32, .31);
      if (!origin) return;
      const dx = x - origin.x, dz = z - origin.z;
      const d = Math.hypot(dx, dz);
      if (d < .25) return;
      this.add(.23, (t, fade) => {
        if (this.reduced) return;
        for (let i = -2; i <= 2; i++) {
          const sx = -dz * i * .34 / d, sz = dx * i * .34 / d;
          const f = .14 * Math.abs(i) + t * .68;
          const y = .34 + Math.abs(i) * .26;
          this.ink.line(origin.x + sx + f * dx, y, origin.z + sz + f * dz,
            x + sx, y - .15, z + sz, .098, i % 2 ? GOLD : 0xff4830, fade);
        }
      });
    }
  }

  private trace(e: GameEventMap['fire']) {
    const { x, z, endX, endZ } = e;
    const dx = endX - x, dz = endZ - z, distance = Math.hypot(dx, dz);
    const color = attackDye(e);
    const start = e.ray === 'echo' ? 0 : Math.min(.8, .65 / Math.max(.01, distance));
    const thin = e.ray === 'extra';
    const width = thin ? .024 : .042;
    if (e.ray === 'primary') {
      this.burst(x + dx * start, 1.25, z + dz * start, color, .48, .14);
      this.shakeCallback?.(e.weaponId === 'shotgun_pump' ? .23 : .073);
    }
    if (distance < .01) return;
    const brush = e.weaponId === 'brush', echo = e.weaponId === 'disco', sun = e.weaponId === 'sunwheel';
    this.add(brush || echo || sun ? .24 : .14, (t, fade) => {
      const u = start + (1 - start) * (this.reduced ? 0 : t * t);
      const sx = x + dx * u, sz = z + dz * u;
      const y = e.ray === 'echo' ? .96 : 1.25 - .29 * u;
      this.ink.line(sx, y, sz, endX, .96, endZ, width * 4, color, .35 * fade, .65);
      this.ink.line(sx, y, sz, endX, .96, endZ, width, IVORY, fade, .72);
      if (brush) {
        for (let i = 1; i <= 7; i++) {
          const f = u + i / 8 * (1 - u);
          const spread = .17 * Math.sin(i * 7.55) / distance;
          this.ink.glow(x + dx * f - dz * spread, 1.25 - .29 * f, z + dz * f + dx * spread, .13, color, fade);
        }
        // The brush finishes in a broken vermilion circle.
        this.ink.arc(endX, .94, endZ, .34, .106, 0xff3328, 1.46 * fade, 1.55, 5.94, true, .07);
      } else if (echo) {
        // A refrain rings from the actual second target when a hit chains.
        const angle = Math.atan2(dz, dx);
        const count = Math.max(1, Math.min(5, Math.floor(distance / 1.2)));
        for (let i = 0; i < count; i++) {
          const f = u + (i + .6) / count * (1 - u);
          const r = Math.min(.62, .17 + .48 * f, distance * f * .54);
          this.ink.arc(x + dx * f - dx * r / distance, e.ray === 'echo' ? .96 : 1.25 - .29 * f,
            z + dz * f - dz * r / distance, r, .073, i % 2 ? 0x60c2ff : 0xf08cff,
            fade * 1.6, angle - 1, 2, true);
        }
      } else if (sun) {
        const f = this.reduced ? .89 : .44 + .56 * (1 - fade ** 3);
        const px = x + dx * f, pz = z + dz * f, h = 1.25 - .29 * f;
        this.ink.glow(px, h, pz, .56, color, 1.66 * fade);
        this.ink.arc(px, h, pz, .19, .073, GOLD, 1.8 * fade);
        this.ink.glow(px, h, pz, .19, IVORY, 2.4 * fade);
        this.ink.line(sx, y, sz, px, h, pz, .088, GOLD, fade * .85);
      }
    });
  }

  private snowfall({ angle, x, z, range, arcDeg }: GameEventMap['melee_swing']) {
    this.add(.5, (t, fade) => {
      if (this.reduced) return;
      const span = arcDeg * Math.PI / 180;
      for (let i = 0; i < 17; i++) {
        const a = angle + span * ((i + .5) / 17 - .5) * .95;
        const r = range * (.62 + .12 * Math.sin(i * 7.7) + .26 * (1 - fade ** 3));
        const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        const h = 1.02 + .32 * Math.cos(i * 4.5) - .61 * t * t;
        const size = .043 + .045 * Math.cos(i * 1.86) ** 2;
        const light = Math.min(1, t * 8) * fade;
        for (let j = 0; j < 3; j++) {
          const b = i * 7.15 + 1.35 * t + j * Math.PI / 3;
          const dx = Math.cos(b) * size, dz = Math.sin(b) * size;
          this.ink.line(px - dx, h, pz - dz, px + dx, h, pz + dz,
            .028, j ? 0x96edff : 0xe6fffe, light * 1.61, .6);
        }
      }
    }, true);
  }

  private swing(e: GameEventMap['melee_swing']) {
    const { x, z, range, angle, arcDeg } = e;
    const color = attackDye(e), span = arcDeg * Math.PI / 180;
    const full = arcDeg === 360;
    const weight = e.weaponId === 'fire_axe' ? 1.25 : .94;
    if (e.weaponId === 'fan') this.snowfall(e);
    if (e.bonus === 'refund') {
      this.add(.45, (t, fade) => {
        if (this.reduced) {
          this.ink.arc(x, .19, z, .75, .086, JADE, fade);
          return;
        }
        const r = .36 + (range - .36) * fade ** 2;
        for (let i = 0; i < 3; i++) {
          const a = angle + i * TAU / 3 + t * 2;
          const glow = Math.sin(Math.PI * t);
          this.ink.arc(x, .23 + t, z, r, .079, JADE, 1.5 * glow, a - .55, .55, true, .14);
          this.ink.glow(x + Math.cos(a) * r, .37 + t, z + Math.sin(a) * r, .24, JADE, 1.75 * glow);
        }
      }, true);
    }
    this.add(full ? .41 : .29, (t, fade) => {
      const travel = this.reduced ? .7 : 1 - (1 - t) ** 3;
      const r = range * (.82 + .16 * travel);
      const sweep = this.reduced ? 1 : .62 + .38 * travel;
      const start = angle - span * .5;
      const y = .85 - .24 * travel;
      // The fine leading edge stays inside the gameplay sector. Uneven
      // secondary hairs follow the sweep with a lower, warmer edge.
      this.ink.arc(x, y, z, r * .89, .44 * weight, color, .61 * fade, start, span * sweep, true, .17);
      this.ink.arc(x, y, z, r, .092 * weight, IVORY, 1.5 * fade, start, span * sweep, true, .17);
      this.ink.arc(x, y, z, r * .94, .048, color, fade, start + span * .08, span * (sweep - .12), true, .23);
      this.ink.arc(x, y, z, r * .76, .044, color, .84 * fade, start, span * sweep * .79, true, .32);
      if (this.reduced) return;
      for (let i = 0; i < (full ? 24 : 12); i++) {
        const a = start + span * sweep * ((i * .618) % 1);
        const d = r * (.87 + .18 * Math.sin(i * 17) + .2 * travel);
        this.ink.line(x + d * Math.cos(a - .09), y, z + d * Math.sin(a - .09),
          x + d * Math.cos(a), y + .22 * Math.sin(i * 5), z + d * Math.sin(a), .04, color, fade);
        if (full && i % 2 === 0) {
          const h = y + (.41 + .21 * Math.cos(i)) * travel;
          this.ink.line(x + d * Math.cos(a), y, z + d * Math.sin(a),
            x + d * Math.cos(a + .1), h, z + d * Math.sin(a + .1), .082, GOLD, 1.3 * fade, .74);
        }
      }
    }, true);
    if (e.contacts) this.shakeCallback?.((e.bonus === 'interrupt' ? .21 : .095) * weight);
  }

  private burst(x: number, y: number, z: number, color: number, scale: number, duration = .32) {
    const seed = x * 7.4 + z * 3.2;
    this.add(duration, (t, fade) => {
      const flash = fade ** 3;
      this.ink.glow(x, y, z, scale * 1.36, color, flash * 1.5);
      this.ink.glow(x, y + .03, z, scale * .59, IVORY, flash * 1.6);
      if (this.reduced) return;
      for (let i = 0; i < 7 + scale * 5; i++) {
        const angle = i * 2.4 + seed;
        const dx = Math.cos(angle), dz = Math.sin(angle);
        const speed = (.75 + .34 * Math.sin(i * 7.15 + seed)) * scale;
        const r = speed * (.19 + 1.3 * (1 - fade ** 2));
        const tail = Math.max(0, r - speed * (.05 + .59 * fade ** 3));
        const h = y + (speed * 1.35 + .3) * t - 1.22 * t * t;
        this.ink.line(x + tail * dx, h - .095 * fade, z + tail * dz,
          x + r * dx, h, z + r * dz, .025 + .045 * fade * scale, i % 4 ? color : IVORY, fade);
      }
    });
  }

  private seal(x: number, z: number, radius: number, color: number) {
    this.add(.68, (t, fade) => {
      const r = radius * (this.reduced ? 1 : 1 - .8 * fade ** 3);
      this.ink.arc(x, .14, z, r, .061, color, fade);
      this.ink.arc(x, .14, z, r * .9, .21, color, .26 * fade);
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 + (this.reduced ? 0 : t * .23);
        this.ink.arc(x, .15, z, r * .84, .068, color, fade, a, .49, true);
        const c = Math.cos(a), s = Math.sin(a);
        this.ink.line(x + c * r * .91, .14, z + s * r * .91, x + c * r, .14, z + s * r, .07, IVORY, fade);
      }
    });
  }

  spawnGodLightPillar(x: number, z: number, color = 0xe0f2fe, duration = 1.6): void {
    this.add(duration, (t, fade) => {
      const alpha = Math.sin(Math.PI * t);
      this.ink.glow(x, .29, z, 3, color, alpha);
      for (let i = 0; i < 22; i++) {
        const a = i * TAU / 22;
        const dx = Math.cos(a), dz = Math.sin(a);
        const h = this.reduced ? 4 : 2 + 8 * ((t + i * .61) % 1);
        this.ink.line(x + dx, .18, z + dz, x + dx * .76, h, z + dz * .76, .18, color, alpha * .42, 1);
      }
      this.ink.arc(x, .22, z, 1 + .35 * fade, .12, color, alpha);
    });
  }

  update(dt: number, reduced = false, playerDt = dt): void {
    this.reduced = reduced;
    this.ink.clear();
    this.sound?.clear();
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i]!;
      fx.age += fx.playerClock ? playerDt : dt;
      if (fx.age >= fx.lifetime) this.effects.splice(i, 1);
      else {
        const t = fx.age / fx.lifetime;
        fx.draw(t, 1 - t);
      }
    }
    this.ink.flush();
    this.sound?.flush();
  }

  clear(): void {
    this.effects.length = 0;
    this.ink.clear();
    this.sound?.clear();
  }

  unbindEvents(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers.length = 0;
  }

  dispose(): void {
    this.clear();
    this.unbindEvents();
    disposeModel(this.root);
  }
}
