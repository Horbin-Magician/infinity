import * as THREE from 'three';
import { contourHull, plate } from './craft';
import { Pieces } from './jointParts';
import { finishMaterial } from './surfaceFinish';

const lacquer = 0x182729, ink = 0x091113, brass = 0xb98549, oxide = 0x3c5856;
const boneWhite = 0xd2c59a, red = 0x952819;
const disc = (r: number, depth: number) =>
  new THREE.CylinderGeometry(r, r, depth, 12).rotateZ(Math.PI / 2);
const ring = (r: number, thickness: number) =>
  new THREE.TorusGeometry(r, thickness, 5, 16).rotateY(Math.PI / 2);

/** Armor is fitted once in the bind pose. Its parts follow the original animated skeleton. */
export function dressHiveActor(root: THREE.Group, model: THREE.Object3D, brute: boolean) {
  const metal = new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: 0.47, roughness: 0.54, side: THREE.DoubleSide,
  });
  finishMaterial(metal, 'metal');
  const light = new THREE.MeshStandardMaterial({
    color: brute ? 0xffaf41 : 0x73ffe2, emissive: brute ? 0xff4c08 : 0x22debe,
    emissiveIntensity: 1.6, roughness: 0.25,
  });
  const fit = (joint: string, mesh: THREE.Mesh, x = 0, y = 0, z = 0) => {
    const bone = model.getObjectByName(joint);
    if (!bone) return;
    bone.getWorldPosition(mesh.position);
    mesh.position.add(new THREE.Vector3(x, y, z));
    root.add(mesh);
    bone.attach(mesh);
  };
  for (const name of ['Tongue', 'Face', 'Eyelid']) {
    const part = model.getObjectByName(name);
    if (part) part.visible = false;
  }

  if (!brute) {
    // The upper edge of a torn isolation hood folds over a jade-lit glass mask.
    const hood = new Pieces();
    hood.add(contourHull([
      [-0.15, 0.06, 0.095, -0.035], [-0.09, 0.176, 0.175, -0.016],
      [0.11, 0.218, 0.204, -0.014], [0.219, 0.195, 0.19, -0.023],
      [0.282, 0.133, 0.138, -0.051], [0.302, 0.004, 0.003, -0.07],
    ], 14), oxide);
    hood.oval(ink, 0.122, 0.062, 0, 0.143, 0.196, 0.201);
    hood.add(disc(0.091, 0.07), lacquer, 0.266, -0.035, 0);
    hood.add(ring(0.079, 0.009), brass, 0.305, -0.035, 0);
    for (let i = -2; i < 3; i++)
      hood.add(new THREE.BoxGeometry(0.01, 0.012, 0.112 - 0.013 * Math.abs(i)), ink, 0.302, -0.034 + i * 0.023, 0);
    for (const side of [-1, 1]) {
      hood.add(ring(0.071, 0.012), oxide, 0.255, 0.107, side * 0.087);
      hood.add(disc(0.065, 0.06), lacquer, 0.233, 0.107, side * 0.087);
      hood.add(ring(0.059, 0.004), brass, 0.264, 0.107, side * 0.087);
      hood.cord([[0.26, -0.02, side * 0.072], [0.166, -0.07, side * 0.184],
        [0.02, -0.028, side * 0.21], [-0.125, 0.02, side * 0.126]], 0.027, lacquer);
      hood.cord([[0.13, 0.232, side * 0.104], [0.019, 0.297, side * 0.08],
        [-0.16, 0.266, side * 0.088], [-0.197, 0.192, side * 0.081]], 0.012, ink);
      hood.oval(ink, 0.01, 0.088, 0.227 * side, 0.087, 0.097, 0.04);
    }
    hood.add(new THREE.BoxGeometry(0.05, 0.032, 0.124), red, -0.044, 0.304, 0);
    fit('Head', hood.mesh('isolation_hood', metal));
    const lens = new THREE.Mesh(disc(0.049, 0.015), light);
    lens.name = 'infected_lens';
    fit('Head', lens, 0.269, 0.107, -0.087);
    const coat = model.getObjectByName('research_coat');
    if (coat) {
      const patches = new Pieces();
      for (const side of [-1, 1]) {
        patches.cord([[0.324, 0.186, 0.154 * side], [0.34, -0.041, 0.15 * side],
          [0.37, -0.26, 0.142 * side], [0.4, -0.544, 0.157 * side]], 0.013, oxide);
        patches.add(new THREE.BoxGeometry(0.012, 0.141, 0.097), lacquer, 0.323, -0.184, 0.25 * side);
        patches.add(new THREE.BoxGeometry(0.016, 0.033, 0.09), red, 0.33, -0.142, 0.25 * side);
        for (let i = 0; i < 3; i++)
          patches.add(new THREE.BoxGeometry(0.016, 0.009, 0.068), boneWhite, 0.33, -0.181 - i * 0.02, 0.25 * side);
      }
      coat.add(patches.mesh('department_badges', metal));
    }
    return;
  }

  // A bronze-faced containment suit. The swept brows and side flanges echo
  // a taotie relief, with the reactor preserved as a separate animated node.
  const mask = new Pieces();
  mask.add(contourHull([
    [-0.36, 0.24, 0.23, 0.15], [-0.17, 0.458, 0.391, 0.081],
    [0.159, 0.469, 0.39, 0.039], [0.291, 0.383, 0.31, 0.028],
    [0.334, 0, 0, 0.024],
  ], 12), lacquer);
  mask.add(plate([[-0.295, 0.241], [0, 0.316], [0.295, 0.241], [0.342, 0.013],
    [0.173, -0.322], [0, -0.413], [-0.173, -0.322], [-0.342, 0.013]], 0.116).rotateY(Math.PI / 2),
    oxide, 0.521);
  mask.add(plate([[-0.294, 0.18], [0, 0.093], [0.294, 0.18], [0.209, 0.025],
    [0, -0.041], [-0.209, 0.025]], 0.045).rotateY(Math.PI / 2), ink, 0.588);
  for (const s of [-1, 1]) {
    mask.cord([[0.621, 0.139, 0], [0.586, 0.22, 0.299 * s],
      [0.348, 0.283, 0.45 * s], [0.176, 0.389, 0.414 * s]], 0.039, brass);
    mask.cord([[0.58, -0.07, 0.236 * s], [0.499, -0.113, 0.32 * s],
      [0.241, -0.07, 0.46 * s], [-0.137, 0.024, 0.39 * s]], 0.054, ink);
    mask.oval(brass, 0.593, -0.061, s * 0.226, 0.029, 0.048, 0.038);
    mask.add(new THREE.ConeGeometry(0.065, 0.237, 6).rotateX(s * 0.25), boneWhite, 0.602, -0.211, s * 0.206);
  }
  for (let i = -2; i <= 2; i++) {
    mask.add(new THREE.BoxGeometry(0.049, 0.159 + 0.049 * (2 - Math.abs(i)), 0.034), ink,
      0.59, -0.169, i * 0.063);
  }
  mask.cord([[-0.35, 0.176, 0], [-0.045, 0.338, 0], [0.291, 0.317, 0], [0.576, 0.293, 0]], 0.036, brass);
  fit('Head', mask.mesh('containment_mask', metal));
  const slit = plate([[-0.245, 0.137], [0, 0.071], [0.245, 0.137], [0.168, 0.076],
    [0, 0.02], [-0.168, 0.076]], 0.012).rotateY(Math.PI / 2);
  fit('Head', new THREE.Mesh(slit, light), 0.618);

  const armor = new Pieces();
  armor.add(contourHull([
    [-0.54, 0.533, 0.594, 0.023], [-0.392, 0.641, 0.66, 0.048],
    [0.047, 0.674, 0.627, 0.03], [0.231, 0.602, 0.598, 0],
    [0.309, 0.321, 0.351, 0],
  ], 14), lacquer);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      armor.cord([[0.66, -0.141 - i * 0.126, 0.142 * s], [0.56, -0.08 - i * 0.13, 0.37 * s],
        [0.282, 0.057 - i * 0.14, 0.579 * s], [-0.176, -0.124 * i, 0.615 * s]], 0.035,
        i === 0 ? brass : oxide);
    }
    armor.add(new THREE.CylinderGeometry(0.139, 0.139, 0.92, 10), oxide, -0.511, 0.149, s * 0.296);
    for (const h of [-0.19, 0.405, 0.61])
      armor.add(new THREE.CylinderGeometry(0.151, 0.151, 0.075, 10), brass, -0.51, h, s * 0.296);
    const shoulder = new Pieces();
    for (let i = 0; i < 3; i++) {
      const radius = 0.356 - 0.029 * i;
      const z = (0.128 + 0.071 * i) * s;
      shoulder.add(new THREE.CylinderGeometry(radius * 0.76, radius, 0.166, 9)
        .rotateX(-s * 0.35), i === 0 ? oxide : lacquer, 0, 0.184 - i * 0.126, z);
      shoulder.add(new THREE.CylinderGeometry(radius, radius, 0.024, 9)
        .rotateX(-s * 0.35), brass, 0, 0.11 - i * 0.126, z + s * 0.023);
    }
    shoulder.add(new THREE.CylinderGeometry(0.09, 0.18, 0.081, 8), ink, 0, 0.269, s * 0.116);
    shoulder.oval(red, 0, 0.31, 0.116 * s, 0.094, 0.041, 0.094);
    fit(s < 0 ? 'UpperArmL' : 'UpperArmR', shoulder.mesh('lamellar_shoulder', metal));
  }
  for (const side of [-1, 1]) {
    const cuff = new Pieces();
    for (let i = 0; i < 3; i++) {
      const radius = i === 1 ? 0.164 : 0.18;
      cuff.add(new THREE.CylinderGeometry(radius, radius, i === 1 ? 0.165 : 0.035, 10)
        .rotateX(side * -0.59), i === 1 ? lacquer : brass, 0.058, -0.136 - i * 0.087, side * (0.093 + i * 0.055));
    }
    fit(side < 0 ? 'LowerArmL' : 'LowerArmR', cuff.mesh('restraint', metal));
  }
  armor.add(disc(0.241, 0.165), ink, 0.67, -0.192);
  armor.add(ring(0.209, 0.027), brass, 0.752, -0.192);
  armor.add(ring(0.161, 0.019), oxide, 0.767, -0.192);
  fit('Torso', armor.mesh('containment_breastplate', metal));
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.131, 14, 9), light);
  core.name = 'weakspot';
  fit('Torso', core, 0.738, -0.192);
}
