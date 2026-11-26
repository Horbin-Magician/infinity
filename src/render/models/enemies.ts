import * as THREE from 'three';
import { bevelBox, cloth, skirt, contourHull, tube } from './craft';
import { finishObject } from './surfaceFinish';
import { enrichEnemy } from './enemyDetails';
import type { EnemyEntity } from '@/core/types';
import { enableShadows } from './materials';

interface EnemyAnimRefs {
  kind: string;
  bodyRoot: THREE.Group;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  head?: THREE.Object3D;
  spinners?: THREE.Object3D[];
  orbiters?: THREE.Object3D;
  weakspot?: THREE.Mesh;
  extraLimbs?: THREE.Object3D[];
}

function buildZombieResearcher(group: THREE.Group): void {
  const root = new THREE.Group();
  group.add(root);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0x6b7f62, roughness: 0.85, metalness: 0.05 });
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x9caea2, roughness: 0.88, metalness: 0.05 });
  const stainMat = new THREE.MeshStandardMaterial({ color: 0x5c1a1b, roughness: 0.75, metalness: 0.1 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2a3330, roughness: 0.85 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 3.0,
  });
  const bioMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x16a34a,
    emissiveIntensity: 1.6,
    roughness: 0.4,
  });

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(0, 0.56, side * 0.13);
    const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.48, 8), pantsMat);
    pant.position.y = -0.24;
    leg.add(pant);
    const shoe = new THREE.Mesh(bevelBox(0.2, 0.09, 0.11), pantsMat);
    shoe.position.set(0.04, -0.51, 0);
    leg.add(shoe);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg, rightLeg);

  // Hunched lab-coat torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.27, 0.62, 10), coatMat);
  torso.position.set(0.04, 0.86, 0);
  torso.rotation.z = -0.18;
  root.add(torso);

  // Tattered open coat lapels & bloodied chest wound
  const chestStain = new THREE.Mesh(bevelBox(0.14, 0.34, 0.24), stainMat);
  chestStain.position.set(0.19, 0.88, 0.02);
  chestStain.rotation.z = -0.18;
  root.add(chestStain);

  // Mutated glowing bio-cysts on shoulder/back
  const cyst1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bioMat);
  cyst1.position.set(-0.08, 1.1, 0.16);
  const cyst2 = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), bioMat);
  cyst2.position.set(-0.15, 0.96, 0.06);
  root.add(cyst1, cyst2);

  // ID badge lanyard on chest
  const badge = new THREE.Mesh(
    bevelBox(0.02, 0.1, 0.07),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
  );
  badge.position.set(0.26, 0.96, -0.1);
  root.add(badge);

  // Outstretched grasping zombie arms
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(0.08, 1.08, side * 0.26);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.34, 8), coatMat);
    sleeve.rotation.z = Math.PI / 2 - 0.15;
    sleeve.position.set(0.16, -0.02, 0);
    arm.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.26, 8), skinMat);
    forearm.rotation.z = Math.PI / 2;
    forearm.position.set(0.4, -0.05, 0);
    arm.add(forearm);

    const hand = new THREE.Mesh(bevelBox(0.1, 0.06, 0.09), stainMat);
    hand.position.set(0.54, -0.06, 0);
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  leftArm.rotation.z = 0.08;
  rightArm.rotation.z = -0.1;
  root.add(leftArm, rightArm);

  // Tilted hunched head with cracked goggles & glowing infected eyes
  const head = new THREE.Group();
  head.position.set(0.15, 1.28, 0);
  head.rotation.x = 0.18;
  root.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), skinMat);
  skull.scale.set(1.05, 1.1, 0.92);
  head.add(skull);

  const jaw = new THREE.Mesh(bevelBox(0.14, 0.09, 0.15), stainMat);
  jaw.position.set(0.09, -0.12, 0);
  head.add(jaw);

  // Glowing yellow infected eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
    eye.position.set(0.165, 0.02, side * 0.068);
    head.add(eye);
  }

  enableShadows(root);
  group.userData.enemyAnim = {
    kind: 'enemy_zombie',
    bodyRoot: root,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
  } satisfies EnemyAnimRefs;
}

