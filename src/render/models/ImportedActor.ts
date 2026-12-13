import { getWeapon } from '@/data';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { bevelBox } from './craft';
import { dressHiveActor } from './hiveActors';
import { addTailoredWear } from './tailoredWear';
import { createTraveller, travellerMotion } from './traveller';
import { InkTraveller } from './InkTraveller';
import { InkCast } from './InkCast';
import { addRivalEquipment, createRivalRailgun } from './rivalEquipment';
import { finishObject } from './surfaceFinish';
import { createWeaponMount } from './weapons';
import type { EnemyEntity, PlayerState } from '@/core/types';

export interface ActorTemplate {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  height?: number;
  scale?: number;
  rotationY?: number;
}

/** One mixer and one skeleton per actor; geometry and atlas textures remain shared. */
export class ImportedActor {
  readonly root = new THREE.Group();
  readonly model: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  readonly actions = new Map<string, THREE.AnimationAction>();
  readonly materials: THREE.MeshStandardMaterial[] = [];
  readonly ink?: InkTraveller;
  readonly cast?: InkCast;
  private current = '';
  private weapon = 'pistol_9mm';
  private lastHp: number | undefined;
  private lastFire = 0;
  private reaction = 0;
  private reactionClip = 'HitReact';
  private dead = false;
  private recoil = 0;
  private readonly poseBase = new Map<THREE.Object3D, THREE.Quaternion>();
  private readonly weapons: THREE.Object3D[] = [];
  private weaponMount: THREE.Group | undefined;
  private readonly head: THREE.Object3D | undefined;
  private readonly baseHeadScale = new THREE.Vector3();
  private readonly traveller?: ReturnType<typeof createTraveller>;

