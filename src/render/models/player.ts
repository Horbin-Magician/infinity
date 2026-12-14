import * as THREE from 'three';
import { bevelBox, cloth, plate, tube, detail, batchDetails } from './craft';
import type { PlayerState } from '@/core/types';
import { enableShadows } from './materials';
import { WeaponMount } from './weapons';

interface PlayerRigRefs {
  visorMat: THREE.MeshStandardMaterial;
  mount: WeaponMount;
  bodyRoot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  cape: THREE.Mesh;
  geneAura: THREE.Mesh;
  shieldShell: THREE.Mesh;
  watchGlow: THREE.Mesh;
}

/**
 * Builds an articulated, stylized cyber-tactical Reincarnator hero model
 * facing +X with full limb pivots, tactical armor plates, Main God Watch,
 * flowing half-cape, volumetric flashlight beam, and weapon mount.
 */
export function buildProceduralPlayerParts(group: THREE.Group, weaponId = 'pistol_9mm'): void {
  const bodyRoot = new THREE.Group();
  bodyRoot.name = 'player_body_root';
  group.add(bodyRoot);

  // Keep the loading silhouette in the same ink, canvas and aged brass palette.
  const undersuitMat = new THREE.MeshStandardMaterial({ color: 0x152323, roughness: 0.82, metalness: 0.12 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x304440, roughness: 0.82, metalness: 0.1 });
  const plateAccentMat = new THREE.MeshStandardMaterial({ color: 0x546255, roughness: 0.73, metalness: 0.18 });
  const trimSteelMat = new THREE.MeshStandardMaterial({ color: 0x94714b, roughness: 0.55, metalness: 0.6 });
  const capeMat = new THREE.MeshStandardMaterial({
    color: 0x283534,
    roughness: 0.82,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.6, metalness: 0.35 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.25,
    roughness: 0.15,
    metalness: 0.3,
  });
  const watchMat = new THREE.MeshStandardMaterial({
    color: 0xffbd54,
    emissive: 0xff6307,
    emissiveIntensity: 1.4,
  });

  // --- Articulated Legs ---
  const createLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(0, 0.6, side * 0.13);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.2, 6, 10), undersuitMat);
    thigh.position.y = -0.15;
    legPivot.add(thigh);

    const kneePad = new THREE.Mesh(bevelBox(0.11, 0.11, 0.12), plateAccentMat);
    kneePad.position.set(0.045, -0.3, 0);
    legPivot.add(kneePad);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.28, 10), armorMat);
    shin.position.y = -0.43;
    legPivot.add(shin);

    const boot = new THREE.Mesh(bevelBox(0.24, 0.11, 0.13), bootMat);
    boot.position.set(0.04, -0.55, 0);
    legPivot.add(boot);

    return legPivot;
  };

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);
  bodyRoot.add(leftLeg, rightLeg);

  // --- Pelvis & Tactical Utility Belt ---
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.18, 10), undersuitMat);
  pelvis.position.y = 0.64;
  bodyRoot.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.085, 12), bootMat);
  belt.position.y = 0.72;
  bodyRoot.add(belt);

  // Belt buckle + side ammo pouches
  const buckle = new THREE.Mesh(bevelBox(0.06, 0.075, 0.1), trimSteelMat);
  buckle.position.set(0.22, 0.72, 0);
  bodyRoot.add(buckle);

  for (const side of [-1, 1]) {
    const pouch = new THREE.Mesh(bevelBox(0.11, 0.11, 0.08), plateAccentMat);
    pouch.position.set(0.04, 0.7, side * 0.23);
    bodyRoot.add(pouch);
  }

  // --- Sculpted Armored Torso ---
  const torsoCore = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.44, 10), undersuitMat);
  torsoCore.position.y = 0.96;
  bodyRoot.add(torsoCore);

  // Layered chestplate
  const chestPlate = new THREE.Mesh(bevelBox(0.32, 0.34, 0.42), armorMat);
  chestPlate.position.set(0.04, 1.0, 0);
  bodyRoot.add(chestPlate);

  // Angled sternum plate & subtle glowing tactical indicator
  const sternum = new THREE.Mesh(bevelBox(0.08, 0.2, 0.22), plateAccentMat);
  sternum.position.set(0.19, 1.02, 0);
  bodyRoot.add(sternum);

  const chestCore = new THREE.Mesh(bevelBox(0.04, 0.045, 0.11), watchMat);
  chestCore.position.set(0.225, 1.04, 0);
  bodyRoot.add(chestCore);

  // High armored tactical collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.12, 12, 1, true), plateAccentMat);
  collar.position.y = 1.22;
  bodyRoot.add(collar);

  // Back tactical tech-pack (power cells & vents)
  const backpack = new THREE.Mesh(bevelBox(0.2, 0.36, 0.32), armorMat);
  backpack.position.set(-0.22, 1.0, 0);
  bodyRoot.add(backpack);

  const packCellL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 10), trimSteelMat);
  packCellL.position.set(-0.31, 1.02, -0.09);
  const packCellR = packCellL.clone();
  packCellR.position.z = 0.09;
  bodyRoot.add(packCellL, packCellR);

  const packLed = new THREE.Mesh(bevelBox(0.03, 0.14, 0.04), watchMat);
  packLed.position.set(-0.33, 1.02, 0);
  bodyRoot.add(packLed);

  // Flowing tactical half-cape / trench coat tail
  const capeGeo = cloth(0.58, 0.74, 4, -0.14);
  const cape = new THREE.Mesh(capeGeo, capeMat);
  cape.position.set(-0.24, 0.56, 0);
  cape.rotation.y = -Math.PI / 2;
  cape.rotation.z = 0.14;
  bodyRoot.add(cape);

  // --- Articulated Arms & Pauldrons ---
  const createArm = (side: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(0.02, 1.12, side * 0.29);

    // Sculpted layered shoulder pauldron
    const pauldron = new THREE.Mesh(bevelBox(0.24, 0.18, 0.18), plateAccentMat);
    pauldron.position.set(0, 0.03, side * 0.03);
    pauldron.rotation.x = side * -0.18;
    armPivot.add(pauldron);

    const pauldronTrim = new THREE.Mesh(bevelBox(0.25, 0.04, 0.19), trimSteelMat);
    pauldronTrim.position.set(0, 0.11, side * 0.02);
    pauldronTrim.rotation.x = side * -0.18;
    armPivot.add(pauldronTrim);

    // Upper arm
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.18, 6, 8), undersuitMat);
    upperArm.position.set(0.06, -0.12, 0);
    upperArm.rotation.z = 0.38;
    armPivot.add(upperArm);

    // Forearm bracer angled forward to hold weapon
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.056, 0.26, 10), armorMat);
    forearm.position.set(0.22, -0.18, side * -0.04);
    forearm.rotation.z = Math.PI / 2 - 0.12;
    armPivot.add(forearm);

    // Gloved hand
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), bootMat);
    hand.position.set(0.35, -0.17, side * -0.05);
    armPivot.add(hand);

    return armPivot;
  };

  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  bodyRoot.add(leftArm, rightArm);

  // Iconic Main God Watch (主神腕表) glowing on left wrist!
  const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.07, 10), trimSteelMat);
  watchBand.rotation.z = Math.PI / 2;
  watchBand.position.set(0.28, -0.17, 0.04);
  leftArm.add(watchBand);

  const watchGlow = new THREE.Mesh(bevelBox(0.05, 0.05, 0.05), watchMat);
  watchGlow.position.set(0.28, -0.13, 0.04);
  leftArm.add(watchGlow);

  // --- Sculpted Tactical Stealth Helmet ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0.02, 1.38, 0);
  bodyRoot.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), armorMat);
  cranium.scale.set(1.08, 1.02, 0.94);
  headGroup.add(cranium);

  // Helmet top ridge crest
  const crest = new THREE.Mesh(bevelBox(0.32, 0.065, 0.085), plateAccentMat);
  crest.position.set(-0.02, 0.17, 0);
  headGroup.add(crest);

  // Lower jaw / respirator mask
  const mask = new THREE.Mesh(bevelBox(0.18, 0.11, 0.24), undersuitMat);
  mask.position.set(0.1, -0.08, 0);
  headGroup.add(mask);

  // Side ear comm pods & tactical antenna
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), trimSteelMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(-0.01, -0.01, side * 0.19);
    headGroup.add(pod);
  }
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.22, 6), trimSteelMat);
  antenna.position.set(-0.05, 0.12, -0.2);
  antenna.rotation.z = 0.2;
  headGroup.add(antenna);

  // Curved glowing HUD visor (keeps exact name 'player_visor')
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.198, 0.194, 0.095, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
    visorMat
  );
  visor.rotation.y = Math.PI / 2;
  visor.position.set(0.03, 0.015, 0);
  visor.name = 'player_visor';
  headGroup.add(visor);

  // --- Reactive Combat Auras (Gene Lock / Energy Shield) ---
  const geneAura = new THREE.Mesh(
    new THREE.TorusGeometry(0.54, 0.028, 8, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  geneAura.rotation.x = Math.PI / 2;
  geneAura.position.y = 0.14;
  geneAura.visible = false;
  group.add(geneAura);

  const shieldShell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.86, 1),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  shieldShell.position.y = 0.92;
  shieldShell.visible = false;
  group.add(shieldShell);

  // Cloth panels and brass fasteners.
  const tailoring = new THREE.Group();
  const breast = detail(
    tailoring,
    plate(
      [
        [-0.19, 0.16],
        [0.19, 0.16],
        [0.17, -0.08],
        [0, -0.18],
        [-0.17, -0.08],
      ],
      0.045
    ),
    plateAccentMat,
    0.218,
    1.01,
    0
  );
  breast.rotation.y = Math.PI / 2;
  for (const side of [-1, 1]) {
    const strap = detail(tailoring, bevelBox(0.04, 0.38, 0.045), bootMat, 0.245, 0.99, side * 0.14);
    strap.rotation.x = side * 0.12;
    detail(tailoring, bevelBox(0.045, 0.05, 0.055), trimSteelMat, 0.27, 0.94, side * 0.14);
    const hip = detail(
      tailoring,
      plate(
        [
          [-0.09, 0.12],
          [0.09, 0.12],
          [0.12, -0.14],
          [-0.07, -0.18],
        ],
        0.04
      ),
      armorMat,
      0.02,
      0.62,
      side * 0.25
    );
    hip.rotation.x = side * 0.15;
  }
  for (let i = 0; i < 3; i++)
    detail(tailoring, bevelBox(0.028, 0.025, 0.19), bootMat, -0.332, 0.92 + i * 0.055, 0);
  tube(
    tailoring,
    [
      [-0.28, 1.18, -0.14],
      [-0.32, 1.29, -0.21],
      [-0.12, 1.29, -0.26],
      [0.05, 1.17, -0.25],
    ],
    0.02,
    trimSteelMat
  );
  batchDetails(tailoring);
  bodyRoot.add(tailoring);
  // Crown plates and a segmented respirator prevent the helmet reading as a sphere.
  const helmetDetails = new THREE.Group();
  for (const side of [-1, 1]) {
    const cheek = detail(
      helmetDetails,
      plate(
        [
          [-0.08, 0.04],
          [0.09, 0.02],
          [0.05, -0.1],
          [-0.08, -0.06],
        ],
        0.024
      ),
      plateAccentMat,
      0.09,
      -0.03,
      side * 0.15
    );
    cheek.rotation.y = side * 0.25;
  }
  for (let i = -1; i <= 1; i++)
    detail(helmetDetails, bevelBox(0.018, 0.06, 0.022), trimSteelMat, 0.2, -0.085, i * 0.048);
  batchDetails(helmetDetails);
  headGroup.add(helmetDetails);
  for (const arm of [leftArm, rightArm]) {
    const stitch = detail(arm, bevelBox(0.12, 0.025, 0.19), capeMat, 0.01, 0.136, 0);
    stitch.rotation.z = -0.18;
  }
  enableShadows(bodyRoot);

  const mount = new WeaponMount();
  mount.select(weaponId);
  mount.position.set(.36, -.16, -.05);
  rightArm.add(mount);

  const refs: PlayerRigRefs = {
    visorMat, mount,
    bodyRoot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    cape,
    geneAura,
    shieldShell,
    watchGlow,
  };
  group.userData.playerRig = refs;
}