function buildShadowStalker(group: THREE.Group): void {
  const root = new THREE.Group();
  group.add(root);

  const fleshMat = new THREE.MeshStandardMaterial({ color: 0x5c1824, roughness: 0.55, metalness: 0.15 });
  const chitinMat = new THREE.MeshStandardMaterial({ color: 0x1e1418, roughness: 0.35, metalness: 0.45 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.65 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 3.6,
  });

  // Low predatory sinuous body
  const thorax = new THREE.Mesh(contourHull([[-.42,0,0,0],[-.3,.12,.13,-.015],[-.12,.2,.2,0],[.12,.18,.16,.03],[.3,.1,.1,.015],[.36,0,0,0]]), fleshMat);
  thorax.rotation.z = Math.PI / 2;
  thorax.position.set(0.05, 0.38, 0);
  root.add(thorax);

  const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), chitinMat);
  abdomen.scale.set(1.25, 0.82, 0.9);
  abdomen.position.set(-0.26, 0.36, 0);
  root.add(abdomen);

  // Dorsal bone ridge spikes along spine
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 5), boneMat);
    spike.position.set(0.2 - i * 0.17, 0.57 - i * 0.02, 0);
    spike.rotation.z = 0.42;
    root.add(spike);
  }

  // Whip-like spiked tail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.52, 6), chitinMat);
  tail.rotation.z = Math.PI / 2 + 0.35;
  tail.position.set(-0.62, 0.42, 0);
  root.add(tail);

  // Elongated skull head with 4 predator eyes and mandibles
  const head = new THREE.Group();
  head.position.set(0.4, 0.42, 0);
  root.add(head);

  const cranium = new THREE.Mesh(contourHull([[-.18,0,0,0],[-.12,.14,.16,0],[.04,.12,.13,0],[.18,.045,.07,-.025],[.2,0,0,-.025]],12), chitinMat);
  cranium.rotation.z = -Math.PI / 2;
  cranium.scale.set(0.75, 1, 1.05);
  head.add(cranium);

  for (const [ex, ey, ez] of [
    [0.08, 0.05, 0.08],
    [0.08, 0.05, -0.08],
    [0.14, 0.02, 0.045],
    [0.14, 0.02, -0.045],
  ]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), eyeMat);
    eye.position.set(ex!, ey!, ez!);
    head.add(eye);
  }

  // 4 multi-jointed arachnid/predator legs with scythe claws
  const extraLimbs: THREE.Object3D[] = [];
  const legAnchors: Array<[number, number, number]> = [
    [0.24, 0.36, -0.2],
    [0.24, 0.36, 0.2],
    [-0.18, 0.34, -0.2],
    [-0.18, 0.34, 0.2],
  ];
  for (const [lx, ly, lz] of legAnchors) {
    const side = Math.sign(lz);
    const limb = new THREE.Group();
    limb.position.set(lx, ly, lz);

    tube(limb, [[0,0,0],[.025,.10,side*.14],[.055,.08,side*.25]], .041, fleshMat);
    tube(limb, [[.055,.08,side*.25],[.09,-.10,side*.32],[.17,-.34,side*.34]], .025, chitinMat);
    const joint = new THREE.Mesh(new THREE.IcosahedronGeometry(.065,1), chitinMat);
    joint.position.set(.055,.08,side*.25); limb.add(joint);

    root.add(limb);
    extraLimbs.push(limb);
  }

  enableShadows(root);
  group.userData.enemyAnim = {
    kind: 'enemy_stalker',
    bodyRoot: root,
    head,
    extraLimbs,
  } satisfies EnemyAnimRefs;
}

