import * as THREE from 'three';
import { Pieces, type Point } from './jointParts';
import type { PlayerState } from '@/core/types';
import { bevelBox, contourHull } from './craft';
import { getSoftGlowTexture } from './materials';
import { finishMaterial } from './surfaceFinish';

const ink = 0x141e22,
  jade = 0x304440,
  slate = 0x58635b,
  lining = 0x283534;
const leather = 0x48372e,
  canvas = 0x685940,
  brass = 0xd19d5d,
  silk = 0xc92914;
const up = new THREE.Vector3(0, 1, 0);

function windsweptHead(material: THREE.Material) {
  const hair = 0x171c21,
    face = 0xc28a67;
  const p = new Pieces();
  p.add(
    contourHull([
      [-0.008, 0.052, 0.044, 0.023],
      [0.016, 0.085, 0.069, 0.013],
      [0.063, 0.106, 0.089, 0.003],
      [0.116, 0.107, 0.095, 0],
      [0.181, 0.102, 0.089, -0.003],
      [0.217, 0.05, 0.064, -0.011],
    ]),
    face
  );
  for (const s of [-1, 1]) {
    p.oval(face, -0.014, 0.075, s * 0.088, 0.026, 0.037, 0.014);
    p.oval(ink, 0.099, 0.1, s * 0.034, 0.005, 0.007, 0.015);
    p.cord(
      [
        [0.108, 0.111, s * 0.014],
        [0.096, 0.12, s * 0.047],
        [0.083, 0.12, s * 0.061],
      ],
      0.006,
      hair
    );
    p.cord(
      [
        [0.105, 0.096, s * 0.015],
        [0.101, 0.102, s * 0.043],
        [0.088, 0.104, s * 0.058],
      ],
      0.003,
      hair
    );
  }
  p.add(
    contourHull(
      [
        [0.063, 0.012, 0.016, 0.104],
        [0.07, 0.017, 0.012, 0.106],
        [0.112, 0.007, 0.005, 0.102],
      ],
      6
    ),
    0xb97756
  );
  p.oval(0x6d4539, 0.105, 0.042, 0, 0.004, 0.003, 0.021);
  p.oval(hair, -0.021, 0.154, 0, 0.122, 0.109, 0.114);
  p.oval(hair, -0.061, 0.093, 0, 0.079, 0.093, 0.104);

  // Swept locks taper along curved arcs, with a longer fringe at the temples.
  for (let i = 0; i < 24; i++) {
    const angle = (i * Math.PI) / 12;
    const front = Math.pow(Math.max(0, Math.cos(angle)), 2);
    const length = 0.026 * Math.sin(i * 5.7) + front * 0.123;
    const curve = contourHull(
      [
        [0.028 + length, 0.002, 0.001, 0.14 + 0.026 * Math.sin(i * 7)],
        [0.089 + length * 0.55, 0.015, 0.026, 0.112],
        [0.139 + length * 0.25, 0.025, 0.041, 0.102],
        [0.205, 0.022, 0.043, 0.088],
        [0.249, 0.022, 0.051, 0.042],
        [0.266 + 0.009 * Math.cos(i * 4), 0.01, 0.018, -0.02],
      ],
      7
    );
    const coords = curve.getAttribute('position');
    for (let j = 0; j < coords.count; j++)
      coords.setZ(j, coords.getZ(j) + (0.21 - coords.getY(j)) * (0.31 + Math.sin(i) * 0.26));
    curve.computeVertexNormals();
    p.add(curve.rotateY(angle), i % 4 === 0 ? 0x2d3538 : i % 3 === 0 ? 0x20292e : hair, -0.012, 0, 0);
  }
  for (let i = 0; i < 4; i++) {
    const s = i / 3;
    p.cord(
      [
        [-0.055, 0.235, s * 0.04],
        [-0.116, 0.229 + 0.019 * s, 0.055 - s * 0.073],
        [-0.175, 0.245 - s * 0.065, 0.098 - s * 0.102],
      ],
      0.003,
      hair
    );
    p.cord(
      [
        [-0.093, 0.19, s * 0.069],
        [-0.143, 0.155, 0.06 - s * 0.107],
        [-0.19, 0.162 - s * 0.04, 0.061 - s * 0.078],
      ],
      0.003,
      hair
    );
  }
  return p.mesh('windswept_head', material);
}

