import * as THREE from 'three';
import type { EnemyEntity } from '@/core/types';
import type { ImportedActor } from './ImportedActor';
import { fitCastSkin } from './castFinish';
import { createRivalRailgun } from './rivalEquipment';

/** Native metre scale and in-place motion. Gameplay still owns movement,
 * facing, damage, telegraph timers and visibility. */
export class InkCast {
  private readonly skin;
  private readonly mount?: THREE.Group;
  private readonly role: string;
  private readonly windup: number;
  private readonly gait: [number, number];
  private hp?: number;
  private ranged = 0;
  private dash = 0;
  private state = '';
  private impulse = '';
  private remaining = 0;

  constructor(
    private readonly actor: ImportedActor,
    body: THREE.SkinnedMesh
  ) {
    this.skin = fitCastSkin(body);
    actor.materials.push(this.skin.material);
    this.role = body.userData.role;
    this.windup = body.userData.windup;
    this.gait = body.userData.gait;
    if (this.role === 'rival') {
      this.mount = createRivalRailgun();
      this.mount.rotation.y = -Math.PI / 2;
      this.mount.position.set(0, -0.047, 0);
      actor.model.getObjectByName('HandR')!.add(this.mount);
    }
    actor.play(this.mount ? 'Idle_Gun' : 'Idle', 0);
    this.preview(0, actor.root.userData.animation);
  }

  preview(dt: number, action: string): void {
    this.actor.mixer.update(dt);
    if (this.mount) this.mount.visible = /_Gun$|Fire|Dash|Punch/.test(action);
    this.skin.intensity.value = 1.18 + 0.17 * Math.sin(this.actor.mixer.time * 3.6);
    this.skin.material.emissive.setScalar(0);
  }

  private once(name: string, time: number) {
    this.remaining = time;
    this.impulse = name;
    if (this.actor.root.userData.animation === name) this.actor.actions.get(name)?.reset();
  }

  update(enemy: EnemyEntity, dt: number): void {
    if (dt === 0 && this.hp !== undefined) return;
    const actor = this.actor;
    const active = actor.root.userData.animation;
    const prepared = enemy.state === 'windup';
    if (enemy.stunTimer > 0 || (this.hp !== undefined && enemy.hp < this.hp)) {
      if (this.impulse !== 'HitReact' || enemy.hp < (this.hp ?? enemy.hp)) this.once('HitReact', 0.23);
    } else if (prepared) {
      if (this.state !== 'windup' || active !== 'Punch') this.once('Punch', 0);
    } else if (this.state === 'windup' && active === 'Punch') {
      this.impulse = 'Punch';
      this.remaining = 0.18;
    } else if (this.mount && this.hp !== undefined && enemy.dashCooldown > this.dash + 0.05) {
      this.once('Dash', 0.36);
    } else if (this.mount && this.hp !== undefined && enemy.rangedCooldown > this.ranged + 0.05) {
      this.once('Fire', 0.22);
    }
    this.hp = enemy.hp;
    this.state = enemy.state;
    this.dash = enemy.dashCooldown;
    this.ranged = enemy.rangedCooldown;

    if (prepared && this.impulse === 'Punch') {
      actor.play('Punch', 0.055, true);
      // A just-loaded GLB can enter an attack halfway through. Match its
      // phase to the simulation's remaining telegraph time.
      actor.actions.get('Punch')!.time = Math.max(0, this.windup - enemy.windupTimer - dt);
    } else if (enemy.stunTimer > 0 || this.remaining > 0) {
      actor.play(this.impulse, 0.052, true);
      this.remaining = Math.max(0, this.remaining - dt);
    } else {
      const speed = Math.hypot(enemy.vx, enemy.vz);
      const run = speed > (this.gait[0] + this.gait[1]) * 0.5;
      const stem = speed < 0.1 ? 'Idle' : run ? 'Run' : 'Walk';
      const name = stem + (this.mount ? '_Gun' : '');
      const rate = stem === 'Idle' ? 1 : THREE.MathUtils.clamp(speed / this.gait[run ? 1 : 0], 0.54, 1.64);
      actor.play(name, 0.115, false, rate);
      if (active !== name && stem !== 'Idle' && /^(Walk|Run)/.test(active)) {
        const previous = actor.actions.get(active)!;
        const next = actor.actions.get(name)!;
        next.time = (previous.time / previous.getClip().duration) * next.getClip().duration;
      }
      this.impulse = '';
    }
    this.preview(dt, actor.root.userData.animation);
    if (enemy.hitFlashTimer > 0) this.skin.material.emissive.setRGB(0.46, 0.163, 0.064);
    else if (prepared) {
      const amount = 1 - THREE.MathUtils.clamp(enemy.windupTimer / this.windup, 0, 1);
      this.skin.intensity.value += 0.62 + amount;
      this.skin.material.emissive.setRGB(0.1 * amount, 0.017 * amount, 0.003 * amount);
    } else if (enemy.geneActiveTimer > 0) this.skin.intensity.value += 1.2;
    if (this.mount) this.mount.visible = true;
  }
}