function buildTyrantBoss(group: THREE.Group): void {
  const root = new THREE.Group();
  group.add(root);

  const armorMat = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.45, metalness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x626b73, roughness: 0.65, metalness: 0.15 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.88 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.32, metalness: 0.35 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.42, metalness: 0.2 });
  const heartMat = new THREE.MeshStandardMaterial({
    color: 0xff5500,
    emissive: 0xff2a00,
    emissiveIntensity: 3.6,
    roughness: 0.2,
  });

  // Heavy hydraulic armored legs
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(0, 0.86, side * 0.28);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.44, 10), armorMat);
    thigh.position.y = -0.22;
    leg.add(thigh);
    const knee = new THREE.Mesh(bevelBox(0.26, 0.18, 0.24), steelMat);
    knee.position.set(0.06, -0.44, 0);
    leg.add(knee);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.42, 10), armorMat);
    shin.position.y = -0.64;
    leg.add(shin);
    const boot = new THREE.Mesh(bevelBox(0.42, 0.16, 0.28), steelMat);
    boot.position.set(0.08, -0.8, 0);
    leg.add(boot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg, rightLeg);

  // Armored trench skirt & pelvis
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.36, 10), armorMat);
  pelvis.position.y = 0.94;
  root.add(pelvis);

  // Massive V-tapered bio-armored torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.4, 0.9, 12), armorMat);
  torso.position.y = 1.5;
  root.add(torso);

  // Heavy restraint harness & dorsal mutagen tubes
  const harness = new THREE.Mesh(bevelBox(0.68, 0.2, 0.96), steelMat);
  harness.position.set(0, 1.82, 0);
  root.add(harness);

  for (const side of [-1, 1]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.68, 10), heartMat);
    tube.position.set(-0.46, 1.58, side * 0.2);
    root.add(tube);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.1, 10), steelMat);
    cap.position.set(-0.46, 1.94, side * 0.2);
    root.add(cap);
  }

  // Exposed pulsing molten bio-heart weakspot (keeps exact name 'weakspot')
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), heartMat);
  core.position.set(0.48, 1.48, 0.06);
  core.name = 'weakspot';
  root.add(core);

  // Ribcage bars framing the heart
  for (let i = -1; i <= 1; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 6, 12, Math.PI * 0.75), steelMat);
    rib.position.set(0.44, 1.48 + i * 0.13, 0.06);
    rib.rotation.y = Math.PI / 2;
    root.add(rib);
  }

  // Monstrous scarred head with cracked containment visor
  const head = new THREE.Group();
  head.position.set(0.14, 2.08, 0);
  root.add(head);

  const cranium = new THREE.Mesh(bevelBox(0.36, 0.38, 0.34), skinMat);
  head.add(cranium);

  const helmetPlate = new THREE.Mesh(bevelBox(0.38, 0.16, 0.36), armorMat);
  helmetPlate.position.y = 0.13;
  head.add(helmetPlate);

  const eyes = new THREE.Mesh(bevelBox(0.08, 0.065, 0.26), heartMat);
  eyes.position.set(0.17, 0.02, 0);
  head.add(eyes);

  // Left heavy armored gauntlet arm
  const leftArm = new THREE.Group();
  leftArm.position.set(0.06, 1.78, -0.62);
  const lPauldron = new THREE.Mesh(bevelBox(0.42, 0.32, 0.34), armorMat);
  leftArm.add(lPauldron);
  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.5, 10), skinMat);
  lUpper.position.set(0.12, -0.32, 0);
  lUpper.rotation.z = 0.35;
  leftArm.add(lUpper);
  const lGauntlet = new THREE.Mesh(bevelBox(0.44, 0.24, 0.26), steelMat);
  lGauntlet.position.set(0.38, -0.46, 0);
  leftArm.add(lGauntlet);
  root.add(leftArm);

  // Right MASSIVE mutated three-taloned bone-blade claw!
  const rightArm = new THREE.Group();
  rightArm.position.set(0.08, 1.78, 0.64);
  const rPauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), boneMat);
  rightArm.add(rPauldron);
  const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.64, 10), clawMat);
  rForearm.rotation.z = Math.PI / 2 - 0.25;
  rForearm.position.set(0.34, -0.24, 0.04);
  rightArm.add(rForearm);

  for (const offsetZ of [-0.14, 0, 0.14]) {
    const talon = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.72, 6), clawMat);
    talon.rotation.z = -Math.PI / 2 - 0.15;
    talon.position.set(0.88, -0.34, 0.04 + offsetZ);
    rightArm.add(talon);
  }
  root.add(rightArm);

  enableShadows(root);
  group.userData.enemyAnim = {
    kind: 'enemy_tyrant',
    bodyRoot: root,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    weakspot: core,
  } satisfies EnemyAnimRefs;
}

