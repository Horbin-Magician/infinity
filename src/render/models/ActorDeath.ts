import * as THREE from 'three';
import type { ImportedActor } from './ImportedActor';

/** Captures the final pose once; no game entity is retained after removal. */
export class ActorDeath {
  private age = 0;
  private shadowsHidden = false;
  private readonly actor: ImportedActor | undefined;
  private readonly body: THREE.Object3D;
  private readonly position: THREE.Vector3;
  private readonly rotation: THREE.Euler;
  private readonly scale: THREE.Vector3;
  private readonly ghost: boolean;
  private readonly stalker: boolean;
  private readonly materials = new Map<THREE.Material, number>();

  constructor(readonly mesh: THREE.Group) {
    this.actor = mesh.userData.importedActor;
    const rig = mesh.userData.enemyAnim;
    this.body = rig?.bodyRoot ?? mesh;
    this.position = this.body.position.clone();
    this.rotation = this.body.rotation.clone();
    this.scale = this.body.scale.clone();
    const kind = this.actor?.visualKey ?? rig?.kind;
    this.ghost = kind === 'enemy_wraith' || kind === 'enemy_bride';
    this.stalker = kind === 'enemy_stalker';
    // Unregister unloaded fallbacks so they cannot turn into living GLBs mid-death.
    if (!this.actor) {
      mesh.userData.releaseModel?.();
      delete mesh.userData.releaseModel;
    }
    this.actor?.die();
    const hp = mesh.getObjectByName('hp_bg');
    if (hp) hp.visible = false;
    mesh.scale.setScalar(1);
    mesh.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          this.materials.set(m, m.opacity);
        }
      }
    });
  }

  update(dt: number): void {
    this.age += dt;
    if (this.actor) this.actor.updateDeath(dt);
    else {
      const p = Math.min(1, this.age / (this.ghost ? 1.6 : 0.65));
      const ease = p * p * (3 - 2 * p);
      this.body.position.copy(this.position);
      this.body.rotation.copy(this.rotation);
      this.body.scale.copy(this.scale);
      if (this.ghost) {
        this.body.scale.y *= 1 - ease * 0.85;
        this.body.scale.x *= 1 + ease * 0.25;
        this.body.rotation.y += ease * 0.6;
        this.body.position.y -= this.position.y * ease;
      } else if (this.stalker) {
        this.body.scale.y *= 1 - ease * 0.65;
        this.body.position.y -= this.position.y * ease;
      } else {
        this.body.rotation.z -= ease * Math.PI * 0.48;
        this.body.position.y += ease * 0.38;
      }
    }
    const fade = this.ghost
      ? Math.max(0, 1 - this.age / 2.5)
      : Math.min(1, Math.max(0, 4 - this.age));
    this.actor?.cast?.dissolve(1 - fade, this.ghost);
    if (fade < 0.5 && !this.shadowsHidden) {
      this.mesh.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = false;
      });
      this.shadowsHidden = true;
    }
    if (fade < 1)
      for (const [m, opacity] of this.materials) {
        if (!m.transparent) {
          m.transparent = true;
          m.needsUpdate = true;
        }
        m.opacity = opacity * fade;
      }
  }
}
