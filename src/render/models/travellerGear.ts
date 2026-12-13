import * as THREE from 'three';
import { getWeapon } from '@/data';
import type { TravellerMotion } from './TravellerShowcase';
import { createWeaponMount, setActiveWeaponModel, type KnownWeaponId } from './weapons';
import { finishObject } from './surfaceFinish';
import { TravellerArm } from './travellerPose';
import { SilkPendant } from './SilkPendant';

const { damp, DEG2RAD, smoothstep, clamp } = THREE.MathUtils;
// Pivot of each existing prop in its authored mesh space, plus wardrobe scale.
const fittings: Record<KnownWeaponId, [number, number, number, number]> = {
  pan: [0, 0, 0, .92], fan: [0, 0, 0, .85], lantern: [0, 0, 0, .86],
  brush: [0, 0, 0, .78], disco: [0, 0, 0, .83], sunwheel: [0, 0, 0, .77],
  pistol_9mm: [.012, -.077, 0, .69],
  shotgun_pump: [.012, -.026, 0, .83],
  cinnabar_revolver: [-.018, -.072, 0, .67],
  fire_axe: [-.014, .02, 0, .89],
  vibro_blade: [-.042, .02, 0, .83],
  peachwood_sword: [-.054, .02, 0, .84],
};
const inlays: Record<string, number> = {
  occult_enchant_module: 0xff9047, blood_capacitor: 0xf23933,
  acoustic_suppressor: 0x60cabb, adrenaline_overclock: 0xffc95b,
  spirit_conduit: 0x78edac, armor_pierce_core: 0x96c5fb,
};

export type Gesture = 'cast' | 'reach' | 'watch' | 'parry';

/** The sculpt's gloved palms are asymmetric. Equipment is rigidly parented
 * to the right palm. Only the supporting hand changes jobs during interactions. */