function buildPaperWraith(group: THREE.Group): void {
  const root = new THREE.Group();
  group.add(root);

  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xcac3a8,
    roughness: 0.85,
    emissive: 0x0f766e,
    emissiveIntensity: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.45,
    roughness: 0.7,
  });
  const talismanMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    side: THREE.DoubleSide,
  });
  const darkInkMat = new THREE.MeshBasicMaterial({ color: 0x090d14 });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

  // Multi-tiered pleated paper burial gown floating slightly off ground
  const lowerSkirt = new THREE.Mesh(skirt(0.18,0.42,0.92,8), paperMat);
  lowerSkirt.position.y = 1.12;
  root.add(lowerSkirt);

  const upperTunic = new THREE.Mesh(skirt(0.16,0.28,0.56,8), paperMat);
  upperTunic.position.y = 1.4;
  root.add(upperTunic);

  // Crimson funerary waist sash & collar trim
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 12), trimMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 0.94;
  root.add(sash);

  const sashTail = new THREE.Mesh(cloth(0.14, 0.55, 2, 0.04), trimMat);
  sashTail.rotation.y = Math.PI / 2;
  sashTail.position.set(0.24, 0.68, 0);
  sashTail.rotation.z = -0.15;
  root.add(sashTail);

  // Wide stiff paper sleeves raised forward
  const makeSleeve = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(0.06, 1.2, side * 0.24);
    const sleeve = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 5), paperMat);
    sleeve.rotation.z = -Math.PI / 2 + 0.2;
    sleeve.position.set(0.2, -0.06, 0);
    arm.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 8), trimMat);
    cuff.rotation.y = Math.PI / 2;
    cuff.position.set(0.4, -0.11, 0);
    arm.add(cuff);
    return arm;
  };
  const leftArm = makeSleeve(-1);
  const rightArm = makeSleeve(1);
  root.add(leftArm, rightArm);

  // Pale paper-mâché oval head with painted features & mourning hat
  const head = new THREE.Group();
  head.position.y = 1.56;
  root.add(head);

  const face = new THREE.Mesh(
    contourHull([[-.23,0,0,0],[-.17,.105,.09,.035],[-.06,.17,.15,.01],[.1,.17,.16,0],[.2,.12,.11,-.015],[.23,0,0,0]],12),
    new THREE.MeshStandardMaterial({ color: 0xded5bb, roughness: 0.9 })
  );
  face.scale.set(0.95, 1.18, 0.92);
  head.add(face);

  // Traditional paper servant cap
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.16, 8), darkInkMat);
  cap.position.y = 0.18;
  head.add(cap);

  // Painted black slit eyes & eerie crimson cheeks
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(bevelBox(0.03, 0.025, 0.065), darkInkMat);
    eye.position.set(0.165, 0.04, side * 0.068);
    head.add(eye);

    const cheek = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10), blushMat);
    cheek.rotation.z = Math.PI / 2;
    cheek.position.set(0.165, -0.03, side * 0.095);
    head.add(cheek);
  }

  // Forehead Daoist yellow talisman strip
  const talisman = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.28), talismanMat);
  talisman.rotation.y = Math.PI / 2;
  talisman.position.set(0.21, 0.02, 0);
  head.add(talisman);

  // Ghostly orbiting jade wisps
  const orbiters = new THREE.Group();
  orbiters.position.y = 0.55;
  const wispMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.85,
  });
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const wisp = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), wispMat);
    wisp.position.set(Math.cos(ang) * 0.55, (i % 2) * 0.18, Math.sin(ang) * 0.55);
    orbiters.add(wisp);
  }
  root.add(orbiters);

  enableShadows(root);
  group.userData.enemyAnim = {
    kind: 'enemy_wraith',
    bodyRoot: root,
    leftArm,
    rightArm,
    head,
    orbiters,
  } satisfies EnemyAnimRefs;
}

