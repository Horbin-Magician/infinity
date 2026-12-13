import * as THREE from 'three';

const down = new THREE.Vector3(0, -1, 0);

/** A short fixed-length pendulum in world space. Only the knot is attached
 * to the animated grip. Movement of the hand pulls the mass along the arc. */
export class SilkPendant {
  private pivot?: THREE.Object3D;
  private ready = false;
  private readonly anchor = new THREE.Vector3();
  private readonly previous = new THREE.Vector3();
  private readonly support = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private readonly delta = new THREE.Vector3();
  private readonly local = new THREE.Quaternion();

  attach(prop: THREE.Object3D | undefined) {
    const next = prop?.getObjectByName('silk_pendant');
    if (next === this.pivot) return;
    if (this.pivot) this.pivot.quaternion.identity();
    this.pivot = next;
    this.ready = false;
  }

  settle() {
    this.ready = false;
    this.update(0);
  }

  update(dt: number) {
    const pivot = this.pivot;
    if (!pivot?.parent || (this.ready && !dt)) return;
    pivot.getWorldPosition(this.anchor);
    const span = pivot.userData.length * pivot.parent.scale.x * .76;
    if (!this.ready || this.anchor.distanceToSquared(this.previous) > 2.56 || dt > .12) {
      this.tip.copy(this.anchor).addScaledVector(down, span);
      this.velocity.setScalar(0);
      this.ready = true;
    } else {
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (let i = 1; i <= n; i++) {
        this.support.lerpVectors(this.previous, this.anchor, i / n);
        this.delta.copy(this.tip);
        this.velocity.multiplyScalar(Math.exp(-5 * h)).addScaledVector(down, 9.81 * h);
        this.tip.addScaledVector(this.velocity, h).sub(this.support).setLength(span).add(this.support);
        this.velocity.subVectors(this.tip, this.delta).multiplyScalar(1 / h).clampLength(0, 5.1);
      }
    }
    this.previous.copy(this.anchor);
    pivot.parent.getWorldQuaternion(this.local).invert();
    this.delta.subVectors(this.tip, this.anchor).applyQuaternion(this.local).normalize();
    if (this.delta.lengthSq() > .99) pivot.quaternion.setFromUnitVectors(down, this.delta);
  }
}
