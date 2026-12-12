import { Euler, MathUtils, Object3D, Quaternion, Vector3 } from 'three';

// The traveller is authored in metres, +Z forward, +X on the watch side.
// Work in the chain parent's frame so camera, heading and actor scale never
// enter the solver. Also used by the offline animation baker.
export class TravellerLimb {
  readonly upper: Object3D;
  readonly lower: Object3D;
  readonly tip: Object3D;
  private readonly upperAxis: Vector3;
  private readonly lowerAxis: Vector3;
  private readonly a: number;
  private readonly b: number;
  private readonly line = new Vector3();
  private readonly bend = new Vector3();
  private readonly joint = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly inverse = new Quaternion();

  constructor(model: Object3D, limb: 'Arm' | 'Leg', side: 'L' | 'R') {
    this.upper = model.getObjectByName('Upper' + limb + side)!;
    this.lower = model.getObjectByName('Lower' + limb + side)!;
    this.tip = model.getObjectByName((limb === 'Arm' ? 'Hand' : 'Foot') + side)!;
    this.a = this.lower.position.length();
    this.b = this.tip.position.length();
    this.upperAxis = this.lower.position.clone().normalize();
    this.lowerAxis = this.tip.position.clone().normalize();
  }

  /** Returns the animated ankle or wrist relative to the hip or shoulder. */
  offset(out: Vector3): Vector3 {
    return out.copy(this.tip.position).applyQuaternion(this.lower.quaternion)
      .add(this.lower.position).applyQuaternion(this.upper.quaternion);
  }

  solve(target: Vector3, pole: Vector3, orientation: Quaternion, weight = 1): void {
    if (weight <= 0) return;
    const { a, b, line, bend, joint, rotation, inverse } = this;
    const length = target.length();
    if (length < 1e-6) return;
    const distance = MathUtils.clamp(length, Math.abs(a - b) + 1e-6, a + b - 1e-6);
    line.copy(target).multiplyScalar(1 / length);
    bend.copy(pole).addScaledVector(line, -pole.dot(line));
    if (bend.lengthSq() < 1e-8) {
      if (Math.abs(line.x) < .9) bend.set(1, 0, 0);
      else bend.set(0, 1, 0);
      bend.addScaledVector(line, -bend.dot(line));
    }
    const along = (distance * distance + a * a - b * b) / (2 * distance);
    joint.copy(line).multiplyScalar(along).addScaledVector(bend.normalize(), Math.sqrt(Math.max(0, a * a - along * along)));
    line.multiplyScalar(distance).sub(joint).normalize();
    rotation.setFromUnitVectors(this.upperAxis, joint.normalize());
    this.upper.quaternion.slerp(rotation, weight);
    inverse.copy(rotation).invert();
    rotation.setFromUnitVectors(this.lowerAxis, line);
    this.lower.quaternion.slerp(inverse.multiply(rotation), weight);
    this.tip.quaternion.slerp(inverse.copy(rotation).invert().multiply(orientation), weight);
  }
}

const radians = MathUtils.DEG2RAD;

/** Per-hand local frame, including the bias of the sculpt's relaxed A pose. */
export class TravellerArm extends TravellerLimb {
  private readonly sign: number;
  private readonly knuckle: Object3D;
  private readonly fingers: Object3D;
  private readonly thumb: Object3D;
  private readonly target = new Vector3();
  private readonly pole = new Vector3();
  private readonly orientation = new Quaternion();
  private readonly angles = new Euler(0, 0, 0, 'YXZ');

  constructor(model: Object3D, side: 'L' | 'R') {
    super(model, 'Arm', side);
    this.sign = side === 'L' ? 1 : -1;
    this.knuckle = model.getObjectByName('Knuckle' + side)!;
    this.fingers = model.getObjectByName('Fingertips' + side)!;
    this.thumb = model.getObjectByName('Thumb' + side)!;
  }

  curl(amount: number, weight = 1): void {
    const s = this.sign * amount;
    const { orientation, angles } = this;
    this.knuckle.quaternion.slerp(orientation.setFromEuler(angles.set(-.12 * amount, .02 * s, -1.35 * s)), weight);
    this.fingers.quaternion.slerp(orientation.setFromEuler(angles.set(-.14 * amount, 0, -1.48 * s)), weight);
    this.thumb.quaternion.slerp(orientation.setFromEuler(angles.set(.34 * amount, .48 * s, .18 * s)), weight);
  }

  // x is measured from the centre of the chest, y/z from the shoulder.
  pose(x: number, y: number, z: number, lift: number, yaw: number, roll: number,
       grip: number, weight = 1, elbow = .65, chestInverse?: Quaternion): void {
    if (weight <= 0) return;
    this.target.set(x, y, z);
    this.pole.set(this.sign * elbow, -1, -.62);
    this.orientation.setFromEuler(this.angles.set(-lift * radians, yaw * radians, (roll - this.sign * 14.6) * radians));
    if (chestInverse) {
      this.target.applyQuaternion(chestInverse);
      this.orientation.premultiply(chestInverse);
    }
    this.target.x -= this.upper.position.x;
    this.solve(this.target, this.pole, this.orientation, weight);
    this.curl(grip, weight);
  }
}