function buildGhostBrideBoss(group: THREE.Group): void {
  const root = new THREE.Group();
  group.add(root);

  const silkCrimson = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0x6b1111,
    emissiveIntensity: 0.12,
    roughness: 0.42,
    metalness: 0.18,
  });
  const outerVeilMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.12,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xc3a467,
    emissive: 0xd97706,
    emissiveIntensity: 0.08,
    roughness: 0.22,
    metalness: 0.92,
  });
  const jadeSpiritMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.9,
  });

  // Layered imperial crimson wedding gown (凤冠霞帔)
  const lowerGown = new THREE.Mesh(skirt(0.22,0.62,1.35,12), silkCrimson);
  lowerGown.position.y = 1.555;
  root.add(lowerGown);

  // Translucent spectral outer train
  const outerTrain = new THREE.Mesh(skirt(0.25,0.76,1.15,12), outerVeilMat);
  outerTrain.position.y = 1.295;
  root.add(outerTrain);

  // Gold-embroidered cloud-shoulder capelet (云肩)
  const cloudShoulder = new THREE.Mesh(skirt(0.13, 0.46, 0.26, 6), silkCrimson);
  cloudShoulder.position.y = 1.73;
  root.add(cloudShoulder);

  // Crimson embroidered front stole (霞帔)
  const stole = new THREE.Mesh(cloth(0.24, 1.05, 3, 0.035), silkCrimson);
  stole.rotation.y = Math.PI / 2;
  stole.position.set(0.34, 1.02, 0);
  stole.rotation.z = -0.24;
  root.add(stole);

  // Billowing long red silk water-sleeves (水袖)
  const makeWaterSleeve = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(0.08, 1.54, side * 0.34);
    const upperSleeve = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 8), silkCrimson);
    upperSleeve.rotation.z = -Math.PI / 2 + 0.32;
    upperSleeve.position.set(0.22, -0.08, side * 0.08);
    arm.add(upperSleeve);

    const silkRibbon = new THREE.Mesh(cloth(0.24,0.58,3,0.18), silkCrimson);
    silkRibbon.position.set(0.5, -0.47, side * 0.16);
    silkRibbon.rotation.y = Math.PI / 2;
    silkRibbon.rotation.z = -0.35;
    arm.add(silkRibbon);
    return arm;
  };
  const leftArm = makeWaterSleeve(-1);
  const rightArm = makeWaterSleeve(1);
  root.add(leftArm, rightArm);

  // Head + Crimson Bridal Veil (红盖头) + Elaborate Golden Phoenix Crown (凤冠)
  const head = new THREE.Group();
  head.position.y = 1.94;
  root.add(head);

  const skull = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 })
  );
  head.add(skull);

  // Eerie glowing ghostly eyes peeking beneath the veil
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), jadeSpiritMat);
    eye.position.set(0.17, 0.02, side * 0.065);
    head.add(eye);
  }

  // Draped crimson wedding veil
  const veil = new THREE.Mesh(skirt(0.24,0.31,0.46,8), outerVeilMat);
  veil.position.y = 0.21;
  head.add(veil);

  // Golden Phoenix Crown tiers & filigree arcs
  const crownBase = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.042, 8, 20), goldMat);
  crownBase.rotation.x = Math.PI / 2;
  crownBase.position.y = 0.2;
  head.add(crownBase);

  const crownUpper = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 16), goldMat);
  crownUpper.rotation.x = Math.PI / 2;
  crownUpper.position.y = 0.34;
  head.add(crownUpper);

  // Phoenix crest wings & hanging tassel beads
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(bevelBox(0.05, 0.24, 0.18), goldMat);
    wing.position.set(0.04, 0.32, side * 0.24);
    wing.rotation.x = side * 0.45;
    head.add(wing);

    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.34, 6), goldMat);
    tassel.position.set(0.06, 0.02, side * 0.26);
    head.add(tassel);
  }
  const topRuby = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.075, 0),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 3.2 })
  );
  topRuby.position.set(0.12, 0.42, 0);
  head.add(topRuby);

  // Orbiting ghostly bridal lanterns / spirit orbs
  const orbiters = new THREE.Group();
  orbiters.position.y = 1.25;
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.09, 0),
      i % 2 === 0
        ? jadeSpiritMat
        : new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.9 })
    );
    orb.position.set(Math.cos(ang) * 0.92, Math.sin(i * 1.5) * 0.22, Math.sin(ang) * 0.92);
    orbiters.add(orb);
  }
  root.add(orbiters);

  enableShadows(root);
  group.userData.enemyAnim = {
    kind: 'enemy_bride',
    bodyRoot: root,
    leftArm,
    rightArm,
    head,
    orbiters,
  } satisfies EnemyAnimRefs;
}

