import * as THREE from 'three';
import { batchDetails, contourHull, detail, plate, tube } from './craft';
import { enableShadows } from './materials';
import { finishMaterial } from './surfaceFinish';

const turn = Math.PI * 2;
type Point = [number, number, number];

function fabric(bride: boolean) {
  // One repeat per gore. A plum blossom, falling petals and a ruyi cloud
  // border follow the pleats and the cut of the sleeves, even at the hem.
  const w = 96, h = 192;
  const pixels = new Uint8Array(w * h * 4);
  const ground = new THREE.Color(bride ? 0xb31221 : 0xdbc99e);
  const edge = new THREE.Color(bride ? 0x500c20 : 0x303039);
  const thread = new THREE.Color(bride ? 0xffc66b : 0xa1261d);
  const pigment = new THREE.Color();
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      const u = (col + 0.5) / w, v = (row + 0.5) / h;
      const hem = v - 0.033 * Math.cos(u * turn) - 0.012 * Math.cos(u * 3 * turn);
      const x = u - 0.5, y = (v - 0.71) * 2;
      const rad = Math.hypot(x, y);
      const petal = 0.155 + 0.052 * Math.cos(5 * Math.atan2(y, x));
      const diamond = Math.abs(x) + Math.abs((v - 0.37) * 2);
      const trim = hem > 0.87 || v < 0.085;
      pigment.copy(trim ? edge : ground);
      if (!trim) {
        pigment.multiplyScalar((0.74 + 0.26 * v) * (0.98 + 0.08 * Math.cos(4 * turn * u)));
        if (rad < petal) pigment.lerp(thread, 0.28);
      }
      if (Math.abs(hem - 0.87) < 0.009 || Math.abs(hem - 0.836) < 0.004 ||
          v > 0.967 || Math.abs(v - 0.085) < 0.012 ||
          Math.abs(rad - petal) < 0.015 || rad < 0.042 ||
          Math.abs(diamond - 0.16) < 0.016 || diamond < 0.042 ||
          (Math.abs(x) < 0.012 && v < 0.56 && v > 0.45)) {
        pigment.copy(thread);
      }
      pigment.convertLinearToSRGB();
      const i = (row * w + col) * 4;
      pixels[i] = pigment.r * 255;
      pixels[i + 1] = pigment.g * 255;
      pixels[i + 2] = pigment.b * 255;
      pixels[i + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(pixels, w, h);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({
    map, side: THREE.DoubleSide, roughness: bride ? 0.62 : 0.92,
    emissive: bride ? 0x350408 : 0x181610,
  });
  finishMaterial(mat, bride ? 'cloth' : 'paper');
  return mat;
}

/** A two-sided textile surface. Coordinates run left to right and neck to hem. */
function drape(cols: number, rows: number, repeats: number, sample: (u: number, v: number) => Point) {
  const geo = new THREE.PlaneGeometry(1, 1, cols, rows);
  const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i), v = 1 - uv.getY(i);
    pos.setXYZ(i, ...sample(u, v));
    uv.setXY(i, u * repeats + (repeats > 1 ? 0.5 : 0), v);
  }
  geo.computeVertexNormals();
  return geo;
}

