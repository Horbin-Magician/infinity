import * as THREE from 'three';
import { getWeapon } from '@/data';
import type { PlayerState } from '@/core/types';
import type { ImportedActor } from './ImportedActor';
import { fitTravellerSkin } from './travellerFinish';
import { TravellerGear } from './travellerGear';
import { TravellerStride } from './travellerStride';

/** The HD player has its own rest axes and connected ankles. Never apply the
 * survivor's atlas, head scale, procedural clothing or position-track edits. */
export class InkTraveller {
  readonly gear: TravellerGear;
  private readonly stride: TravellerStride;
  private readonly pose;
  private readonly hips: THREE.Object3D;
  private readonly position = new THREE.Vector3();
  private hp?: number;
  private active = '';
  private phase = 0;
  private reaction = '';
  private remaining = 0;
  private rate = 1;
  private cooldown = 0;
  private previousWeapon = '';
  private pendingAttack = false;
  private alternate = false;

  constructor(private readonly actor: ImportedActor, body: THREE.SkinnedMesh) {
    actor.materials.push(fitTravellerSkin(actor.model, body));
    this.hips = actor.model.getObjectByName('Hips')!;
    this.gear = new TravellerGear(actor.model);
    this.stride = new TravellerStride(actor.model, actor.actions);
    this.pose = body.skeleton.bones.map(joint => ({ joint, rotation: joint.quaternion.clone() }));
    actor.play('Idle_Gun', 0);
    this.active = 'Idle_Gun';
    this.sample(0);
  }

  // Restore prior to evaluating Three's mixer. It skips unchanged tracks
  // (including an exact zero-delta pause) and won't clear procedural offsets.
  private sample(dt: number): void {
    this.actor.mixer.update(dt);
    this.position.copy(this.hips.position);
    for (const { joint, rotation } of this.pose) rotation.copy(joint.quaternion);
  }

  restore(): void {
    this.hips.position.copy(this.position);
    for (const { joint, rotation } of this.pose) joint.quaternion.copy(rotation);
  }

  // Review playback and the death hold use the native clip, without IK.
  preview(dt: number, name: string): void {
    this.restore();
    this.sample(dt);
    this.gear.mount.visible = /_Gun$|Slash$|Stab$/.test(name);
  }

  attack(): void { this.pendingAttack = true; }

  private play(name: string, blend: number, once = false, rate = 1): void {
    const next = this.actor.actions.get(name)!;
    this.actor.play(name, blend, once, rate);
    if (!once && this.active !== name && !name.startsWith('Idle')) next.time = this.phase * next.getClip().duration;
    this.active = name;
  }

  update(p: PlayerState | null, dt: number): void {
    // A pause on the last frame of a one-shot must hold the visible pose
    // until time advances, while still permitting an initial hot swap.
    if (p && dt === 0 && p.hp > 0 && this.hp !== undefined && this.gear.id === this.previousWeapon &&
        this.active === this.actor.root.userData.animation && !this.pendingAttack) return;
    this.restore();
    if (!p) {
      this.play('Idle', 0);
      this.sample(dt);
      this.gear.rest(this.actor.mixer.time);
      return;
    }
    if (p.hp <= 0) {
      this.actor.die();
      this.preview(dt, 'Death');
      return;
    }
    const speed = Math.hypot(p.vx, p.vz), moving = speed > .1, dash = p.dashTimer > 0;
    const { melee, id } = this.gear;
    const interval = 1 / getWeapon(id).fireRate;
    if (id !== this.previousWeapon) {
      this.remaining = this.cooldown = 0;
      this.alternate = false;
      this.previousWeapon = id;
    }
    // Real attack events survive multiple simulation steps. The timer edge
    // also supports a late GLB swap and the isolated art review scene.
    const fired = this.pendingAttack || (p.fireCooldown > this.cooldown + .02 &&
      Math.abs(interval - p.fireCooldown) < .03);
    this.pendingAttack = false;
    this.cooldown = p.fireCooldown;
    if (dash) {
      this.remaining = 0;
    } else if (this.hp !== undefined && p.hp < this.hp) {
      this.react('HitReact', .29);
    } else if (fired) {
      if (melee) {
        const thrust = id !== 'fire_axe' && this.alternate;
        const duration = Math.min(.53, interval * .87) / (p.geneActiveTimer > 0 ? 1.4 : 1);
        this.react((moving ? 'Run_' : '') + (thrust ? 'Stab' : 'Slash'), duration);
        this.alternate = !this.alternate;
      } else this.gear.kick();
    }
    this.hp = p.hp;
    const reacting = this.remaining > 0;
    const walk = p.isSneaking && !dash;
    const stem = dash ? 'Run' : !moving ? 'Idle' : walk ? 'Walk' : 'Run';
    const rate = dash ? 1.8 : !moving ? 1 : THREE.MathUtils.clamp(speed / (walk ? 1.08 : 2.79), .55, walk ? 2.55 : 1.86);
    if (reacting) this.play(this.reaction, .044, true, this.rate);
    else this.play(stem + (melee || dash ? '' : '_Gun'), dash ? .055 : .118, false, rate);
    if (moving || dash) this.phase = (this.phase + dt * rate / this.actor.actions.get(stem)!.getClip().duration) % 1;
    this.sample(dt);
    const action = this.actor.actions.get(this.active)!;
    const progress = action.time / action.getClip().duration;
    const envelope = reacting ? THREE.MathUtils.smoothstep(progress, 0, .16) *
      (1 - THREE.MathUtils.smoothstep(progress, .69, 1)) : 0;
    const dodge = this.stride.update(p, dt, this.actor.mixer.time, this.phase);
    this.gear.update(p, dt, dodge, envelope, this.reaction === 'HitReact');
    this.remaining = Math.max(0, this.remaining - dt);
  }

  private react(name: string, duration: number): void {
    this.remaining = duration;
    this.reaction = name;
    const action = this.actor.actions.get(name)!;
    this.rate = action.getClip().duration / duration;
    if (this.active === name) action.reset();
  }
}