export function attachPlayerGameplayAttachments(group: THREE.Group) {
  // Subtle low-profile volumetric flashlight glow kept strictly below wall height (2.4m)
  const coneGeo = new THREE.ConeGeometry(2.1, 6.4, 24, 1, true);
  coneGeo.rotateZ(Math.PI / 2);
  coneGeo.scale(1, 0.22, 1);
  coneGeo.translate(3.4, 0, 0);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.045,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  // Fade out the far edge and graze the sides of the light shaft.
  coneMat.forceSinglePass = true;
  coneMat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 shaft;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nshaft = vec2(uv.y, dot(normalize(normalMatrix * normal), normalize(-mvPosition.xyz)));'
    );
    shader.fragmentShader = 'varying vec2 shaft;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.a *= smoothstep(0.0, 0.58, shaft.x) * smoothstep(0.0, 0.62, abs(shaft.y));'
    );
  };
  const beam = new THREE.Mesh(coneGeo, coneMat);
  beam.position.set(0.28, 0.58, 0);
  beam.name = 'flashlight_beam';
  group.add(beam);

  // Stylized ground tactical ring with forward chevron pointer
  const ringGroup = new THREE.Group();
  ringGroup.name = 'player_ring';
  ringGroup.position.y = 0.11;

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.531, 0.573, 40, 1, 0.36, Math.PI*2-0.72),
    new THREE.MeshBasicMaterial({
      color: 0x85ddd6,
      toneMapped: false,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    })
  );
  outerRing.name = 'dodge_meter';
  outerRing.renderOrder = 9;
  outerRing.rotation.x = -Math.PI / 2;
  ringGroup.add(outerRing);

  // Directional aiming chevron pointing +X
  const chevron = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.23, 3),
    new THREE.MeshBasicMaterial({
      color: 0xe1fff6,
      toneMapped: false,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    })
  );
  chevron.renderOrder = 9;
  chevron.rotation.z = -Math.PI / 2;
  chevron.scale.set(0.16, 1, 1);
  chevron.position.set(0.62, 0.01, 0);
  ringGroup.add(chevron);

  group.add(ringGroup);
  return { beam, meter: outerRing };
}