  constructor(template: ActorTemplate, readonly visualKey: string) {
    this.root.name = `glb_${visualKey}`;
    this.model = clone(template.scene);
    const tailored = (visualKey === 'player' || visualKey === 'enemy_rival')
      && this.model.getObjectByName('Matt') instanceof THREE.SkinnedMesh;
    this.root.add(this.model);
    this.model.rotation.y = template.rotationY ?? 0;
    const cast = this.model.getObjectByName('InkCast');
    if (cast instanceof THREE.SkinnedMesh && visualKey === `enemy_${cast.userData.role}`) {
      this.model.scale.multiplyScalar(template.height ? template.height / cast.userData.boardHeight : template.scale ?? 1);
      this.mixer = new THREE.AnimationMixer(this.model);
      for (const clip of template.animations) this.actions.set(clip.name, this.mixer.clipAction(clip));
      this.cast = new InkCast(this, cast);
      return;
    }
    const inkBody = this.model.getObjectByName('InkTraveller');
    if (visualKey === 'player' && inkBody instanceof THREE.SkinnedMesh) {
      // Native scale and pivot are already calibrated to the sole in metres.
      this.model.scale.multiplyScalar(template.height ? template.height / 1.78 : template.scale ?? 1);
      this.mixer = new THREE.AnimationMixer(this.model);
      for (const clip of template.animations) this.actions.set(clip.name, this.mixer.clipAction(clip));
      this.ink = new InkTraveller(this, inkBody);
      return;
    }
    this.head = this.model.getObjectByName('Head');
    if (this.head) { this.baseHeadScale.copy(this.head.scale); this.head.scale.multiplyScalar(0.72); }
    this.model.updateMatrixWorld(true);
    const box = new THREE.Box3();
    this.model.traverse((obj) => { if (obj instanceof THREE.SkinnedMesh) box.union(new THREE.Box3().setFromObject(obj)); });
    if (box.isEmpty()) box.setFromObject(this.model);
    const factor = template.height ? template.height / Math.max(0.01, box.max.y - box.min.y) : template.scale ?? 1;
    this.model.scale.multiplyScalar(factor);
    this.model.position.y -= box.min.y * factor;
    const ownedMaterials = new Map<THREE.Material, THREE.Material>();
    this.model.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.geometry.userData.shared = true;
      obj.castShadow = obj.receiveShadow = true;
      const material = (source: THREE.Material) => {
        let mat = ownedMaterials.get(source);
        if (!mat) {
          mat = source.clone();
          ownedMaterials.set(source, mat);
          for (const value of Object.values(mat)) if (value instanceof THREE.Texture) value.userData.shared = true;
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.roughness = 0.82;
            mat.metalness = 0.04;
            mat.envMapIntensity = 0.5;
            if (!tailored && (visualKey === 'player' || visualKey === 'enemy_rival')) {
              // Re-dye the atlas's ochre jacket; preserve skin, eyes and metal.
              mat.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
                  #include <map_fragment>
                  float jacket = step(0.15625, vMapUv.x) * step(vMapUv.x, 0.1875) * step(vMapUv.y, 0.04);
                  vec3 cloth = vec3(${visualKey === 'player' ? '0.13, 0.20, 0.23' : '0.23, 0.095, 0.065'});
                  diffuseColor.rgb = mix(diffuseColor.rgb, cloth * (0.7 + diffuseColor.r * 0.8), jacket);
                  float trousers = step(0.21875, vMapUv.x) * step(vMapUv.x, 0.25) * step(vMapUv.y, 0.04);
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.075, 0.085), trousers);
                `);
              };
              mat.customProgramCacheKey = () => `infinity-atlas-${visualKey}`;
            }
            if (visualKey === 'enemy_zombie' || visualKey === 'enemy_tyrant') {
              mat.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
                  #include <map_fragment>
                  float flesh = ${visualKey === 'enemy_tyrant' ? 'step(diffuseColor.r * 1.05, diffuseColor.b)' : 'step(diffuseColor.r * 0.9, diffuseColor.g)'};
                  float value = dot(diffuseColor.rgb, vec3(0.21, 0.72, 0.07));
                  diffuseColor.rgb = mix(vec3(0.019,0.034,0.037) * (0.75 + value), vec3(0.084, 0.15, 0.129) * (0.47 + value), flesh);
                `);
              };
              mat.customProgramCacheKey = () => `infinity-infected-${visualKey}`;
            }
            this.materials.push(mat);
          }
        }
        return mat;
      };
      obj.material = Array.isArray(obj.material) ? obj.material.map(material) : material(obj.material);
      if (['Axe','Guitar','Knife','Pistol','Rifle','Shotgun','SMG','Spear','WoodenBat_Barbed','WoodenBat_Saw'].includes(obj.name)) {
        this.weapons.push(obj);
        obj.visible = false;
        obj.scale.multiplyScalar(0.72);
      }
    });
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const clip of template.animations) this.actions.set(clip.name, this.mixer.clipAction(tailored ? travellerMotion(clip) : clip));
    this.play(this.actions.has('Idle_Gun') ? 'Idle_Gun' : 'Idle', 0);
    this.mixer.update(0);
    this.applyProportions();
    this.root.updateMatrixWorld(true);
    if (tailored) {
      const sole = this.model.getObjectByName('FootL')!.getWorldPosition(new THREE.Vector3());
      this.model.position.x -= sole.x;
      this.model.position.y += .043 - sole.y;
    } else {
      const posedBox = new THREE.Box3();
      this.model.traverse((obj) => {
        if (!(obj instanceof THREE.SkinnedMesh)) return;
        obj.computeBoundingBox();
        posedBox.union(new THREE.Box3().setFromObject(obj));
      });
      if (!posedBox.isEmpty()) this.model.position.y -= posedBox.min.y;
    }
    this.attachWeapons();
    if (tailored) {
      this.traveller = createTraveller(this.root, this.model, visualKey === 'enemy_rival');
      this.traveller.update(0, undefined, this.current);
    } else {
      addTailoredWear(this.root, this.model, visualKey);
      this.addIdentity();
    }
    if (visualKey === 'enemy_rival') addRivalEquipment(this.root, this.model);
    finishObject(this.root);
    this.setWeapon(this.weapon);
  }

  private applyProportions(): void {
    if (this.head) this.head.scale.copy(this.baseHeadScale).multiplyScalar(this.visualKey === 'enemy_zombie' ? 0.35 : 0.72);
  }

  private addIdentity(): void {
    if (this.visualKey === 'enemy_tyrant' || this.visualKey === 'enemy_zombie') {
      dressHiveActor(this.root, this.model, this.visualKey === 'enemy_tyrant');
      return;
    }
    if (this.visualKey !== 'player' && this.visualKey !== 'enemy_rival') return;
    const bone = this.model.getObjectByName('LowerArmR');
    if (!bone) return;
    // The wrist beacon travels with the skeleton, including crouch and death.
    const watch = new THREE.Mesh(bevelBox(0.065, 0.025, 0.06), new THREE.MeshStandardMaterial({
      color: 0x82c9d2, emissive: 0x47bccd, emissiveIntensity: 1.6, roughness: 0.3, metalness: 0.4,
    }));
    watch.name = 'main_god_watch';
    watch.position.set(0, 0.17, 0.055);
    bone.add(watch);
  }

  private attachWeapons(): void {
    const reference = this.weapons.find((object) => object.name === 'Pistol');
    if (!reference?.parent) return;
    const anchor = new THREE.Group();
    anchor.position.copy(reference.position);
    anchor.quaternion.copy(reference.quaternion);
    reference.parent.add(anchor);
    this.weaponMount = this.visualKey === 'enemy_rival' ? createRivalRailgun() : createWeaponMount();
    anchor.updateWorldMatrix(true, false);
    // Calibrate the grip in the authored aim pose: barrel +X, receiver +Y.
    // The fixed local correction then follows the hand in all animation clips.
    this.weaponMount.quaternion.copy(anchor.getWorldQuaternion(new THREE.Quaternion())).invert();
    const gripScale = anchor.getWorldScale(new THREE.Vector3());
    this.weaponMount.scale.set(1 / gripScale.x, 1 / gripScale.y, 1 / gripScale.z);
    anchor.add(this.weaponMount);
  }

  setWeapon(id: string): void {
    if (this.ink) { this.ink.gear.equip(id); return; }
    this.weapon = id;
    for (const weapon of this.weapons) weapon.visible = false;
    if (this.weaponMount) for (const child of this.weaponMount.children) {
      child.visible = child.name === `weapon_model_${this.visualKey === 'enemy_rival' ? 'railgun' : id}`;
    }
  }

  play(name: string, blend = 0.16, once = false, speed = 1): void {
    if (!this.actions.has(name)) name = this.actions.has('Idle') ? 'Idle' : this.actions.keys().next().value ?? '';
    const next = this.actions.get(name);
    if (!next) return;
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
    if (this.ink) {
      if (this.dead) this.updateDeath(dt);
      else this.ink.update(player, dt);
      return;
    }
    this.clearWeaponPose();
    if (this.weaponMount) this.weaponMount.visible = !!player;
    if (this.dead) { this.updateDeath(dt); return; }
    if (!player) {
      this.play('Idle', 0);
      this.mixer.update(dt);
      this.applyProportions();
      this.traveller?.update(this.mixer.time, null, this.current);
      return;
    }
    const moving = Math.hypot(player.vx, player.vz);
    const melee = getWeapon(this.weapon).slotType === 'melee';
    if (this.lastHp !== undefined && player.hp < this.lastHp) {
      this.reaction = 0.24; this.reactionClip = 'HitReact';
      this.actions.get('HitReact')?.reset();
    }
    if (melee && player.fireCooldown > this.lastFire + 0.02) {
      this.reaction = 0.45; this.reactionClip = 'Slash';
      this.actions.get('Slash')?.reset();
    }
    if (!melee && player.fireCooldown > this.lastFire + 0.02) this.recoil = 1;
    this.recoil = Math.max(0, this.recoil - dt * 9);
    this.lastHp = player.hp;
    this.lastFire = player.fireCooldown;
    if (player.hp <= 0) this.die();
    else if (this.reaction > 0) {
      this.play(this.reactionClip, 0.06, true);
    } else if (player.dashTimer > 0) this.play('Run', 0.08, false, 1.65);
    else if (player.reloadTimer > 0 || player.isBlocking) this.play(melee ? 'Idle' : 'Idle_Gun', 0.12);
    else if (moving > 0.1) this.play(player.isSneaking ? 'Walk_Gun' : melee ? 'Run' : 'Run_Gun', 0.18, false, Math.max(0.6, Math.min(1.6, moving / (player.isSneaking ? 1.6 : 4))));
    else this.play(melee ? 'Idle' : 'Idle_Gun');
    this.reaction = Math.max(0, this.reaction - dt);
    this.mixer.update(dt); this.applyProportions();
    this.applyWeaponPose(player, melee);
    this.traveller?.update(this.mixer.time, player, this.current);
  }

  private clearWeaponPose(): void {
    this.traveller?.restore();
    for (const [bone, rotation] of this.poseBase) bone.quaternion.copy(rotation);
    this.poseBase.clear();
  }

  private applyWeaponPose(player: PlayerState, melee: boolean): void {
    // Additive world-axis offsets preserve the authored gait and calibrated grip.
    const turn = (name: string, axis: THREE.Vector3, radians: number) => {
      const bone=this.model.getObjectByName(name);
      if(!bone?.parent || !radians) return;
      this.poseBase.set(bone,bone.quaternion.clone());
      bone.updateWorldMatrix(true,false);
      axis.applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()));
      const q=new THREE.Quaternion().setFromAxisAngle(axis,radians).multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
      bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
    };
    const z=()=>new THREE.Vector3(0,0,1);
    if (player.reloadTimer > 0 && !melee) {
      const progress=1-Math.min(1,player.reloadTimer/Math.max(.01,player.reloadDuration));
      const envelope=Math.sin(progress*Math.PI);
      turn('UpperArmL',z(),-.48*envelope);
      turn('UpperArmR',new THREE.Vector3(0,1,0),-.5*envelope);
      turn('LowerArmR',z(),(.5+Math.sin(progress*Math.PI*4)*.12)*envelope);
    } else if (player.isBlocking) {
      turn('UpperArmR',z(),.48);turn('UpperArmL',z(),.35);
    } else if (!melee && this.recoil>0) turn('UpperArmL',z(),this.recoil*.12);
  }

  updateEnemy(enemy: EnemyEntity, dt: number): void {
    if (this.dead) { this.updateDeath(dt); return; }
    if (this.cast) {
      if (enemy.hp <= 0) { this.die(); this.updateDeath(dt); }
      else this.cast.update(enemy, dt);
      return;
    }
    this.clearWeaponPose();
    if (this.lastHp !== undefined && enemy.hp < this.lastHp) this.reaction = 0.22;
    this.lastHp = enemy.hp;
    const speed = Math.hypot(enemy.vx, enemy.vz);
    if (enemy.hp <= 0) this.die();
    else if (enemy.state === 'windup') this.play(this.visualKey === 'enemy_rival' ? 'Idle_Gun' : 'Punch', 0.08, true);
    else if (enemy.stunTimer > 0 || this.reaction > 0) this.play('HitReact', 0.06, true);
    else if (speed > 0.1) this.play(this.visualKey === 'enemy_rival' ? 'Run_Gun' : speed > 2 ? 'Run_Arms' : 'Walk', 0.18, false, Math.max(0.55, Math.min(1.5, speed / 2)));
    else this.play(this.visualKey === 'enemy_rival' ? 'Idle_Gun' : 'Idle');
    this.reaction = Math.max(0, this.reaction - dt);
    this.mixer.update(dt); this.applyProportions();
    this.traveller?.update(this.mixer.time, undefined, this.current, speed);
  }

  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.play('Death', 0.1, true);
  }

  updateDeath(dt: number): void {
    if (this.cast) { this.cast.preview(dt, this.current); return; }
    if (this.ink) { this.ink.preview(dt, this.current); return; }
    this.clearWeaponPose();
    this.mixer.update(dt);
    this.applyProportions();
    this.traveller?.update(this.mixer.time, undefined, this.current);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    const skeletons = new Set<THREE.Skeleton>();
    this.model.traverse((obj) => { if (obj instanceof THREE.SkinnedMesh) skeletons.add(obj.skeleton); });
    skeletons.forEach((skeleton) => skeleton.dispose());
  }
}
