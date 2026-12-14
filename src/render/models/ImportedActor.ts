import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { EnemyEntity, PlayerState } from '@/core/types';
import { InkTraveller } from './InkTraveller';
import { InkCast } from './InkCast';

export interface ActorTemplate {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  height: number;
  rotationY: number;
}

/** Check the rig before caching a download or replacing a working placeholder. */
export function actorBody(model: THREE.Object3D, key: string): THREE.SkinnedMesh {
  const body = model.getObjectByName(key === 'player' ? 'InkTraveller' : 'InkCast');
  if (!(body instanceof THREE.SkinnedMesh) ||
      (key !== 'player' && (key !== 'enemy_' + body.userData.role || !(body.userData.boardHeight > 0)))) {
    throw new Error(`Invalid actor rig for ${key}`);
  }
  return body;
}

/** Geometry is shared. Each actor owns its skeleton, pose and animation mixer. */
export class ImportedActor {
  readonly root = new THREE.Group();
  readonly model: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly skeleton: THREE.Skeleton;
  readonly ink?: InkTraveller;
  readonly cast?: InkCast;
  private current = '';
  private dead = false;

  constructor(template: ActorTemplate, readonly visualKey: string, weaponId = 'pistol_9mm') {
    this.root.name = `glb_${visualKey}`;
    this.model = clone(template.scene);
    const body = actorBody(this.model, visualKey);
    this.skeleton = body.skeleton;
    this.root.add(this.model);
    this.model.rotation.y = template.rotationY;
    this.model.scale.multiplyScalar(template.height / (visualKey === 'player' ? 1.78 : body.userData.boardHeight));
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const clip of template.animations) this.actions.set(clip.name, this.mixer.clipAction(clip));
    if (visualKey === 'player') this.ink = new InkTraveller(this, body, weaponId);
    else this.cast = new InkCast(this, body);
  }

  setWeapon(id: string): void {
    this.ink?.gear.equip(id);
  }

  play(name: string, blend = 0.16, once = false, speed = 1): void {
    const next = this.actions.get(name);
    if (!next) throw new Error(`Unknown animation ${name} for ${this.visualKey}`);
    if (this.current !== name) {
      const previous = this.actions.get(this.current);
      next.reset().setEffectiveWeight(1).setEffectiveTimeScale(speed);
      next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
      next.clampWhenFinished = once;
      next.play();
      if (previous && blend > 0) next.crossFadeFrom(previous, blend, false);
      else previous?.stop();
      this.current = name;
      this.root.userData.animation = name;
    } else next.setEffectiveTimeScale(speed);
  }

  updatePlayer(player: PlayerState | null, dt: number): void {
    if (this.dead) this.updateDeath(dt);
    else this.ink?.update(player, dt);
  }

  updateEnemy(enemy: EnemyEntity, dt: number): void {
    if (enemy.hp <= 0) this.die();
    if (this.dead) this.updateDeath(dt);
    else this.cast?.update(enemy, dt);
  }

  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.play('Death', 0.1, true);
  }

  updateDeath(dt: number): void {
    (this.cast ?? this.ink)!.preview(dt, this.current);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.skeleton.dispose();
  }
}