function phoenixCrown(head: THREE.Group, gold: THREE.Material, light: THREE.Material, red: THREE.Material) {
  const fillet = detail(head, new THREE.TorusGeometry(0.208, 0.022, 6, 32), gold, 0, 0.15, 0);
  fillet.rotation.x = Math.PI / 2;
  const crest = detail(head, new THREE.SphereGeometry(0.105, 12, 8), red, 0, 0.225, 0);
  crest.scale.y = 1.22;
  for (const side of [-1, 1]) {
    // The raised tips and descending strands stay visible from the field camera.
    for (let i = 0; i < 4; i++) {
      const quill = plate([
        [0, 0], [0.02, 0.15], [0.066, 0.25], [0.05, 0.33],
        [0.013, 0.27], [-0.03, 0.22], [-0.043, 0.105],
      ], 0.012);
      quill.rotateY(side * Math.PI / 2);
      quill.rotateX(side * (0.48 + i * 0.29));
      detail(head, quill, gold, 0.06 - 0.048 * i, 0.12, side * (0.08 + i * 0.045));
      const z = side * (0.24 + i * 0.061), bottom = -0.25 + i * 0.042;
      const x = 0.1 - 0.055 * i;
      detail(head, new THREE.CylinderGeometry(0.006, 0.006, 0.22 - bottom, 5),
        gold, x, (0.22 + bottom) / 2, z);
      for (let j = 0; j < 3; j++) {
        detail(head, new THREE.OctahedronGeometry(j === 0 ? 0.027 : 0.019),
          j === 0 ? light : gold, x, bottom + j * 0.045, z).scale.y = 1.5;
      }
    }
    tube(head, [[0.15, 0.17, 0], [0.12, 0.136, 0.19 * side],
      [0, 0.21, 0.39 * side], [-0.1, 0.37, 0.49 * side]], 0.017, gold);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * turn / 8;
    const petal = detail(head, new THREE.SphereGeometry(0.038, 6, 4),
      gold, 0.185, 0.195 + Math.cos(a) * 0.065, Math.sin(a) * 0.065);
    petal.scale.y = 1.6;
    petal.rotation.x = a;
  }
  detail(head, new THREE.OctahedronGeometry(0.05), light, 0.214, 0.195, 0);
}

function paperFace(head: THREE.Group, ink: THREE.Material, red: THREE.Material, gold: THREE.Material) {
  const mask = new THREE.MeshStandardMaterial({ color: 0xeadbbd, roughness: 0.94 });
  detail(head, contourHull([[-0.195, 0, 0, 0.056], [-0.16, 0.091, 0.083, 0.041],
    [-0.055, 0.155, 0.156, 0.014], [0.1, 0.157, 0.169, 0],
    [0.17, 0.11, 0.12, 0], [0.19, 0, 0, 0]], 18), mask, 0, 0, 0);
  detail(head, contourHull([[0.075, 0, 0, 0], [0.086, 0.181, 0.204, 0],
    [0.121, 0.172, 0.187, 0], [0.24, 0.132, 0.14, -0.034],
    [0.31, 0.074, 0.105, -0.04], [0.31, 0, 0, -0.04]], 10), ink, 0, 0, 0);
  const band = detail(head, new THREE.TorusGeometry(0.174, 0.013, 5, 16), red, 0, 0.12, 0);
  band.rotation.x = Math.PI / 2;
  band.scale.y = 1.09;
  detail(head, new THREE.OctahedronGeometry(0.048), red, -0.04, 0.33, 0);
  for (const side of [-1, 1]) {
    const eye = plate([[-0.047, 0], [-0.018, 0.014], [0.023, 0.008], [0.054, 0.025],
      [0.031, -0.007], [-0.015, -0.012]], 0.004);
    eye.scale(-side, 1, 1);
    eye.rotateY(Math.PI / 2 - 0.42 * side);
    detail(head, eye, ink, 0.145, 0.013, side * 0.068);
    const cheek = detail(head, new THREE.SphereGeometry(0.037, 10, 6), red, 0.132, -0.052, side * 0.1);
    cheek.scale.x = 0.22;
    cheek.rotation.y = -side * 0.57;
    const fin = plate([[-0.07, 0], [0.08, 0.07], [0.27, 0.17], [0.22, 0.04], [0.08, -0.03]], 0.019);
    fin.rotateY(-side * Math.PI / 2);
    detail(head, fin, ink, -0.05, 0.13, side * 0.125);
  }
  detail(head, new THREE.SphereGeometry(0.021, 8, 5), red, 0.148, -0.124, 0).scale.y = 0.53;
  // Folded yellow charm with linked cinnabar seal strokes.
  detail(head, new THREE.BoxGeometry(0.008, 0.252, 0.087), gold, 0.182, 0.092, 0);
  for (let i = 0; i < 5; i++) {
    const bar = detail(head, new THREE.BoxGeometry(0.008, 0.009, 0.052 - i * 0.004),
      red, 0.188, 0.18 - i * 0.035, 0);
    bar.rotation.x = i === 0 ? 0 : i % 2 ? 0.56 : -0.45;
  }
  detail(head, new THREE.BoxGeometry(0.008, 0.18, 0.008), red, 0.189, 0.1, 0);
}