export class TravellerGear {
  readonly mount = createWeaponMount();
  private readonly pendant = new SilkPendant();
  private readonly right: TravellerArm;
  private readonly left: TravellerArm;
  private readonly torso: THREE.Object3D;
  private readonly chestInverse = new THREE.Quaternion();
  private readonly gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(.011), new THREE.MeshBasicMaterial({ color: 0xffb346, toneMapped: false })
  );
  private readonly badges = [0, 1].map(() => new THREE.Mesh(
    new THREE.OctahedronGeometry(.015), new THREE.MeshBasicMaterial({ toneMapped: false })
  ));
  private readonly secondaryTarget = new THREE.Vector3();
  private readonly rightRotation = new THREE.Quaternion();
  private readonly mountRest = new THREE.Quaternion();
  private readonly neutral = new THREE.Quaternion();
  private readonly leftOffset = new THREE.Vector3();
  private readonly service = new THREE.Vector3();
  private readonly palmCorrection = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -14.6 * DEG2RAD);
  private gesture: Gesture = 'reach';
  private gestureTime = 0;
  private aim = 0;
  private guard = 0;
  private recoil = 0;
  private swap = 0;
  private use = 0;
  private reload = 0;
  private weapon = getWeapon('pistol_9mm');

  constructor(model: THREE.Object3D) {
    this.right = new TravellerArm(model, 'R');
    this.left = new TravellerArm(model, 'L');
    this.torso = model.getObjectByName('Torso')!;
    this.right.tip.add(this.mount);
    this.mount.position.set(.012, -.061, .003);
    for (const prop of this.mount.children) {
      const id = prop.name.slice('weapon_model_'.length) as KnownWeaponId;
      const [x, y, z, scale] = fittings[id];
      prop.position.set(-x * scale, -y * scale, -z * scale);
      prop.scale.setScalar(scale);
    }
    finishObject(this.mount);
    this.equip(this.weapon.id);
    this.gem.name = 'watch_core';
    this.gem.position.set(.012, .012, .025);
    model.getObjectByName('main_god_watch')!.add(this.gem);
    const pack = model.getObjectByName('pack_anchor')!;
    this.badges.forEach((badge, index) => {
      badge.position.set(index ? -.084 : .084, -.007, -.239);
      badge.visible = false;
      pack.add(badge);
    });
  }

  get id() { return this.weapon.id; }
  get melee() { return this.weapon.slotType === 'melee'; }

  equip(id: string): void {
    const next = getWeapon(id);
    if (next !== this.weapon) {
      this.swap = 1;
      this.recoil = this.reload = this.aim = this.guard = 0;
    }
    this.weapon = next;
    setActiveWeaponModel(this.mount, next.id);
    this.mount.quaternion.setFromEuler(new THREE.Euler(this.melee ? 0 : Math.PI / 2, -Math.PI / 2, 0))
      .premultiply(this.palmCorrection);
    if (id === 'fan') this.mount.rotateX(.78);
    this.mountRest.copy(this.mount.quaternion);
    this.pendant.attach(this.mount.getObjectByName('weapon_model_' + id));
  }

  passives(ids: readonly (string | null)[]): void {
    for (let i = 0; i < this.badges.length; i++) {
      const badge = this.badges[i]!, id = ids[i] ?? '';
      if (badge.userData.item === id) continue;
      badge.userData.item = id;
      badge.name = id ? 'pack_seal_' + id : '';
      badge.visible = !!id;
      if (id) badge.material.color.setHex(inlays[id] ?? 0xffce80);
    }
  }

  cue(kind: Gesture): void {
    this.gesture = kind;
    this.gestureTime = .4;
  }

  kick(): void { this.recoil = 1; }

  relax(): void {
    this.recoil = this.aim = this.guard = this.swap = this.gestureTime = 0;
    this.gem.material.color.setHex(0xffb346);
  }

  settlePendant(): void {
    this.pendant.settle();
  }

  rest(time: number, dt: number): void {
    this.mount.quaternion.copy(this.mountRest);
    this.mount.visible = true;
    const breathe = Math.sin(time * 1.75);
    this.right.pose(-.293, -.414 + .007 * breathe, .088,
      (this.melee ? -53 : 36) + 1.5 * breathe, -8, this.melee ? 32 : -5, 1, 1, .25);
    this.gem.scale.setScalar(.9 + .18 * Math.sin(time * 2.1));
    this.swap = 0;
    this.pendant.update(dt);
  }

  update(p: TravellerMotion, dt: number, dodge: number, reaction: number, hurt: boolean, progress: number): void {
    this.mount.quaternion.copy(this.mountRest);
    this.mount.visible = p.hp > 0;
    this.passives(p.passiveItemIds);
    this.aim = damp(this.aim, p.isAiming ? 1 : 0, 22, dt);
    this.guard = damp(this.guard, p.isBlocking ? 1 : 0, 24, dt);
    this.use = damp(this.use, p.useItemTimer > 0 ? 1 : 0, 20, dt);
    this.swap = Math.max(0, this.swap - dt * 6.8);
    this.recoil = Math.max(0, this.recoil - dt * (this.weapon.slotType === 'talisman' ? 3.15 : 5.6));
    this.gestureTime = Math.max(0, this.gestureTime - dt);
    this.gem.material.color.setHex(p.geneActiveTimer > 0 ? 0xffec80 :
      p.shield > 0 || p.isBlocking ? 0x6affff : p.eyeOfHeavenTimer > 0 ? 0xb7ff8c : 0xffb346);
    this.gem.scale.setScalar(p.sonarActiveTimer > 0 || p.geneActiveTimer > 0 ? 1.4 : 1);

    // Express the aiming pose in actor space, removing yaw and bob of the
    // spine without forcing an extra update of the entire scene graph.
    const abdomen = this.torso.parent!;
    const parry = this.gesture === 'parry' ? Math.sin(Math.PI * (this.gestureTime / .4) ** 2) : 0;
    const charge = this.recoil * this.recoil;
    const cast = this.weapon.slotType === 'talisman';
    this.torso.rotateX(-.085 * this.guard + (cast ? .11 : -.086) * charge - .115 * parry);
    this.torso.rotateY(-.13 * this.guard + .18 * parry + .12 * this.swap);
    const inv = this.chestInverse.copy(abdomen.parent!.quaternion)
      .multiply(abdomen.quaternion).multiply(this.torso.quaternion).invert();
    const gesture = Math.sin(Math.PI * this.gestureTime / .4);
    const lower = Math.max(this.swap, dodge, this.use * .9);
    // Blend into the authored swing. A flinch keeps the prop in both hands.
    if (hurt && reaction) inv.slerp(this.neutral, reaction * .8);
    const grip = hurt ? 1 : 1 - reaction;
    if (this.melee) {
      const heavy = this.weapon.id === 'fire_axe';
      const guard = this.guard;
      if (this.id === 'fan') this.mount.rotateX(-.82 * guard * grip);
      this.right.pose(-.24 + .11 * guard, -.26 + .15 * guard - .102 * lower,
        .30 + .09 * parry - .13 * lower, (heavy ? 35 : 24) + 23 * guard - 41 * lower,
        (heavy ? -16 : 9) * (1 - guard) + 71 * guard, -8 + 14 * guard, 1, grip, .7, inv);
      this.right.curl(1);
      this.left.pose(.18, -.12, .214, 114, -23, 6, .82, guard * grip, .65, inv);
      if (!hurt && reaction > 0) {
        // The fan rolls open across the palm. Hold the lantern up in
        // a broad circular flourish rather than alternating into a stab.
        if (this.id === 'fan') this.mount.rotateX((.88 - progress * 2.3) * reaction);
        if (this.id === 'lantern') {
          const phase = progress * Math.PI * 2;
          this.right.pose(-.22 * Math.cos(phase), -.1 + .16 * Math.sin(phase),
            .34, 46, 65 * Math.sin(phase), -21, .94, reaction, .76);
        }
      }
    } else {
      this.ranged(p, dt, lower, inv);
    }
    if (this.use > .001) {
      this.left.pose(.061, -.186, .191, 111, -58, -8, .84, this.use, 1);
    } else if (this.gestureTime > 0) {
      if (this.gesture === 'cast') this.left.pose(.159, .047, .47, 82, 2, -10, .08, gesture);
      if (this.gesture === 'reach') this.left.pose(.109, -.262, .375, 63, -14, 5, .26, gesture);
      if (this.gesture === 'watch') this.left.pose(.07, -.09, .218, 118, -51, 27, .49, gesture);
    }
    this.pendant.update(dt);
  }

  private ranged(p: TravellerMotion, dt: number, lower: number, inv: THREE.Quaternion): void {
    const long = this.weapon.id === 'shotgun_pump';
    const progress = 1 - clamp(p.reloadTimer / Math.max(.01, p.reloadDuration), 0, 1);
    const loading = Math.sin(progress * Math.PI);
    this.reload = p.reloadTimer > 0 ? loading : damp(this.reload, 0, 27, dt);
    const kick = this.recoil ** 2 * (long ? 1.18 : 1);
    const cast = this.weapon.slotType === 'talisman';
    const aim = this.aim;
    const pitch = 90 + (cast ? -10 : 12) * kick + 18 * this.reload - 39 * lower;
    const yaw = -19 * this.reload - 15 * lower;
    this.right.pose(
      (long ? -.128 : -.071) - .083 * lower,
      -.124 + .124 * aim + .029 * kick - .166 * lower - .066 * this.reload,
      (long ? .205 : .381) + .045 * aim + (cast ? .087 : -.047) * kick - .114 * this.reload - .052 * lower,
      pitch, yaw, -24 * this.reload, 1, 1, .56, inv
    );
    if (cast && !p.reloadTimer) {
      const send = Math.sin(this.recoil * Math.PI);
      this.left.pose(.21 + .12 * send, -.23 + .16 * aim + .12 * send,
        .26 + .105 * send, 73, -33, 18 + 28 * send, .38 - .32 * send, 1, .61, inv);
      return;
    }

    // Follow the actual animated right wrist, even when it reaches its joint
    // limit. The left hand should neither float nor drift with the torso.
    const right = this.right;
    const wrist = right.offset(this.secondaryTarget);
    wrist.x += right.upper.position.x;
    this.rightRotation.copy(right.upper.quaternion).multiply(right.lower.quaternion).multiply(right.tip.quaternion);
    const gap = this.leftOffset.set(long ? .058 : .079, long ? -.192 : -.003, long ? -.024 : -.038);
    wrist.add(gap.applyQuaternion(this.palmCorrection).applyQuaternion(this.rightRotation));
    const release = smoothstep(progress, .02, .28) * (1 - smoothstep(progress, .65, .96));
    wrist.lerp(this.service.set(.19 - .21 * progress, -.356 + .26 * smoothstep(progress, .27, .62), .206), release);
    this.left.pose(wrist.x, wrist.y, wrist.z, pitch + 9 * release,
      (long ? -18 : -12) + yaw, long ? -48 : -16, .89 - .4 * release, 1, .46);
  }
}