function buildSteamAutomaton(group: THREE.Group): void {
  const root = new THREE.Group();
  group.add(root);

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb99a62, roughness: 0.45, metalness: 0.65 });
  const darkBronzeMat = new THREE.MeshStandardMaterial({ color: 0x436665, roughness: 0.58, metalness: 0.5 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.5, metalness: 0.78 });
  const furnaceMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf97316,
    emissiveIntensity: 3.2,
  });

  // Piston legs
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(0, 0.58, side * 0.2);
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.42, 10), ironMat);
    piston.position.y = -0.22;
    leg.add(piston);
    const kneeGear = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 12), brassMat);
    kneeGear.rotation.x = Math.PI / 2;
    kneeGear.position.set(0, -0.28, side * 0.08);
    leg.add(kneeGear);
    const boot = new THREE.Mesh(bevelBox(0.32, 0.14, 0.2), darkBronzeMat);
    boot.position.set(0.06, -0.51, 0);
    leg.add(boot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg, rightLeg);

  // Heavy riveted boiler-barrel torso
  const boiler = new THREE.Mesh(contourHull([[-.41,0,0,0],[-.4,.27,.29,0],[-.32,.37,.38,0],[.18,.36,.38,0],[.32,.29,.33,-.02],[.41,.19,.23,-.04],[.42,0,0,-.04]],20), darkBronzeMat);
  boiler.position.y = 0.96;
  root.add(boiler);

  // Brass pressure bands around boiler
  for (const bandY of [0.68, 0.96, 1.24]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.03, 6, 18), brassMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = bandY;
    root.add(band);
  }

  // Glowing furnace grate core on chest
  const furnace = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12), furnaceMat);
  furnace.rotation.z = Math.PI / 2;
  furnace.position.set(0.34, 0.96, 0);
  root.add(furnace);

  const grateRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 6, 14), ironMat);
  grateRing.rotation.y = Math.PI / 2;
  grateRing.position.set(0.38, 0.96, 0);
  root.add(grateRing);

  // Twin vertical copper smokestacks on back
  for (const side of [-1, 1]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.62, 10), brassMat);
    stack.position.set(-0.34, 1.38, side * 0.16);
    root.add(stack);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.06, 0.08, 10), ironMat);
    rim.position.set(-0.34, 1.7, side * 0.16);
    root.add(rim);
  }

  // Spinning visible clockwork gear on back!
  const gearGroup = new THREE.Group();
  gearGroup.position.set(-0.42, 0.98, 0);
  const gearDisc = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 12), brassMat);
  gearDisc.rotation.y = Math.PI / 2;
  gearGroup.add(gearDisc);
  for (let i = 0; i < 6; i++) {
    const tooth = new THREE.Mesh(bevelBox(0.05, 0.08, 0.06), brassMat);
    const a = (i / 6) * Math.PI * 2;
    tooth.position.set(0, Math.cos(a) * 0.24, Math.sin(a) * 0.24);
    tooth.rotation.x = -a;
    gearGroup.add(tooth);
  }
  root.add(gearGroup);

  // Heavy articulated arms (left brass clamp, right steam-hammer gauntlet)
  const leftArm = new THREE.Group();
  leftArm.position.set(0.04, 1.2, -0.46);
  const lShoulder = new THREE.Mesh(contourHull([[-.13,0,0,0],[-.12,.13,.14,0],[.07,.16,.17,0],[.13,.10,.11,0],[.14,0,0,0]],8), brassMat);
  leftArm.add(lShoulder);
  const lArmBar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.48, 8), ironMat);
  lArmBar.rotation.z = Math.PI / 2 - 0.35;
  lArmBar.position.set(0.24, -0.18, 0);
  leftArm.add(lArmBar);
  const lClaw = new THREE.Mesh(bevelBox(0.22, 0.16, 0.18), brassMat);
  lClaw.position.set(0.48, -0.26, 0);
  leftArm.add(lClaw);
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.04, 1.2, 0.46);
  const rShoulder = new THREE.Mesh(contourHull([[-.13,0,0,0],[-.12,.13,.14,0],[.07,.16,.17,0],[.13,.10,.11,0],[.14,0,0,0]],8), brassMat);
  rightArm.add(rShoulder);
  const rArmBar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.5, 8), ironMat);
  rArmBar.rotation.z = Math.PI / 2 - 0.3;
  rArmBar.position.set(0.24, -0.16, 0);
  rightArm.add(rArmBar);
  const hammer = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 10), brassMat);
  hammer.position.set(0.52, -0.24, 0);
  rightArm.add(hammer);
  root.add(rightArm);

  // Domed diving-helmet head with glowing cyclops searchlight lens
  const head = new THREE.Group();
  head.position.y = 1.48;
  root.add(head);

  const dome = new THREE.Mesh(contourHull([[-.22,0,0,0],[-.21,.21,.22,0],[.08,.25,.25,0],[.19,.18,.20,-.025],[.24,.08,.10,-.04],[.25,0,0,-.04]],16), brassMat);
  head.add(dome);

  const crest = new THREE.Mesh(bevelBox(0.36, 0.12, 0.05), darkBronzeMat);
  crest.position.set(-0.02, 0.24, 0);
  head.add(crest);

  const lensRing = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.12, 12), ironMat);
  lensRing.rotation.z = Math.PI / 2;
  lensRing.position.set(0.22, 0.02, 0);
  head.add(lensRing);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 12), furnaceMat);
  lens.rotation.z = Math.PI / 2;
  lens.position.set(0.24, 0.02, 0);
  head.add(lens);

  enableShadows(root);
  group.userData.enemyAnim = {
    kind: 'enemy_automaton',
    bodyRoot: root,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    spinners: [gearGroup],
  } satisfies EnemyAnimRefs;
}

