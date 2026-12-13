import * as THREE from 'three';
import type { PlayerState } from '@/core/types';
import { DEFAULT_MOTION, type MotionPreferences } from './motionPreferences';

type Subject = Pick<PlayerState, 'x' | 'z' | 'isAiming'>;

/**
 * Keep the screen axes parallel to the movement axes. Lead comes from cursor
 * displacement in a stationary reference frame, never from the character's
 * facing (which is itself a result of the previous camera projection).
 */
export class FieldCamera {
  distanceScale = 1;
  private readonly ray = new THREE.Raycaster();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1);
  private readonly hit = new THREE.Vector3();
  private readonly pointer = new THREE.Vector2();
  private readonly offset = new THREE.Vector2();
  private readonly shake = new THREE.Vector2();
  private amplitude = 0;
  private time = 0;

  point(x: number, y: number) {
    this.pointer.set(x, y);
  }

  impulse(strength: number) {
    this.amplitude = Math.max(this.amplitude, Math.min(strength, 0.65));
    this.time = 0;
  }

  reset(camera: THREE.PerspectiveCamera, player: Subject) {
    this.offset.set(0, 0);
    this.shake.set(0, 0);
    this.amplitude = 0;
    this.update(camera, player, 0, false);
  }

  project(camera: THREE.PerspectiveCamera, player: Subject) {
    this.ray.setFromCamera(this.pointer, camera);
    if (!this.ray.ray.intersectPlane(this.plane, this.hit)) return null;
    const x = this.hit.x - this.shake.x;
    const z = this.hit.z - this.shake.y;
    // On the character, preserve the last facing instead of flipping it
    // through 180 degrees in response to a single pixel of pointer drift.
    if (Math.hypot(x - player.x, z - player.z) < 0.24) return { x: player.x, z: player.z };
    return { x, z };
  }

  update(camera: THREE.PerspectiveCamera, player: Subject, dt: number, reduced: boolean,
         { follow, shake }: MotionPreferences = DEFAULT_MOTION) {
    if (reduced) {
      this.offset.set(0, 0);
      this.shake.set(0, 0);
      this.amplitude = 0;
    } else {
      const x = this.pointer.x * camera.aspect, z = -this.pointer.y;
      const r = Math.hypot(x, z);
      const weight = THREE.MathUtils.smoothstep(r, 0.085, 1.06);
      const lead = follow * (player.isAiming ? 2.12 : 1.22) * weight / Math.max(0.01, r);
      if (follow === 0) this.offset.set(0, 0);
      else {
        this.offset.x = THREE.MathUtils.damp(this.offset.x, x * lead, 10, dt);
        this.offset.y = THREE.MathUtils.damp(this.offset.y, z * lead, 10, dt);
      }

      // A short, decaying impulse avoids random one-frame camera jumps.
      this.time += dt;
      this.amplitude *= Math.exp(-18 * dt);
      if (shake === 0 || this.amplitude < 0.001) this.amplitude = 0;
      this.shake.set(Math.sin(this.time * 83), Math.sin(this.time * 57) * 0.8)
        .multiplyScalar(this.amplitude * 0.42 * shake);
    }
    const x = player.x + this.offset.x + this.shake.x;
    const z = player.z + this.offset.y + this.shake.y;
    camera.position.set(x, 1 + 13.2 * this.distanceScale, z + 9.8 * this.distanceScale);
    camera.lookAt(x, 1, z);
    camera.updateMatrixWorld();
  }
}
