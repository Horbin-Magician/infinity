import * as THREE from 'three';
import type { TravellerMotion } from './TravellerShowcase';
import { DASH_DURATION } from '@/core/systems/MovementSystem';
import { MIN_STRIDE_SPEED } from '@/core/stride';
import { TravellerLimb } from './travellerPose';

const { damp, clamp, smoothstep } = THREE.MathUtils;

// Sample just the pelvis and two chains, without a second rig or mixer.
// During a running action the arms use the item's cadence while the feet
// stay on the same part of the stride, including a change of equipment.
function gaitSampler(model: THREE.Object3D, clip: THREE.AnimationClip) {
  const tracks = clip.tracks.filter(t => /^(Hips\.position|(?:UpperLeg|LowerLeg|Foot)[LR]\.quaternion)$/.test(t.name))
    .map(track => ({
      bone: model.getObjectByName(track.name.split('.')[0]!)!,
      position: track instanceof THREE.VectorKeyframeTrack,
      curve: track.InterpolantFactoryMethodLinear(),
    }));
  const q = new THREE.Quaternion(), v = new THREE.Vector3();
  return (phase: number, weight: number) => {
    if (weight <= 0) return;
    for (const { bone, position, curve } of tracks) {
      const key = curve.evaluate(phase * clip.duration);
      if (position) bone.position.lerp(v.fromArray(key), weight);
      else bone.quaternion.slerp(q.fromArray(key), weight);
    }
  };
}

/** Project the original footfall onto the travel vector without turning the chest.
 * Lowering the hips must not lower the ground, including during a diagonal dash. */
export class TravellerStride {
  private readonly hips: THREE.Object3D;
  private readonly abdomen: THREE.Object3D;
  private readonly torso: THREE.Object3D;
  private readonly neck: THREE.Object3D;
  private readonly legs;
  private readonly walk;
  private readonly run;
  private drive = 0;
  private walkWeight = 0;
  private reachScale = 1;
  private readonly pole = new THREE.Vector3();
  private readonly yawRotation = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private forward = 1;
  private lateral = 0;
  private speed = 0;
  private crouch = 0;
  private yaw: number | undefined;
  private lag = 0;
  private readonly drift = [0, 0, 0];
  private paceX = 0;
  private paceZ = 0;
  private landing = 0;
  private wasDashing = false;
  private heading = 0;
  private reverse = false;

  constructor(model: THREE.Object3D, actions: ReadonlyMap<string, THREE.AnimationAction>) {
    this.walk = gaitSampler(model, actions.get('Walk')!.getClip());
    this.run = gaitSampler(model, actions.get('Run')!.getClip());
    this.hips = model.getObjectByName('Hips')!;
    this.abdomen = model.getObjectByName('Abdomen')!;
    this.torso = model.getObjectByName('Torso')!;
    this.neck = model.getObjectByName('Neck')!;
    this.legs = (['L', 'R'] as const).map(side => {
      const chain = new TravellerLimb(model, 'Leg', side);
      return {
        chain, sign: side === 'L' ? 1 : -1,
        front: model.getObjectByName('CoatFront' + side)!,
        back: model.getObjectByName('CoatBack' + side)!,
        wind: [1, 2, 3].map(n => model.getObjectByName('Wind' + n + side)!),
        rest: chain.lower.position.clone().add(chain.tip.position),
        reach: chain.lower.position.length() + chain.tip.position.length() - .0001,
        offset: new THREE.Vector3(), rotation: new THREE.Quaternion(),
      };
    });
  }