function buildRivalWolfK(group: THREE.Group): void {
  const root = new THREE.Group();
  group.add(root);

  const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x111115, roughness: 0.34, metalness: 0.78 });
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.3, metalness: 0.85 });
  const crimsonCloth = new THREE.MeshStandardMaterial({
    color: 0x881337,
    roughness: 0.72,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  const crimsonGlow = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 3.6,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.94 });

  // Agile exo-suit legs with calf thrusters
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(0, 0.62, side * 0.14);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.22, 6, 10), obsidianMat);
    thigh.position.y = -0.16;
    leg.add(thigh);
    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.32, 10), gunmetalMat);
    greave.position.y = -0.44;
    leg.add(greave);
    const thruster = new THREE.Mesh(bevelBox(0.08, 0.18, 0.07), crimsonGlow);
    thruster.position.set(-0.08, -0.44, 0);
    leg.add(thruster);
    const boot = new THREE.Mesh(bevelBox(0.25, 0.1, 0.13), obsidianMat);
    boot.position.set(0.05, -0.57, 0);
    leg.add(boot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg, rightLeg);

  // Sleek angular stealth torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.21, 0.56, 10), obsidianMat);
  torso.position.y = 0.94;
  root.add(torso);

  const chestArmor = new THREE.Mesh(bevelBox(0.32, 0.36, 0.44), gunmetalMat);
  chestArmor.position.set(0.04, 1.02, 0);
  root.add(chestArmor);

  // Flowing crimson hunter scarf & tactical coat tails
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.065, 8, 16), crimsonCloth);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.24;
  root.add(scarf);

  const coatTail = new THREE.Mesh(cloth(0.64,0.84,4,-0.18), crimsonCloth);
  coatTail.rotation.y = -Math.PI / 2;
  coatTail.rotation.z = 0.24;
  coatTail.position.set(-0.26, 0.62, 0);
  root.add(coatTail);

  // Backpack railgun power core
  const pack = new THREE.Mesh(bevelBox(0.22, 0.38, 0.34), obsidianMat);
  pack.position.set(-0.22, 1.02, 0);
  root.add(pack);
  const packCore = new THREE.Mesh(bevelBox(0.05, 0.26, 0.08), crimsonGlow);
  packCore.position.set(-0.34, 1.02, 0);
  root.add(packCore);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(0.04, 1.14, -0.3);
  const lPad = new THREE.Mesh(bevelBox(0.26, 0.18, 0.18), crimsonCloth);
  leftArm.add(lPad);
  const lFore = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.38, 8), obsidianMat);
  lFore.rotation.z = Math.PI / 2 - 0.15;
  lFore.position.set(0.22, -0.14, 0.1);
  leftArm.add(lFore);
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.04, 1.14, 0.3);
  const rPad = new THREE.Mesh(bevelBox(0.26, 0.18, 0.18), crimsonCloth);
  rightArm.add(rPad);
  const rFore = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.38, 8), obsidianMat);
  rFore.rotation.z = Math.PI / 2 - 0.15;
  rFore.position.set(0.2, -0.14, -0.04);
  rightArm.add(rFore);

  // Heavy Electromagnetic Railgun mounted on right arm!
  const railgun = new THREE.Group();
  railgun.position.set(0.32, -0.14, -0.05);
  const receiver = new THREE.Mesh(bevelBox(0.42, 0.14, 0.11), gunmetalMat);
  railgun.add(receiver);
  const upperRail = new THREE.Mesh(bevelBox(0.76, 0.042, 0.075), chromeMat);
  upperRail.position.set(0.42, 0.05, 0);
  const lowerRail = new THREE.Mesh(bevelBox(0.72, 0.038, 0.075), chromeMat);
  lowerRail.position.set(0.4, -0.04, 0);
  const plasmaCore = new THREE.Mesh(bevelBox(0.68, 0.032, 0.036), crimsonGlow);
  plasmaCore.position.set(0.42, 0.005, 0);
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.24, 8), obsidianMat);
  scope.rotation.z = Math.PI / 2;
  scope.position.set(0.14, 0.12, 0);
  railgun.add(upperRail, lowerRail, plasmaCore, scope);
  rightArm.add(railgun);
  root.add(rightArm);

  // Wolf-inspired angular stealth helmet with glowing crimson V-visor
  const head = new THREE.Group();
  head.position.set(0.04, 1.44, 0);
  root.add(head);

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), obsidianMat);
  helm.scale.set(1.12, 1.0, 0.92);
  head.add(helm);

  // Angular wolf-ear sensor fins
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.18, 4), gunmetalMat);
    fin.position.set(-0.06, 0.2, side * 0.13);
    fin.rotation.z = 0.25;
    fin.rotation.x = side * 0.25;
    head.add(fin);
  }

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.2, 0.085, 16, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    crimsonGlow
  );
  visor.rotation.y = Math.PI / 2;
  visor.position.set(0.03, 0.01, 0);
  head.add(visor);

  enableShadows(root);
  group.userData.enemyAnim = {
    kind: 'enemy_rival',
    bodyRoot: root,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
  } satisfies EnemyAnimRefs;
}

