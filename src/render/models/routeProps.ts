import * as THREE from 'three';
import { batchDetails, bevelBox, detail, plate, tube } from './craft';
import { manorRoof } from './manorRoof';
import { createScreenTexture } from './materials';

const material = (color: number, metalness: number, roughness: number) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });

// The lacquer stand stays still. The whole suspension turns around the two
// nails in the crossbeam, not around the centre of the bronze.
export function addProcessionGong(group: THREE.Group): void {
  const wood = material(0x641717, .14, .47), bronze = material(0xc58b49, .55, .39);
  const dark = material(0x322027, .35, .45), silk = material(0xc32b19, .14, .54);
  const roof = manorRoof(1.68, .48, 'gate');
  roof.position.y = 1.68;
  roof.scale.y = .62;
  group.add(roof);
  detail(group, bevelBox(1.41, .104, .58), dark, 0, .063, 0);
  detail(group, new THREE.BoxGeometry(1.36, .029, .55), bronze, 0, .12, 0);
  detail(group, bevelBox(1.26, .087, .52), wood, 0, .167, 0);
  detail(group, bevelBox(1.55, .115, .174), wood, 0, 1.624, 0);
  detail(group, new THREE.BoxGeometry(1.52, .024, .19), bronze, 0, 1.565, 0);
  for (const side of [-1, 1]) {
    const x = side * .571;
    detail(group, new THREE.CylinderGeometry(.061, .069, 1.45, 10), wood, x, .92, 0);
    detail(group, new THREE.CylinderGeometry(.095, .115, .17, 8), dark, x, .294, 0);
    detail(group, bevelBox(.24, .12, .197), wood, x, 1.478, 0);
    for (const y of [.256, .386, 1.405, 1.52])
      detail(group, new THREE.CylinderGeometry(.097, .098, .033, 8), bronze, x, y, 0);
    detail(group, plate([[-.104, 0], [0, -.112], [.104, 0], [0, .112]], .046), bronze, x, 1.472, .106);
    // Vermilion fringe and a suspended knot on each corner of the eave.
    const edge = side * .747;
    detail(group, new THREE.CylinderGeometry(.018, .013, .25, 6), bronze, edge, 1.48, .078);
    detail(group, new THREE.OctahedronGeometry(.077), silk, edge, 1.355, .078).scale.y = 1.3;
    detail(group, new THREE.CylinderGeometry(.037, .071, .24, 9), silk, edge, 1.161, .078);
    for (const y of [1.273, 1.084])
      detail(group, new THREE.CylinderGeometry(.071, .074, .026, 9), bronze, edge, y, .078);
    tube(group, [[x, .228, .026], [side * .479, .325, .067], [side * .34, .232, .066],
      [side * .218, .294, .02]], .024, bronze);
  }
  const pivot = new THREE.Group();
  pivot.name = 'gong_swing';
  pivot.position.y = 1.58;
  const disc = new THREE.Group();
  disc.position.y = -.69;
  disc.rotation.x = -.16;
  for (const side of [-1, 1]) {
    detail(disc, new THREE.CylinderGeometry(.014, .017, .354, 7), dark, side * .192, .527, .071)
      .rotation.x = .16;
    detail(disc, new THREE.TorusGeometry(.041, .012, 5, 12), bronze, side * .192, .382, .061);
  }
  const profile = [[.001, .116], [.086, .098], [.128, .06], [.181, .029], [.253, .035],
    [.36, .031], [.431, .058], [.471, .066], [.479, .05], [.474, -.027], [.431, -.064],
    [.361, -.036], [.179, -.027], [.084, -.088], [.001, -.092]] as const;
  const bowl = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 40);
  // Local lathe Y points towards the player. Wind the profile from back to front.
  const face = detail(disc, bowl, bronze, 0, 0, 0);
  face.rotation.x = Math.PI / 2;
  for (const [r, z, w] of [[.45, .067, .013], [.371, .047, .026], [.164, .048, .016]] as const)
    detail(disc, new THREE.TorusGeometry(r, w, 5, 36), dark, 0, 0, z);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const petal = detail(disc, new THREE.OctahedronGeometry(.057), wood,
      .265 * Math.cos(a), .265 * Math.sin(a), .041);
    petal.scale.set(1.43, .61, .31);
    petal.rotation.z = a;
    detail(disc, new THREE.SphereGeometry(.019, 6, 4), bronze,
      .37 * Math.cos(a), .37 * Math.sin(a), .064);
  }
  const core = material(0xee954e, .49, .29);
  core.emissive.setHex(0xff502a);
  core.emissiveIntensity = .61;
  const beacon = detail(disc, new THREE.SphereGeometry(.115, 16, 10), core, 0, 0, .081);
  beacon.scale.z = .58;
  beacon.name = 'status_beacon';
  batchDetails(disc);
  pivot.add(disc);
  group.add(pivot);
}