/**
 * Drives smooth procedural animation for the player rig (walk cycle, sneak crouch,
 * combat recoil/melee swing, dash lean, shield & Gene Lock auras).
 */
export function animatePlayerMesh(
  group: THREE.Group,
  player: PlayerState | null,
  elapsed: number
): void {
  const rig = group.userData.playerRig as PlayerRigRefs | undefined;
  if (!rig) return;

  if (!player) {
    // Hub idle breathing
    const breathe = Math.sin(elapsed * 2.1);
    rig.bodyRoot.position.y = breathe * 0.018;
    rig.bodyRoot.rotation.set(0, 0, 0);
    rig.leftLeg.rotation.z = 0;
    rig.rightLeg.rotation.z = 0;
    rig.leftArm.rotation.set(0, 0, -0.08 + breathe * 0.03);
    rig.rightArm.rotation.set(0, 0, -0.05 + breathe * 0.02);
    rig.cape.rotation.z = 0.12 + Math.sin(elapsed * 1.7) * 0.04;
    rig.geneAura.visible = false;
    rig.shieldShell.visible = false;
    return;
  }

  const mist = player.dashTimer > 0 && player.dashKind === 'blood_mist';
  rig.visorMat.emissive.setHex(
    player.geneActiveTimer > 0 ? 0xfacc15 : player.isBlocking ? 0x22d3ee : mist ? 0xef4444 : 0x38bdf8
  );
  const speed = Math.hypot(player.vx, player.vz);
  const movingFactor = Math.min(1, speed / 4.2);
  const stridePhase = elapsed * (player.isSneaking ? 7.5 : 11.5);
  const stride = Math.sin(stridePhase) * 0.58 * movingFactor;

  rig.leftLeg.rotation.z = stride;
  rig.rightLeg.rotation.z = -stride;

  // Vertical bounce + sneak crouch + dash lean
  const crouchDrop = player.isSneaking ? -0.14 : 0;
  const walkBob = Math.abs(Math.sin(stridePhase)) * 0.055 * movingFactor;
  const idleBreathe = Math.sin(elapsed * 2.6) * 0.016 * (1 - movingFactor);
  rig.bodyRoot.position.y = crouchDrop + walkBob + idleBreathe;

  const dashTilt = player.dashTimer > 0 ? -0.32 : player.isSneaking ? -0.14 : 0;
  rig.bodyRoot.rotation.z = dashTilt;

  // Weapon arm stance (aiming / blocking / fire recoil)
  const recoil = player.fireCooldown > 0 ? Math.min(1, player.fireCooldown * 5) * 0.22 : 0;
  const aimLift = player.isAiming ? 0.14 : 0;
  const blockPose = player.isBlocking ? 0.45 : 0;

  rig.rightArm.rotation.z = aimLift + recoil;
  rig.rightArm.rotation.y = blockPose;
  rig.leftArm.rotation.z = -stride * 0.35 + (player.isAiming ? 0.1 : 0);
  rig.leftArm.rotation.y = player.isBlocking ? -0.45 : 0.12;

  // Subtle head scan & cape billow
  rig.headGroup.rotation.z = -dashTilt * 0.6;
  rig.cape.rotation.z = 0.14 + movingFactor * 0.35 + Math.sin(elapsed * 7) * 0.08 * movingFactor;

  // Gene Lock golden spinning ground aura
  const geneActive = player.geneActiveTimer > 0;
  rig.geneAura.visible = geneActive;
  if (geneActive) {
    rig.geneAura.rotation.z = elapsed * 3.8;
    const pulse = 1 + Math.sin(elapsed * 14) * 0.08;
    rig.geneAura.scale.setScalar(pulse);
    (rig.geneAura.material as THREE.MeshBasicMaterial).color.setHex(
      player.geneLockTier >= 2 ? 0xf97316 : 0xfacc15
    );
  }

  // Energy Shield wireframe icosahedron aura
  const hasShield = player.shield > 0;
  rig.shieldShell.visible = hasShield;
  if (hasShield) {
    rig.shieldShell.rotation.y = elapsed * 1.4;
    rig.shieldShell.rotation.x = elapsed * 0.7;
  }
}
