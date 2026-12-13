import * as THREE from 'three';
import { DASH_FREQUENCY, MIN_STRIDE_SPEED, strideFrequency } from '@/core/stride';
import { getWeapon } from '@/data';
import type { TravellerMotion } from './TravellerShowcase';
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
  private readonly head: THREE.Object3D;
  private readonly torso: THREE.Object3D;
  private readonly eyes?: number[];
  private readonly position = new THREE.Vector3();
  private readonly strideTint = new THREE.Uniform(new THREE.Vector3());
  private hp?: number;
  private active = '';
  private phase = 0;
  private reaction = '';
  private remaining = 0;
  private duration = 0;
  private rate = 1;
  private cooldown = 0;
  private previousWeapon = '';
  private pendingAttack = false;
  private alternate = false;
  private dashing = false;

  constructor(private readonly actor: ImportedActor, body: THREE.SkinnedMesh) {
    actor.materials.push(fitTravellerSkin(actor.model, body, this.strideTint));
    this.hips = actor.model.getObjectByName('Hips')!;
    this.head = actor.model.getObjectByName('Head')!;
    this.torso = actor.model.getObjectByName('Torso')!;
    if (body.morphTargetDictionary?.Blink === 0) this.eyes = body.morphTargetInfluences;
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
    if (this.eyes) {
      const t = this.actor.mixer.time % 11.6;
      // Fast close, short hold and a softer opening. Morph weights are
      // instance-local, even when the hub and field share a geometry.
      const blink = (start: number) => THREE.MathUtils.smoothstep(t - start, 0, .061) *
        (1 - THREE.MathUtils.smoothstep(t - start, .081, .196));
      this.eyes[0] = Math.max(blink(2.08), blink(5.96), blink(6.25) * .78, blink(10.25));
    }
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
    this.strideTint.value.setScalar(0);
    this.sample(dt);
    if (this.eyes && name === 'Death') this.eyes[0] = THREE.MathUtils.smoothstep(
      this.actor.actions.get('Death')!.time, 0, .24);
    this.gear.mount.visible = /_Gun$|Slash$|Stab$/.test(name);
  }

  attack(): void { this.pendingAttack = true; }

  endGesture(): void {
    this.pendingAttack = false;
    this.remaining = this.cooldown = 0;
    this.reaction = '';
    this.alternate = false;
    this.gear.relax();
  }

  private play(name: string, blend: number, once = false, rate = 1): void {
    const next = this.actor.actions.get(name)!;
    this.actor.play(name, blend, once, rate);
    if (!once && !name.startsWith('Idle')) next.time = this.phase * next.getClip().duration;
    this.active = name;
  }

  update(p: TravellerMotion | null, dt: number): void {
    // A pause on the last frame of a one-shot must hold the visible pose
    // until time advances, while still permitting an initial hot swap.
    if (p && dt === 0 && p.hp > 0 && this.hp !== undefined && this.gear.id === this.previousWeapon &&
        this.active === this.actor.root.userData.animation && !this.pendingAttack) return;
    this.restore();
    if (!p) {
      this.strideTint.value.setScalar(0);
      this.play('Idle', 0);
      this.sample(dt);
      const time = this.actor.mixer.time;
      // Hold the horizon for a few breaths, glance toward the dial, then
      // return. The shoulders catch up a little later than the eyes.
      const glance = (t: number) => THREE.MathUtils.smoothstep(t, 0, .52) *
        (1 - THREE.MathUtils.smoothstep(t, 1.64, 2.7));
      const beat = time % 11.6 - 2.08;
      this.head.rotateY(.19 * glance(beat) - .13 * glance(beat - 4));
      this.head.rotateX(.067 * glance(beat - 4) - .035 * glance(beat) + .015 * Math.sin(time * 2.36));
      this.torso.rotateY(.047 * glance(beat - .21) - .032 * glance(beat - 4.15));
      this.torso.rotateZ(.011 * Math.sin(time * 1.32));
      this.gear.rest(time, dt);
      return;
    }
    if (p.hp <= 0) {
      this.actor.die();
      this.preview(dt, 'Death');
      return;
    }
    const speed = Math.hypot(p.vx, p.vz), moving = speed > MIN_STRIDE_SPEED, dash = p.dashTimer > 0;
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
    // A dash cancels the previous follow-through once. A new attack during
    // the step still reaches the arms while the legs follow the dodge path.
    if (dash && !this.dashing) this.remaining = 0;
    this.dashing = dash;
    if (this.hp !== undefined && p.hp < this.hp) {
      this.react('HitReact', .29);
    } else if (fired) {
      if (melee) {
        const thrust = (id === 'vibro_blade' || id === 'peachwood_sword') && this.alternate;
        const cadence = id === 'fan' ? .36 : id === 'lantern' ? .62 : id === 'pan' ? .43 : .51;
        const duration = Math.min(cadence, interval * .87) / (p.geneActiveTimer > 0 ? 1.4 : 1);
        this.react((moving || dash ? 'Run_' : '') + (thrust ? 'Stab' : 'Slash'), duration);
        this.alternate = !this.alternate;
      } else this.gear.kick();
    }
    this.hp = p.hp;
    const reacting = this.remaining > 0;
    const walk = p.isSneaking && !dash;
    const stem = dash ? 'Run' : !moving ? 'Idle' : walk ? 'Walk' : 'Run';
    const frequency = dash ? DASH_FREQUENCY : moving ? strideFrequency(speed, walk) : 0;
    const rate = frequency ? frequency * this.actor.actions.get(stem)!.getClip().duration : 1;
    // Start a new upper-body loop on the same foot, including a late
    // model load. Isolated previews advance locally without a simulation.
    if (p.stridePhase != null) this.phase = (1 + p.stridePhase - frequency * dt) % 1;
    if (reacting) {
      this.play(this.reaction, .044, true, this.rate);
      if (this.reaction !== 'HitReact') {
        // Bring the crossing forward to meet the spark and leave more
        // time for follow-through without changing the simulation clock.
        const swing = this.actor.actions.get(this.reaction)!;
        const u = Math.min(1, 1 - (this.remaining - dt) / this.duration);
        swing.time = Math.max(0, (u + .56 * u * (1 - u)) * swing.getClip().duration - dt * this.rate);
      }
    }
    else this.play(stem + (melee || dash ? '' : '_Gun'), dash ? .055 : .118, false, rate);
    this.phase = p.stridePhase ?? (this.phase + dt * frequency) % 1;
    this.sample(dt);
    const action = this.actor.actions.get(this.active)!;
    const progress = action.time / action.getClip().duration;
    const envelope = reacting ? THREE.MathUtils.smoothstep(progress, 0, .16) *
      (1 - THREE.MathUtils.smoothstep(progress, .69, 1)) : 0;
    const dodge = this.stride.update(p, dt, this.actor.mixer.time, this.phase, frequency);
    const tint = this.strideTint.value;
    if (p.dashKind === 'blood_mist') tint.set(.68, .013, .047);
    else if (p.dashKind === 'spirit_step') tint.set(.041, .54, .43);
    else tint.setScalar(0);
    tint.multiplyScalar(dodge);
    if (this.eyes && reacting && this.reaction === 'HitReact')
      this.eyes[0] = Math.max(this.eyes[0]!, envelope);
    this.gear.update(p, dt, dodge, envelope, this.reaction === 'HitReact', progress);
    this.remaining = Math.max(0, this.remaining - dt);
  }

  private react(name: string, duration: number): void {
    this.duration = this.remaining = duration;
    this.reaction = name;
    const action = this.actor.actions.get(name)!;
    this.rate = action.getClip().duration / duration;
    if (this.active === name) action.reset();
  }
}