export function addLiftConsole(group: THREE.Group): void {
  const steel = material(0x538787, .53, .41), ink = material(0x15313a, .49, .54);
  const screen = createScreenTexture('#a8fff6', '#b9fceb');
  const panel = new THREE.MeshStandardMaterial({
    color: 0x86effa, map: screen, emissiveMap: screen, emissive: 0x38bdf8, emissiveIntensity: 2.1,
    roughness: .39, metalness: .12,
  });
  detail(group, new THREE.CylinderGeometry(.435, .477, .16, 8), ink, 0, .095, 0);
  detail(group, new THREE.CylinderGeometry(.384, .432, .063, 8), steel, 0, .194, 0);
  detail(group, new THREE.CylinderGeometry(.27, .343, .772, 8), ink, 0, .574, 0);
  for (const sign of [-1, 1]) {
    detail(group, bevelBox(.086, .772, .41), steel, .258 * sign, .593, 0).rotation.z = sign * .06;
    // Recessed light strips give the silhouette a pair of vertical edges.
    detail(group, new THREE.BoxGeometry(.048, .505, .054), ink, .258 * sign, .64, .214);
    tube(group, [[sign * .315, .27, -.081], [sign * .485, .63, -.11], [sign * .476, .958, -.074],
      [sign * .398, 1.032, .094]], .033, steel);
  }
  detail(group, bevelBox(.911, .19, .605), steel, 0, .995, .084).rotation.x = .24;
  detail(group, bevelBox(.789, .088, .358), ink, 0, 1.094, .173).rotation.x = .24;
  for (let i = 0; i < 6; i++)
    detail(group, new THREE.BoxGeometry(.061, .032, .131), steel, (i - 2.5) * .095, 1.131, .226).rotation.x = .24;
  const monitor = new THREE.Group();
  monitor.position.set(0, 1.286, -.111);
  monitor.rotation.x = -.54;
  detail(monitor, bevelBox(.975, .593, .15), ink, 0, 0, 0);
  detail(monitor, bevelBox(.883, .52, .092), steel, 0, 0, .061);
  detail(monitor, new THREE.PlaneGeometry(.771, .456), panel, 0, 0, .112).name = 'status_beacon';
  for (const sign of [-1, 1])
    detail(monitor, new THREE.BoxGeometry(.075, .59, .176), steel, sign * .456, 0, 0);
  // Bake the fixed tilt into the case so all steel still batches together.
  monitor.updateMatrix();
  for (const part of [...monitor.children]) {
    part.applyMatrix4(monitor.matrix);
    group.add(part);
  }
  const strips = material(0x77e6dd, .23, .36);
  strips.emissive.setHex(0x35c1b2);
  strips.emissiveIntensity = .88;
  for (const sign of [-1, 1])
    detail(group, new THREE.BoxGeometry(.026, .47, .024), strips, .258 * sign, .64, .24);
  for (let i = 0; i < 4; i++) {
    const a = (i + .5) * Math.PI * .5;
    const x = .987 * Math.cos(a), z = .987 * Math.sin(a);
    detail(group, new THREE.CylinderGeometry(.064, .098, .278, 6), steel, x, .147, z);
    detail(group, new THREE.CylinderGeometry(.062, .068, .098, 6), strips, x, .33, z);
    detail(group, new THREE.CylinderGeometry(.064, .075, .048, 6), ink, x, .403, z);
  }
}