function coatAndPack(material: THREE.Material, rival: boolean) {
  const p = new Pieces();
  p.add(
    contourHull([
      [-0.365, 0.154, 0.204, -0.001],
      [-0.316, 0.162, 0.214, -0.01],
      [-0.225, 0.143, 0.181, -0.012],
      [-0.142, 0.165, 0.205, -0.005],
      [-0.027, 0.174, 0.222, 0.008],
      [0.079, 0.174, 0.236, 0.033],
      [0.139, 0.158, 0.235, 0.046],
      [0.194, 0.122, 0.16, 0.067],
      [0.219, 0.082, 0.104, 0.075],
    ]),
    rival ? 0x5d1620 : jade
  );
  p.add(
    contourHull([
      [0.147, 0.119, 0.152, 0.05],
      [0.194, 0.154, 0.169, 0.054],
      [0.25, 0.11, 0.115, 0.08],
      [0.31, 0.082, 0.077, 0.085],
    ]),
    ink
  );
  p.add(
    contourHull([
      [-0.233, 0.154, 0.199, -0.01],
      [-0.16, 0.167, 0.204, -0.009],
    ]),
    leather
  );
  p.add(bevelBox(0.036, 0.057, 0.085), brass, 0.158, -0.196, -0.032);
  p.add(new THREE.BoxGeometry(0.014, 0.034, 0.06), leather, 0.174, -0.196, -0.032);
  // Diagonal robe binding and three pairs of knotted fasteners.
  p.cord(
    [
      [0.151, 0.164, -0.087],
      [0.209, 0.093, -0.012],
      [0.182, 0.012, 0.063],
      [0.15, -0.131, 0.086],
    ],
    0.014,
    ink
  );
  p.cord(
    [
      [0.16, 0.164, -0.087],
      [0.221, 0.093, -0.012],
      [0.194, 0.012, 0.063],
      [0.162, -0.131, 0.086],
    ],
    0.003,
    brass
  );
  for (let i = 0; i < 3; i++) {
    const x = 0.211 - 0.022 * i,
      y = 0.077 - 0.075 * i,
      z = 0.001 + 0.038 * i;
    p.cord(
      [
        [x, y, z - 0.043],
        [x + 0.006, y, z],
        [x - 0.018, y + 0.01, z + 0.043],
      ],
      0.005,
      leather
    );
    p.oval(brass, x + 0.009, y, z, 0.008, 0.009, 0.009);
  }
  for (const side of [-1, 1]) {
    const backStrap: Point[] = rival
      ? [
          [-0.21, -0.039, 0.062 * side],
          [-0.19, 0.043, 0.101 * side],
          [-0.16, 0.095, 0.121 * side],
        ]
      : [[-0.21, 0.06, 0.12 * side]];
    p.cord(
      [
        ...backStrap,
        [-0.059, 0.168, 0.162 * side],
        [0.065, 0.18, 0.166 * side],
        [0.164, 0.069, 0.161 * side],
        [0.125, -0.09, 0.149 * side],
        [0.063, -0.191, 0.184 * side],
      ],
      0.024,
      leather
    );
    p.add(
      contourHull(
        [
          [0.065, 0.119, 0.11, 0],
          [0.131, 0.132, 0.115, 0],
          [0.157, 0.126, 0.108, 0],
          [0.201, 0.056, 0.052, 0],
        ],
        12
      ).rotateX(side * 0.32),
      rival ? 0x3b2125 : lining,
      0.044,
      0.006,
      0.154 * side
    );
    p.add(bevelBox(0.047, 0.034, 0.056).rotateZ(-0.17), brass, 0.162, 0.031, 0.16 * side);
    p.add(bevelBox(0.069, 0.112, 0.083).rotateX(0.06), leather, 0.086, -0.202, 0.192 * side);
    p.add(bevelBox(0.077, 0.043, 0.089), canvas, 0.086, -0.171, 0.192 * side);
  }
  if (rival) {
    // A compact lamellar corselet and a broad back medallion replace the travel pack.
    for (let j = 0; j < 4; j++) {
      const y = -0.149 + 0.063 * j;
      p.add(
        contourHull(
          [
            [y, 0.183, 0.22, 0.009],
            [y + 0.058, 0.168, 0.207, 0.011],
          ],
          14
        ),
        j % 2 === 0 ? 0x222027 : 0x302934
      );
      p.add(
        contourHull(
          [
            [y, 0.185, 0.222, 0.009],
            [y + 0.009, 0.185, 0.222, 0.009],
          ],
          14
        ),
        0xc18738
      );
    }
    p.add(new THREE.CylinderGeometry(0.12, 0.115, 0.042, 8).rotateZ(Math.PI / 2), ink, -0.18, -0.012, 0);
    p.add(new THREE.TorusGeometry(0.093, 0.009, 5, 8).rotateY(Math.PI / 2), brass, -0.203, -0.012, 0);
    p.add(new THREE.BoxGeometry(0.023, 0.099, 0.099).rotateX(Math.PI / 4), 0x9f2423, -0.21, -0.012, 0);
    p.add(new THREE.BoxGeometry(0.023, 0.044, 0.044).rotateX(Math.PI / 4), brass, -0.22, -0.012, 0);
    return p.mesh('wolf_corselet', material);
  }
  const coat = p.mesh('expedition_harness', material);
  const sack = new Pieces();
  sack.add(bevelBox(0.169, 0.348, 0.291), leather, -0.196, -0.025, 0);
  sack.add(
    contourHull([
      [-0.238, 0.035, 0.062, -0.207],
      [-0.223, 0.073, 0.14, -0.213],
      [-0.194, 0.098, 0.178, -0.211],
      [-0.069, 0.11, 0.181, -0.22],
      [0.039, 0.117, 0.163, -0.22],
      [0.124, 0.09, 0.149, -0.211],
      [0.172, 0.063, 0.101, -0.2],
      [0.174, 0.009, 0.03, -0.21],
    ]),
    canvas
  );
  sack.add(bevelBox(0.087, 0.157, 0.254).rotateZ(-0.075), 0x655639, -0.297, -0.103, 0);
  sack.add(
    contourHull([
      [0.004, 0.114, 0.168, -0.235],
      [0.052, 0.119, 0.18, -0.231],
      [0.12, 0.128, 0.173, -0.222],
      [0.165, 0.085, 0.156, -0.22],
      [0.182, 0.041, 0.091, -0.222],
      [0.187, 0.004, 0.009, -0.222],
    ]),
    0x827352
  );
  sack.cord(
    [
      [-0.225, 0.16, -0.062],
      [-0.224, 0.211, 0],
      [-0.216, 0.16, 0.061],
    ],
    0.011,
    leather
  );
  sack.cord(
    [
      [-0.325, -0.068, -0.124],
      [-0.351, -0.069, 0],
      [-0.325, -0.068, 0.124],
    ],
    0.012,
    leather
  );
  for (const s of [-1, 1]) {
    sack.add(bevelBox(0.131, 0.188, 0.091), 0x685438, -0.204, -0.087, 0.19 * s);
    sack.add(bevelBox(0.139, 0.06, 0.1).rotateX(s * 0.18), canvas, -0.206, -0.014, 0.19 * s);
    sack.cord(
      [
        [-0.234, 0.168, s * 0.095],
        [-0.315, 0.135, s * 0.094],
        [-0.339, 0.034, s * 0.089],
        [-0.347, -0.132, s * 0.097],
        [-0.312, -0.171, s * 0.096],
      ],
      0.013,
      leather
    );
    sack.add(bevelBox(0.033, 0.038, 0.043), brass, -0.337, 0.013, s * 0.092);
    sack.add(new THREE.BoxGeometry(0.008, 0.02, 0.025), leather, -0.352, 0.013, s * 0.092);
    sack.cord(
      [
        [-0.238, -0.098, 0.21 * s],
        [-0.27, -0.19, 0.176 * s],
        [-0.22, -0.306, 0.187 * s],
      ],
      0.01,
      leather
    );
  }
  // A brass eclipse clasp and a small, square vermilion seal.
  sack.add(new THREE.TorusGeometry(0.036, 0.005, 5, 20).rotateY(Math.PI / 2), brass, -0.356, 0.074, 0);
  sack.add(new THREE.BoxGeometry(0.012, 0.02, 0.02).rotateX(Math.PI / 4), brass, -0.357, 0.039, 0);
  sack.add(new THREE.BoxGeometry(0.009, 0.055, 0.042).rotateX(-0.18), silk, -0.346, -0.112, 0.04);
  sack.add(new THREE.BoxGeometry(0.01, 0.026, 0.015).rotateX(-0.18), brass, -0.349, -0.112, 0.04);
  coat.add(sack.mesh('field_pack', material));
  return coat;
}