  update(player: TravellerMotion, dt: number, time: number, phase: number, frequency: number): number {
    const { vx, vz, facingAngle: yaw } = player;
    const dashing = player.dashTimer > 0;
    const travel = Math.hypot(vx, vz);
    if (travel > MIN_STRIDE_SPEED || dashing) {
      // A hasted crouch needs a longer step. Preserve the low posture as
      // the legs blend toward the faster gait on the same support foot.
      const walk = player.isSneaking && !dashing ? 1 - smoothstep(travel, 3.08, 4.82) : 0;
      this.walkWeight = this.drive ? this.walkWeight + clamp(walk - this.walkWeight, -dt * 9, dt * 9) : walk;
      this.drive = Math.min(1, this.drive + dt * 9);
      this.run(phase, this.walkWeight === 1 ? 0 : this.drive);
      this.walk(phase, this.walkWeight * this.drive);
    } else this.drive = 0;
    const dx = dashing ? player.dashDirX : vx;
    const dz = dashing ? player.dashDirZ : vz;
    const length = Math.hypot(dx, dz);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    // Compare actual travel to its trailing average in world space. A
    // camera turn alone must not be mistaken for a change in velocity.
    const nx = vx / Math.max(4.6, travel), nz = vz / Math.max(4.6, travel);
    this.paceX = damp(this.paceX, nx, 11, dt);
    this.paceZ = damp(this.paceZ, nz, 11, dt);
    const push = clamp((nx - this.paceX) * c + (nz - this.paceZ) * s, -1, 1);
    const bank = clamp((nx - this.paceX) * s - (nz - this.paceZ) * c, -1, 1);
    if (length > .1) {
      this.forward = damp(this.forward, (dx * c + dz * s) / length, 18, dt);
      this.lateral = damp(this.lateral, (dx * s - dz * c) / length, 18, dt);
    }
    this.speed = damp(this.speed, Math.min(1, travel / 4.6), 19, dt);
    // Turn the lower body into a side step. Hysteresis avoids flipping the
    // trailing leg each time the cursor moves across a perpendicular heading.
    if (Math.abs(this.forward) > .22) this.reverse = this.forward < 0;
    const direction = this.reverse ? -1 : 1;
    const heading = Math.atan2(this.lateral * direction, this.forward * direction);
    this.heading = damp(this.heading, length > .1 ? clamp(heading, -1.12, 1.12) : 0, 17, dt);
    const sin = Math.sin(this.heading), cos = Math.cos(this.heading);
    const forward = this.forward * cos + this.lateral * sin;
    const lateral = this.lateral * cos - this.forward * sin;
    this.hips.rotateY(this.heading);
    this.abdomen.quaternion.premultiply(this.yawRotation.setFromAxisAngle(this.up, -.57 * this.heading));
    this.torso.quaternion.premultiply(this.yawRotation.setFromAxisAngle(this.up, -.43 * this.heading));
    this.crouch = damp(this.crouch, player.isSneaking ? 1 : 0, 18, dt);
    const delta = yaw - (this.yaw ?? yaw);
    if (dt > 0) {
      this.lag = clamp(this.lag + Math.atan2(Math.sin(delta), Math.cos(delta)), -1, 1) * Math.exp(-9 * dt);
      this.yaw = yaw;
      // Propagate the turn down the scarf chain. The tips settle last.
      const gust = this.lag + this.speed * (.15 + this.lateral * .31) - .29 * bank;
      for (let i = 0; i < 3; i++) {
        this.drift[i] = damp(this.drift[i]!, i ? this.drift[i - 1]! : gust, 24 - 4 * i, dt);
      }
      if (!dashing && this.wasDashing) this.landing = 1;
      this.wasDashing = dashing;
      this.landing = Math.max(0, this.landing - dt / .19);
    }
    const t = 1 - player.dashTimer / DASH_DURATION;
    const dodge = dashing ? smoothstep(t, 0, .24) * (1 - .8 * smoothstep(t, .52, 1)) : .2 * this.landing ** 2;
    const depth = player.dashKind === 'roll' ? .26 : player.dashKind === 'blood_mist' ? .18 : .11;
    const brace = Math.sin(Math.PI * this.landing) * this.landing;
    let drop = this.crouch * .135 + (dodge + .24 * brace) * depth + .03 * Math.abs(bank);
    // During support the source ankle travels 1250 (run) or 683 (walk)
    // drawing units per cycle. Match that slope to resolved world speed so
    // the boot stays planted through guarding, haste and sliding along walls.
    const support = THREE.MathUtils.lerp(1250, 683, this.walkWeight) * (1.78 / 1420);
    const scale = dashing ? 1.35 : frequency > 0 ? clamp(travel / (support * frequency), .18, 1.68) : 1;
    this.reachScale = damp(this.reachScale, scale, 28, dt);
    const lean = .24 * this.crouch + dodge * (depth + .23) * this.forward + push * .135 + .08 * brace;
    this.abdomen.rotateX(lean);
    this.neck.rotateX(-lean * .62);
    this.abdomen.rotateY(.22 * this.lag);
    this.neck.rotateY(-.19 * this.lag);
    this.abdomen.rotateZ(-this.lateral * (.11 * this.speed + dodge * .39) - bank * .16);
    this.neck.rotateZ(this.lateral * .08 * this.speed);

    for (const { chain, rest, sign, offset, rotation, reach } of this.legs) {
      chain.offset(offset);
      rotation.copy(chain.upper.quaternion).multiply(chain.lower.quaternion).multiply(chain.tip.quaternion);
      // Interpolating joint angles shortens the path of the sole at gait
      // transitions. Support the lower of the two boot corners in local Y.
      const pitchSin = 2 * rotation.x * rotation.w;
      const pitchCos = 1 - 2 * rotation.x * rotation.x;
      const sole = .1241 * pitchCos + Math.max(.1755 * pitchSin, -.0765 * pitchSin);
      offset.y = Math.max(offset.y, sole - this.hips.position.y - chain.upper.position.y);
      const advance = (offset.z - rest.z) * this.reachScale;
      // A short crossing step keeps the inside ankle clear of the opposite shin.
      const across = lateral * advance * sign;
      offset.x = rest.x + sign * clamp(across + .074 * Math.abs(sin), -.075, .29);
      offset.z = rest.z + forward * advance + this.crouch * .052;
      const vertical = Math.sqrt(Math.max(0, reach * reach - offset.x ** 2 - offset.z ** 2));
      drop = Math.max(drop, -offset.y - vertical);
    }
    this.hips.position.y -= drop;
    this.hips.position.z -= this.crouch * .052;
    for (const { chain, sign, offset, rotation, front, back, wind } of this.legs) {
      offset.y += drop;
      this.pole.set(.12 * sign + lateral * .27, 0, 1);
      chain.solve(offset, this.pole, rotation);
      const thigh = chain.upper.rotation.x;
      const spread = sign * (.032 + .045 * this.speed + .09 * dodge);
      front.rotation.x = Math.min(-.028, thigh - .075);
      back.rotation.x = Math.max(.07, thigh + .11) + .12 * this.speed + .21 * dodge;
      const sideways = chain.upper.rotation.z * .74;
      front.rotation.z = sideways + spread + .09 * bank;
      back.rotation.z = sideways * .72 + spread + .13 * this.drift[0]!;
      for (let i = 0; i < wind.length; i++) {
        const strip = wind[i]!;
        const wave = Math.sin(time * 7 - i * .9 + sign * .42);
        strip.rotateY(this.drift[i]! * (.32 + .09 * i));
        strip.rotateX((.045 * wave + .025) * this.speed + dodge * .085 - .095 * brace);
        strip.rotateZ(.056 * push + .042 * wave * (this.speed + brace));
      }
    }
    return dodge;
  }
}