export function addBrake(group: THREE.Group): void {
  const iron = material(0x372827, .65, .48), brass = material(0xe5a45b, .69, .34);
  const enamel = material(0xa9211b, .45, .39);
  enamel.emissive.setHex(0x841910);
  enamel.emissiveIntensity = .67;
  detail(group, new THREE.CylinderGeometry(.43, .46, .14, 16), iron, 0, .07, 0);
  detail(group, new THREE.CylinderGeometry(.23, .29, .79, 16), brass, 0, .509, 0);
  detail(group, new THREE.CylinderGeometry(.281, .319, .432, 16), iron, 0, .518, 0);
  for (const y of [.296, .738, .846])
    detail(group, new THREE.CylinderGeometry(.323, .33, .046, 16), brass, 0, y, 0);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    detail(group, new THREE.BoxGeometry(.029, .326, .033), brass, Math.sin(a) * .29, .519,
      .29 * Math.cos(a)).rotation.y = a;
  }
  for (const side of [-1, 1]) {
    const x = side * .342;
    detail(group, new THREE.CylinderGeometry(.058, .063, .634, 8), iron, x, .419, 0);
    for (const y of [.26, .66])
      detail(group, new THREE.CylinderGeometry(.076, .074, .044, 8), brass, x, y, 0);
  }
  const wheel = new THREE.Group();
  wheel.position.y = 1.065;
  wheel.name = 'spin_target';
  detail(wheel, new THREE.TorusGeometry(.387, .056, 8, 30), enamel, 0, 0, 0).rotation.x = Math.PI / 2;
  detail(wheel, new THREE.TorusGeometry(.311, .014, 5, 30), brass, 0, 0, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const spoke = detail(wheel, new THREE.BoxGeometry(.065, .062, .35), enamel,
      Math.sin(a) * .197, 0, Math.cos(a) * .197);
    spoke.rotation.y = a + .16;
    detail(wheel, new THREE.CylinderGeometry(.036, .034, .028, 8), brass,
      Math.sin(a) * .387, .054, Math.cos(a) * .387);
  }
  detail(wheel, new THREE.CylinderGeometry(.137, .117, .19, 10), brass, 0, -.014, 0);
  const lamp = material(0xf59756, .36, .39);
  lamp.emissive.setHex(0xff431c);
  lamp.emissiveIntensity = 1.47;
  detail(wheel, new THREE.CylinderGeometry(.091, .104, .032, 10), lamp, 0, .09, 0).name = 'status_beacon';
  detail(wheel, new THREE.CylinderGeometry(.035, .054, .158, 8), brass, 0, .119, -.376);
  batchDetails(wheel);
  batchDetails(group);
  group.add(wheel);
}

/** Trigger only on completion. The route preview on the first press has
 * no mechanical effect. Paused frames consume none of the release time. */
export function updateMechanism(group: THREE.Group, complete: boolean, dt: number, reduced: boolean) {
  const gong = group.getObjectByName('gong_swing');
  const wheel = !gong && group.getObjectByName('spin_target');
  if (!gong && !wheel) return;
  const seconds = complete ? Math.min(2, (group.userData.releaseTime ?? 0) + dt) : 0;
  group.userData.releaseTime = seconds;
  if (gong) gong.rotation.x = reduced || seconds >= 2 ? 0 : .45 * Math.sin(seconds * 17) * Math.exp(-3.7 * seconds);
  if (wheel) {
    const t = reduced && complete ? 1 : Math.min(1, seconds / .63);
    wheel.rotation.y = -Math.PI * 1.5 * t * (2 - t);
    const lamp = wheel.getObjectByName('status_beacon') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    lamp.material.color.setHex(complete ? 0x73d5b2 : 0xf59756);
    lamp.material.emissive.setHex(complete ? 0x1bcc9e : 0xff431c);
  }
}