function sleeve(material: THREE.Material, forearm: boolean, left: boolean, rival: boolean) {
  const p = new Pieces();
  if (!forearm) {
    p.add(
      contourHull(
        [
          [-0.086, 0.019, 0.017, 0],
          [-0.055, 0.085, 0.086, 0],
          [0.019, 0.1, 0.103, 0],
          [0.131, 0.092, 0.089, 0],
          [0.195, 0.078, 0.075, 0],
          [0.209, 0.09, 0.083, -0.007],
          [0.227, 0.075, 0.074, 0],
          [0.27, 0.09, 0.087, 0],
          [0.316, 0.071, 0.072, 0],
          [0.342, 0.046, 0.047, 0],
        ],
        12
      ),
      rival ? 0x651422 : jade
    );
    p.add(
      contourHull(
        [
          [-0.093, 0.006, 0.006, 0],
          [-0.059, 0.096, 0.092, 0],
          [0.026, 0.114, 0.109, 0],
          [0.064, 0.113, 0.116, 0],
        ],
        12
      ),
      rival ? 0x261b21 : lining
    );
    p.add(
      contourHull(
        [
          [0.052, 0.115, 0.116, 0],
          [0.061, 0.115, 0.116, 0],
        ],
        12
      ),
      slate
    );
    p.add(new THREE.CylinderGeometry(0.094, 0.093, 0.018, 12), leather, 0, 0.156, 0);
    if (rival) {
      for (let i = 0; i < (left ? 2 : 3); i++) {
        const r = (left ? 0.129 : 0.159) - i * 0.016,
          y = 0.009 + i * 0.061;
        p.add(
          contourHull(
            [
              [y - 0.071, 0.002, 0.002, 0],
              [y - 0.07, r * 0.75, r * 0.75, 0],
              [y, r, r, 0],
              [y + 0.025, r, r, 0],
            ],
            10
          ),
          0x271e25
        );
        p.add(
          contourHull(
            [
              [y + 0.018, r + 0.002, r + 0.002, 0],
              [y + 0.03, r + 0.002, r + 0.002, 0],
            ],
            10
          ),
          brass
        );
      }
    }
    return p.mesh('traveller_sleeve', material);
  }
  p.add(
    contourHull(
      [
        [-0.047, 0.041, 0.044, 0],
        [0.01, 0.079, 0.082, 0],
        [0.075, 0.095, 0.088, 0],
        [0.092, 0.083, 0.08, 0],
        [0.132, 0.09, 0.085, 0],
        [0.15, 0.067, 0.066, 0],
        [0.178, 0.08, 0.081, 0],
        [0.214, 0.065, 0.064, 0],
      ],
      12
    ),
    rival ? 0x372632 : jade
  );
  p.add(new THREE.CylinderGeometry(0.057, 0.069, 0.103, 12), leather, 0, 0.244, 0);
  for (const y of [0.203, 0.281]) p.add(new THREE.CylinderGeometry(0.066, 0.071, 0.018, 12), ink, 0, y, 0);
  p.add(new THREE.CylinderGeometry(0.073, 0.073, 0.056, 12), left ? brass : slate, 0, 0.243, 0);
  p.oval(ink, 0, 0.332, 0.002, 0.057, 0.074, 0.05);
  for (let i = -1; i <= 2; i++)
    p.oval(0x302b27, 0.022 * i - 0.009, 0.381, -0.012, 0.015, 0.045 - Math.abs(i) * 0.004, 0.029);
  p.oval(leather, 0.045, 0.344, 0.031, 0.022, 0.039, 0.025);
  return p.mesh('traveller_cuff', material);
}