export function buildManorSpirit(group: THREE.Group, bride: boolean) {
  const body = new THREE.Group(), head = new THREE.Group(), orbiters = new THREE.Group();
  const dress = fabric(bride);
  const ink = new THREE.MeshStandardMaterial({ color: bride ? 0x450f20 : 0x222024, roughness: 0.81, side: THREE.DoubleSide });
  const red = new THREE.MeshStandardMaterial({ color: 0xa50f1b, emissive: 0x360309, roughness: 0.67, side: THREE.DoubleSide });
  const gold = new THREE.MeshStandardMaterial({
    color: bride ? 0xe7a843 : 0xffd07a, emissive: 0x462007,
    metalness: bride ? 0.58 : 0.03, roughness: 0.42, side: THREE.DoubleSide,
  });
  const light = new THREE.MeshBasicMaterial({ color: bride ? 0xffba63 : 0x93e2c8, toneMapped: false });
  const waist = bride ? 1.15 : 0.93, shoulder = bride ? 1.57 : 1.24;
  group.add(body);
  body.add(head, orbiters);
  head.position.y = shoulder + (bride ? 0.325 : 0.232);
  const folds = bride ? 12 : 8;

  // An overlapping pleated train, swept backwards rather than a straight cone.
  const skirt = drape(folds * 6, 14, folds, (u, v) => {
    const a = turn * u;
    const fold = Math.cos(a * folds);
    const sweep = Math.pow(v, 2.7);
    const r = (0.177 + (bride ? 0.39 : 0.22) * (0.46 * v + 0.54 * sweep))
      * (1 + (bride ? 0.083 : 0.12) * fold * (0.35 + 0.65 * v));
    return [Math.cos(a) * r - sweep * (bride ? 0.22 : 0.12),
      waist + 0.06 - v * (waist - 0.06) + Math.pow(v, 6) * 0.038 * fold,
      Math.sin(a) * r * 1.11];
  });
  detail(body, skirt, dress, 0, 0, 0);
  detail(body, contourHull([[waist - 0.038, 0.167, 0.175, 0], [waist, 0.166, 0.177, 0],
    [shoulder - 0.07, 0.196, 0.249, 0], [shoulder + 0.055, 0.155, 0.185, 0],
    [shoulder + 0.15, 0.104, 0.107, 0]], 16), bride ? ink : dress, 0, 0, 0);
  for (const [height, radius, mat] of [[0, 0.042, red], [0.035, 0.01, gold], [-0.035, 0.008, gold]] as const) {
    const band = detail(body, new THREE.TorusGeometry(0.192, radius, 5, 24), mat, 0, waist + height, 0);
    band.rotation.x = Math.PI / 2;
    band.scale.y = 1.04;
  }
  detail(body, new THREE.OctahedronGeometry(0.064), gold, 0.237, waist, 0);
  const sash = drape(6, 14, 1, (u, v) => [
    0.225 + 0.047 * v + (bride ? 0.065 : 0.044) * v * v + 0.009 * Math.cos(u * 4 * turn),
    waist - v * (bride ? 0.69 : 0.48) + 0.08 * Math.abs(u - 0.5) * v,
    (u - 0.5) * (0.12 + 0.08 * v),
  ]);
  detail(body, sash, dress, 0, 0, 0);
  const cape = drape(64, 8, 8, (u, v) => {
    const a = turn * u;
    const r = 0.116 + 0.335 * Math.sin(v * 1.37);
    return [Math.cos(a) * r * 0.73, shoulder + 0.143 - v * 0.25
      - Math.pow(v, 4) * (0.034 + 0.061 * Math.cos(a * 8)), Math.sin(a) * r];
  });
  detail(body, cape, dress, 0, 0, 0);
  if (bride) {
    // Square silk kerchief, closed over the crown with weighted corners.
    const veil = drape(48, 12, 4, (u, v) => {
      const a = u * turn;
      const radius = (0.204 + v * 0.074 + Math.cos(16 * a) * (0.007 + 0.012 * v))
        * Math.min(1, v * 5.4) * (1 - 0.082 * Math.cos(4 * a));
      return [Math.cos(a) * radius - 0.035 * v, 0.237 - v * 0.519
        + Math.pow(v, 5) * (0.076 * Math.cos(4 * a) + 0.07 * Math.cos(a)),
        Math.sin(a) * radius];
    });
    detail(head, veil, dress, 0, 0, 0);
    phoenixCrown(head, gold, light, red);
  } else paperFace(head, ink, red, gold);

  const trains: THREE.Group[] = [];
  function sleeve(side: number) {
    const arm = new THREE.Group();
    arm.position.set(0, shoulder - 0.031, side * 0.245);
    body.add(arm);
    // The cuff and trailing silk share one moving shoulder joint.
    const bell = drape(24, 9, 4, (u, v) => {
      const a = turn * u;
      const r = (0.099 + v * v * 0.063) * (1 + 0.08 * Math.cos(a * 6));
      return [v * 0.442, Math.sin(a) * r * 1.23 - v * 0.16,
        side * v * 0.206 + Math.cos(a) * r];
    });
    detail(arm, bell, dress, 0, 0, 0);
    const hollow = detail(arm, new THREE.CircleGeometry(0.144, 16), ink, 0.414, -0.152, side * 0.193);
    hollow.rotation.y = Math.PI / 2;
    hollow.scale.y = 1.22;
    // Forearms emerge inside the lining, with the fingertips turned down.
    const palm = detail(arm, new THREE.SphereGeometry(0.069, 10, 6), ink, 0.476, -0.175, side * 0.2);
    palm.scale.set(1.36, 0.62, 1);
    for (let i = -2; i <= 2; i++) {
      const reach = 0.657 - Math.abs(i) * 0.031;
      const z = side * 0.2 + i * 0.026;
      tube(arm, [[0.5, -0.17, z], [reach - 0.025, -0.197, z], [reach, -0.268, z]],
        0.012, ink);
      detail(arm, new THREE.ConeGeometry(0.012, 0.046, 5), red, reach, -0.283, z).rotation.z = Math.PI;
    }
    const tail = drape(10, 16, 1, (u, v) => {
      const w = (u - 0.5) * (0.21 + 0.08 * v);
      return [0.437 + 0.024 * Math.sin(turn * u * 3) - 0.18 * v * v,
        -0.26 - v * (bride ? 0.79 : 0.43) + 0.058 * Math.cos(turn * u) * v * v,
        side * (0.202 + 0.114 * Math.sin(v * 3.1)) + w];
    });
    detail(arm, tail, dress, 0, 0, 0);
    batchDetails(arm);
    if (bride) {
      const train = new THREE.Group();
      train.position.set(-0.07, shoulder + 0.045, side * 0.18);
      body.add(train);
      const ribbon = drape(10, 22, 1, (u, v) => {
        const w = (u - 0.5) * (0.17 + v * 0.17);
        return [-1.22 * v + w * 0.32,
          -1.21 * v + 0.13 * Math.sin(turn * v) + w * 0.68 + 0.03 * Math.sin(turn * 3 * u),
          side * (0.47 * Math.sin(v * 3.9) + v * 0.33) + w];
      });
      detail(train, ribbon, dress, 0, 0, 0);
      trains.push(train);
    }
    return arm;
  }
  const leftArm = sleeve(-1), rightArm = sleeve(1);
  orbiters.position.y = bride ? 1.04 : 0.51;
  for (let i = 0; i < 3; i++) {
    const a = (i * turn) / 3, radius = bride ? 1.01 : 0.57;
    const x = Math.cos(a) * radius, y = Math.sin(a) * 0.22, z = Math.sin(a) * radius;
    if (bride) {
      const silk = detail(orbiters, new THREE.SphereGeometry(0.078, 8, 6), red, x, y, z);
      silk.scale.y = 1.22;
      for (const dy of [-0.082, 0.082])
        detail(orbiters, new THREE.CylinderGeometry(0.043, 0.043, 0.031, 8), gold, x, y + dy, z);
      detail(orbiters, new THREE.CylinderGeometry(0.008, 0.019, 0.1, 5), light, x, y - 0.138, z);
    } else {
      detail(orbiters, new THREE.OctahedronGeometry(0.032), light, x, y, z).scale.y = 1.9;
    }
  }
  for (const part of [head, orbiters, body]) batchDetails(part);
  enableShadows(body);
  group.userData.enemyAnim = {
    kind: bride ? 'enemy_bride' : 'enemy_wraith', bodyRoot: body, leftArm, rightArm, head, orbiters, trains,
  };
}