export function buildProceduralEnemyMesh(group: THREE.Group, visualKey: string): void {
  switch (visualKey) {
    case 'enemy_tyrant':
      buildTyrantBoss(group);
      break;
    case 'enemy_stalker':
      buildShadowStalker(group);
      break;
    case 'enemy_wraith':
      buildPaperWraith(group);
      break;
    case 'enemy_bride':
      buildGhostBrideBoss(group);
      break;
    case 'enemy_automaton':
      buildSteamAutomaton(group);
      break;
    case 'enemy_rival':
      buildRivalWolfK(group);
      break;
    default:
      buildZombieResearcher(group);
      break;
  }
  enrichEnemy(group, visualKey);
  finishObject(group, visualKey === 'enemy_wraith' ? 'paper' : undefined);
}

/**
 * Drives per-archetype procedural animations for enemies (shambling, skittering,
 * ghostly floating, clockwork spinning, attack windups, and boss weakspot pulse).
 */
export function animateEnemyMesh(
  group: THREE.Group,
  enemy: EnemyEntity,
  elapsed: number
): void {
  const anim = group.userData.enemyAnim as EnemyAnimRefs | undefined;
  if (!anim) return;

  // Deterministic phase offset per enemy instance
  const phaseSeed = (enemy.id.charCodeAt(enemy.id.length - 1) || 1) * 1.37;
  const t = elapsed + phaseSeed;
  const speed = Math.hypot(enemy.vx, enemy.vz);
  const moveFactor = Math.min(1, speed / 2.5);
  const isWindup = enemy.state === 'windup';

  if (anim.kind === 'enemy_wraith' || anim.kind === 'enemy_bride') {
    // Eerie weightless floating & hovering
    anim.bodyRoot.position.y = 0.14 + Math.sin(t * 2.8) * 0.11;
    anim.bodyRoot.rotation.z = Math.sin(t * 1.9) * 0.06 - (isWindup ? 0.16 : 0);
    if (anim.leftArm && anim.rightArm) {
      const spread = isWindup ? 0.65 : Math.sin(t * 2.4) * 0.14;
      anim.leftArm.rotation.y = spread;
      anim.rightArm.rotation.y = -spread;
    }
    if (anim.orbiters) {
      anim.orbiters.rotation.y = t * (anim.kind === 'enemy_bride' ? 2.2 : 1.7);
    }
  } else if (anim.kind === 'enemy_stalker') {
    // Rapid arachnid skitter
    const skitter = t * 18;
    anim.bodyRoot.position.y = isWindup ? -0.06 : Math.abs(Math.sin(skitter)) * 0.05 * moveFactor;
    anim.bodyRoot.rotation.z = isWindup ? 0.18 : 0;
    if (anim.extraLimbs) {
      anim.extraLimbs.forEach((limb, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        limb.rotation.y = Math.sin(skitter + idx * 1.6) * 0.45 * moveFactor * dir;
      });
    }
  } else {
    // Bipedal gait (zombie, tyrant, automaton, rival)
    const freq = anim.kind === 'enemy_tyrant' ? 7.0 : anim.kind === 'enemy_rival' ? 12.0 : 8.5;
    const stride = Math.sin(t * freq) * 0.52 * moveFactor;
    if (anim.leftLeg && anim.rightLeg) {
      anim.leftLeg.rotation.z = stride;
      anim.rightLeg.rotation.z = -stride;
    }
    anim.bodyRoot.position.y = Math.abs(Math.sin(t * freq)) * 0.055 * moveFactor;
    anim.bodyRoot.rotation.x = anim.kind === 'enemy_zombie' ? Math.sin(t * 4.5) * 0.09 * moveFactor : 0;

    if (anim.leftArm && anim.rightArm) {
      if (isWindup) {
        anim.rightArm.rotation.z = 0.72;
        anim.leftArm.rotation.z = 0.45;
      } else if (anim.kind === 'enemy_rival') {
        anim.rightArm.rotation.z = 0.06 + Math.sin(t * 3) * 0.03;
        anim.leftArm.rotation.z = -stride * 0.25;
      } else {
        anim.leftArm.rotation.z = -stride * 0.35 + 0.1;
        anim.rightArm.rotation.z = stride * 0.35 + 0.1;
      }
    }
  }

  // Spinning gears on Steam Automaton
  if (anim.spinners) {
    for (const s of anim.spinners) {
      s.rotation.x = t * 2.8;
    }
  }

  // Pulsing exposed bio-heart on Tyrant Boss
  if (anim.weakspot) {
    const heartBeat = 1 + Math.sin(elapsed * 8.5) * 0.14;
    anim.weakspot.scale.setScalar(heartBeat);
  }
}