function trousers(material: THREE.Material, boot: boolean, rival: boolean) {
  const p = new Pieces();
  if (!boot) {
    p.add(
      contourHull(
        [
          [-0.02, 0.067, 0.076, 0],
          [0.064, 0.103, 0.102, 0],
          [0.231, 0.09, 0.089, 0],
          [0.27, 0.094, 0.088, 0],
          [0.299, 0.076, 0.081, 0.007],
          [0.327, 0.09, 0.085, 0],
          [0.365, 0.08, 0.079, 0],
          [0.404, 0.083, 0.079, 0],
          [0.449, 0.047, 0.051, 0],
        ],
        12
      ),
      rival ? 0x2b2126 : lining
    );
  } else {
    p.add(
      contourHull(
        [
          [-0.036, 0.046, 0.044, 0],
          [0.008, 0.077, 0.074, 0],
          [0.059, 0.092, 0.088, 0],
          [0.089, 0.078, 0.075, 0],
          [0.112, 0.095, 0.091, 0],
          [0.158, 0.079, 0.075, 0],
          [0.321, 0.062, 0.064, 0],
          [0.4, 0.055, 0.052, 0],
        ],
        12
      ),
      ink
    );
    for (let i = 0; i < 3; i++) {
      const r = 0.087 - 0.006 * i;
      p.add(
        new THREE.CylinderGeometry(r - 0.002, r, 0.031, 12).rotateX(0.11 * (i % 2 ? 1 : -1)),
        rival ? (i === 1 ? 0x9c6d3a : 0x3e2628) : i === 1 ? leather : lining,
        0,
        0.149 + 0.071 * i,
        0
      );
    }
  }
  return p.mesh(boot ? 'boot_wraps' : 'travel_trousers', material);
}

function shoe(material: THREE.Material) {
  const p = new Pieces();
  p.add(
    contourHull(
      [
        [-0.043, 0.001, 0.002, 0.035],
        [-0.043, 0.115, 0.069, 0.043],
        [-0.035, 0.127, 0.074, 0.045],
        [-0.008, 0.124, 0.072, 0.046],
        [-0.003, 0.118, 0.07, 0.044],
        [0.012, 0.126, 0.073, 0.043],
        [0.046, 0.112, 0.067, 0.034],
        [0.077, 0.079, 0.066, 0.011],
        [0.125, 0.069, 0.062, 0],
      ],
      14
    ),
    ink
  );
  p.add(
    contourHull(
      [
        [0.08, 0.086, 0.07, 0.01],
        [0.11, 0.079, 0.073, 0.007],
      ],
      12
    ),
    leather
  );
  for (let i = 0; i < 3; i++)
    p.cord(
      [
        [0.056 + i * 0.018, 0.075 - i * 0.008, -0.045],
        [0.071 + i * 0.018, 0.085 - i * 0.008, 0],
        [0.056 + i * 0.018, 0.075 - i * 0.008, 0.045],
      ],
      0.005,
      0x574739
    );
  return p.mesh('traveller_boot', material);
}

/** Slit and pleated coat tails. Only their hem moves, the waist seam always stays pinned. */
function coatTails(material: THREE.Material, rival: boolean) {
  const geo = new THREE.PlaneGeometry(1, 1, 56, 10);
  const pos = geo.getAttribute('position'),
    uv = geo.getAttribute('uv');
  const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const tint = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = 1 - uv.getY(i),
      a = 0.42 + 0.54 * t + (Math.PI - 0.42 - 0.54 * t) * 2 * uv.getX(i);
    const fold = Math.cos(12 * a + t) * 0.024 * t,
      tear = Math.max(0, Math.sin(a * 31) * Math.cos(a * 13));
    const split = Math.pow(Math.max(0, -Math.cos(a)), 65);
    const distress = rival ? 0.032 : 0.113;
    const seam = uv.getX(i) === 0 || uv.getX(i) === 1;
    const edge = seam || t > 0.95;
    tint.setHex(
      rival
        ? edge
          ? 0xb67f4d
          : t > 0.82
            ? 0x251a20
            : 0x701522
        : seam
          ? 0x9e8655
          : t > 0.95
            ? 0x887450
            : t > 0.89
              ? 0x433d31
              : jade
    );
    tint.multiplyScalar(0.87 + fold * 8 + Math.cos(a * 7) * 0.13);
    colors.setXYZ(i, tint.r, tint.g, tint.b);
    pos.setXYZ(
      i,
      (0.175 + 0.129 * t + fold) * Math.cos(a) - 0.093 * t * t,
      0.204 - (rival ? 0.482 : 0.615) * t + Math.pow(t, 5) * (0.046 * Math.sin(a * 3) + distress * tear + 0.12 * split),
      (0.223 + 0.13 * t + fold) * Math.sin(a)
    );
  }
  geo.setAttribute('color', colors);
  geo.computeVertexNormals();
  const rest = new Float32Array(pos.array);
  if (pos instanceof THREE.BufferAttribute) pos.setUsage(THREE.DynamicDrawUsage);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'tailored_coat_shell';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  function update(time: number, speed: number, hub: boolean) {
    for (let i = 0; i < pos.count; i++) {
      const t = 1 - uv.getY(i),
        wind = t * t,
        wave = time * 2.55 - 3 * t + uv.getX(i) * 4;
      pos.setXYZ(
        i,
        rest[i * 3]! - wind * (0.055 + 0.21 * speed + 0.029 * Math.cos(wave)),
        rest[i * 3 + 1]! + wind * (0.116 * speed + 0.025 * Math.sin(wave)),
        rest[i * 3 + 2]! + wind * ((hub ? 0.231 : 0.04) + 0.049 * Math.sin(wave))
      );
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return { mesh, update };
}

/** Retarget only the translation tracks that define the proportions of the shipped Matt rig.
 * Keep source clips untouched so successive actors use the same rest pose. */
export function travellerMotion(clip: THREE.AnimationClip) {
  const tracks = clip.tracks.map((track) => {
    if (
      !/^(Body|Foot[LR]|UpperLeg[LR]|UpperArm[LR]|LowerArm[LR]|(Pinky|Thumb|Index|Middle)1[LR])\.position$/.test(
        track.name
      )
    )
      return track;
    const copy = track.clone();
    const data = copy.values;
    for (let i = 0; i < data.length; i += 3) {
      if (track.name === 'Body.position') data[i + 1] = data[i + 1]! * 1.45;
      else if (/^(Foot|UpperLeg)/.test(track.name)) data[i] = data[i]! * 0.68;
      else if (track.name.startsWith('UpperArm')) data[i + 1] = data[i + 1]! * 0.79;
      else if (track.name.startsWith('LowerArm')) data[i + 1] = data[i + 1]! * 0.91;
      else data[i + 1] = data[i + 1]! * 0.65;
    }
    return copy;
  });
  return new THREE.AnimationClip(clip.name, clip.duration, tracks, clip.blendMode);
}

export function createTraveller(root: THREE.Group, model: THREE.Object3D, rival: boolean) {
  const bone = (name: string) => model.getObjectByName(name)!;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.89, side: THREE.DoubleSide });
  // Brush-like breaks along seams. The cloth finish supplies object-space grain and patina.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float fray = finishNoise(vSurfacePoint*vec3(63.0,14.0,49.0));
      float edge = pow(max(0.0,1.0 - abs(dot(normal,normalize(vViewPosition)))), 3.0);
      outgoingLight *= .78 + .37*patina + .12*grain + .14*smoothstep(.54,.66,fray);
      outgoingLight += edge*vec3(.022,.022,.017)*(.5+fray);
      #include <opaque_fragment>
    `
    );
  };
  finishMaterial(mat, 'cloth');
  const bind = (name: string, part: THREE.Object3D) => {
    const target = bone(name);
    target.getWorldPosition(part.position);
    root.add(part);
    target.attach(part);
  };
  // Keep the authored armature and animation tracks. Replace the chibi surface with
  // fitted articulated layers, with a separate boot pivot for each planted foot.
  model.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) o.visible = false;
  });
  if (!rival) {
    const ember = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.91,
      side: THREE.DoubleSide,
      emissive: 0x350300,
    });
    bind('Head', windsweptHead(mat));
    const collar = new Pieces();
    for (let i = 0; i < 3; i++) {
      const fold = new THREE.TorusGeometry(0.118 + i * 0.016, 0.035, 7, 28)
        .scale(0.97, 1.06, 1.25)
        .rotateX(Math.PI / 2);
      const pos = fold.getAttribute('position');
      for (let j = 0; j < pos.count; j++) {
        const a = Math.atan2(pos.getZ(j), pos.getX(j));
        const crease = Math.cos(4 * a + i) * 0.006 + Math.sin(7 * a - i) * 0.004;
        pos.setXYZ(j, pos.getX(j) + crease, pos.getY(j) + crease - 0.012 * Math.cos(a + i), pos.getZ(j));
      }
      fold.computeVertexNormals();
      collar.add(
        fold.rotateZ(-0.05 - i * 0.056).rotateX(0.131 * (-1) ** i),
        [silk, 0x891707, 0xb82109][i]!,
        -0.017,
        -0.013 - i * 0.033,
        0
      );
    }
    collar.oval(0x98210d, -0.166, -0.033, 0.006, 0.057, 0.061, 0.086);
    const wrap = collar.mesh('crimson_wrap', ember);
    const anchor = new THREE.Object3D();
    anchor.name = 'scarf_anchor';
    anchor.position.set(-0.177, -0.037, 0.007);
    wrap.add(anchor);
    bind('Head', wrap);
  }
  bind('Torso', coatAndPack(mat, rival));
  const tails = coatTails(mat, rival);
  bind('Hips', tails.mesh);

  const light = new THREE.Mesh(
    new THREE.CylinderGeometry(0.076, 0.076, 0.033, 16),
    new THREE.MeshStandardMaterial({
      color: rival ? 0x903636 : 0xffbc50,
      emissive: rival ? 0xb01417 : 0xff6307,
      emissiveIntensity: 2.25,
    })
  );
  light.name = 'main_god_watch';
  if (!rival && typeof document !== 'undefined') {
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getSoftGlowTexture(),
        color: 0xff790d,
        opacity: 0.8,
        depthWrite: false,
        transparent: true,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    glow.scale.setScalar(0.31);
    glow.position.z = 0.072;
    light.add(glow);
  }
  const legs: Array<{
    thigh: THREE.Mesh;
    shin: THREE.Mesh;
    hip: THREE.Object3D;
    knee: THREE.Object3D;
    foot: THREE.Object3D;
  }> = [];
  const arms: Array<{ upper: THREE.Object3D; lower: THREE.Object3D; sign: number }> = [];
  for (const side of ['L', 'R']) {
    const upper = bone('UpperArm' + side),
      lower = bone('LowerArm' + side);
    const length = 1 / upper.getWorldScale(new THREE.Vector3()).x;
    const coat = sleeve(mat, false, side === 'L', rival),
      cuff = sleeve(mat, true, side === 'L', rival);
    coat.scale.setScalar(length);
    cuff.scale.setScalar(length);
    upper.add(coat);
    lower.add(cuff);
    if (side === 'L') {
      cuff.add(light);
      light.position.y = 0.246;
    }
    arms.push({ upper, lower, sign: side === 'L' ? -1 : 1 });
    const thigh = trousers(mat, false, rival),
      shin = trousers(mat, true, rival);
    root.add(thigh, shin);
    bind('Foot' + side, shoe(mat));
    legs.push({ thigh, shin, hip: bone('UpperLeg' + side), knee: bone('LowerLeg' + side), foot: bone('Foot' + side) });
  }

  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3();
  const direction = new THREE.Vector3(),
    worldToActor = new THREE.Matrix4();
  const rotation = new THREE.Quaternion(),
    basis = new THREE.Quaternion(),
    pose = new THREE.Quaternion();
  function span(part: THREE.Mesh, start: THREE.Vector3, end: THREE.Vector3) {
    part.position.copy(start);
    direction.subVectors(end, start);
    part.scale.y = direction.length() / 0.4;
    part.quaternion.setFromUnitVectors(up, direction.normalize());
  }
  function relax(joint: THREE.Object3D, x: number, z: number, weight = 1) {
    direction.set(x, -1, z).normalize();
    joint.parent!.getWorldQuaternion(rotation).invert();
    pose.setFromUnitVectors(up, direction).premultiply(basis).premultiply(rotation);
    joint.quaternion.slerp(pose, weight);
  }
  const body = bone('Body');
  const points = [body, ...legs.map((leg) => leg.foot)].map((joint) => ({ joint, base: joint.position.clone() }));
  const joints = arms
    .flatMap(({ upper, lower }) => [upper, lower])
    .map((joint) => ({ joint, base: joint.quaternion.clone() }));
  // Restore the unmodified clip pose before each mixer evaluation, even at zero delta.
  function restore() {
    for (const { joint, base } of points) joint.position.copy(base);
    for (const { joint, base } of joints) joint.quaternion.copy(base);
  }
  let speed = 0,
    previousTime = 0,
    drop = 0,
    forward = 1,
    lateral = 0,
    restWeight = 1;
  function update(
    time: number,
    player: PlayerState | null | undefined,
    animation: string,
    movement = animation.startsWith('Run') ? 4 : 0
  ) {
    for (const { joint, base } of points) base.copy(joint.position);
    for (const { joint, base } of joints) base.copy(joint.quaternion);
    const dt = Math.max(0, time - previousTime);
    previousTime = time;
    const target = player
      ? player.dashTimer > 0
        ? 1.45
        : Math.min(1, Math.hypot(player.vx, player.vz) / 4)
      : Math.min(1, movement / 4);
    speed += (target - speed) * (1 - Math.exp(-dt * 12));
    const hub = player === null;
    if (player && player.hp > 0) {
      // Project the authored stride onto travel direction while the chest follows aim.
      const length = Math.hypot(player.vx, player.vz);
      const cos = Math.cos(player.facingAngle),
        sin = Math.sin(player.facingAngle);
      const blend = 1 - Math.exp(-dt * 22);
      forward += ((length > 0.1 ? (cos * player.vx + sin * player.vz) / length : 1) - forward) * blend;
      lateral += ((length > 0.1 ? (cos * player.vz - sin * player.vx) / length : 0) - lateral) * blend;
      drop += ((player.dashTimer > 0 ? 0.138 : player.isSneaking ? 0.083 : 0) - drop) * blend;
      body.position.y -= drop;
      body.position.z += drop * forward * 0.63;
      body.position.x -= drop * lateral * 0.63;
      for (const { foot } of legs) {
        const advance = foot.position.z + 0.024;
        foot.position.z += (forward - 1) * advance;
        foot.position.x -= lateral * advance * 0.64;
      }
    }
    const atRest = animation === 'Idle_Gun' && !player?.reloadTimer && !player?.isBlocking;
    restWeight += ((atRest ? 1 : 0) - restWeight) * (1 - Math.exp(-dt * 24));
    if (hub) {
      root.getWorldQuaternion(basis);
      // In the sanctuary the traveller stands at ease, hands by the coat seams.
      for (const { upper, lower, sign } of arms) {
        relax(upper, -0.14, 0.235 * sign);
        relax(lower, 0.24 + 0.045 * Math.sin(time * 1.64 + sign), 0.062 * sign);
      }
    } else if (restWeight > 0.001) {
      root.getWorldQuaternion(basis);
      relax(arms[1]!.upper, -0.32, 0.36, restWeight);
      relax(arms[1]!.lower, 0.49 + 0.058 * Math.sin(2 * time), 0.16, restWeight);
    }
    root.updateWorldMatrix(true, false);
    worldToActor.copy(root.matrixWorld).invert();
    for (const { thigh, shin, hip, knee, foot } of legs) {
      hip.getWorldPosition(a).applyMatrix4(worldToActor);
      knee.getWorldPosition(b).applyMatrix4(worldToActor);
      foot.getWorldPosition(c).applyMatrix4(worldToActor);
      // Preserve the source bend direction while extending the stride to the longer legs.
      b.lerp(c, 0.36).addScaledVector(direction.subVectors(a, c), 0.034);
      span(thigh, a, b);
      span(shin, b, c);
    }
    light.material.emissiveIntensity = 2.05 + 0.42 * Math.sin(2.15 * time);
    if (dt > 0 || time === 0) tails.update(time, speed, hub);
  }
  return { restore, update };
}
