import * as THREE from 'three';
import { Pieces, type Point } from './jointParts';
import { contourHull, bevelBox } from './craft';

const up = new THREE.Vector3(0, 1, 0);

/** A tapered articulated segment, aligned between two authored joint positions. */
function segment(parts: Pieces, start: Point, end: Point, r0: number, r1: number, color: number) {
  const a = new THREE.Vector3(...start),
    b = new THREE.Vector3(...end);
  const axis = b.clone().sub(a);
  const geo = new THREE.CylinderGeometry(r1, r0, axis.length(), 7);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()));
  const mid = a.lerp(b, 0.5);
  parts.add(geo, color, mid.x, mid.y, mid.z);
}

export function buildShadowStalker(group: THREE.Group) {
  const bodyRoot = new THREE.Group(),
    head = new THREE.Group();
  const extraLimbs: THREE.Group[] = [];
  const shell = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.41,
    metalness: 0.27,
    side: THREE.DoubleSide,
  });
  const gleam = new THREE.MeshStandardMaterial({ color: 0xafffe6, emissive: 0x3de2bc, emissiveIntensity: 2.1 });
  const black = 0x162125,
    teal = 0x2b504e,
    bone = 0xbeaf83,
    sinew = 0x813135,
    verdigris = 0x609d86;
  const body = new Pieces(),
    skull = new Pieces(),
    eyes = new Pieces();
  body.oval(sinew, -0.046, 0.386, 0, 0.453, 0.165, 0.193);
  // Swept, overlapping elytra with a verdigris seam down either flank.
  for (let i = 0; i < 5; i++) {
    const x = 0.228 - i * 0.154,
      y = 0.438 - 0.009 * i;
    const radius = 1 - 0.075 * i;
    body.add(
      contourHull(
        [
          [-0.166, 0.01, 0.01, 0.05],
          [-0.094, 0.164, 0.235, 0.051],
          [-0.046, 0.18, 0.248, 0.037],
          [0.073, 0.144, 0.211, 0.006],
          [0.125, 0.055, 0.119, -0.028],
        ],
        10
      )
        .rotateZ(-Math.PI / 2)
        .scale(1, radius, radius),
      i % 2 ? black : teal,
      x,
      y,
      0
    );
    for (const s of [-1, 1]) {
      const spine: Point = [x - 0.036, y + 0.125 * radius, s * 0.119 * radius];
      segment(body, spine, [x - 0.21, y + 0.264 * radius, s * 0.286 * radius], 0.061, 0.002, i % 2 ? bone : 0x779487);
      body.cord(
        [
          [x + 0.045, y + 0.068 * radius, 0.192 * s * radius],
          [x - 0.028, y + 0.101 * radius, 0.195 * s * radius],
          [x - 0.092, y + 0.055 * radius, 0.222 * s * radius],
        ],
        0.012,
        verdigris
      );
    }
  }
  segment(body, [-0.41, 0.409, 0], [-0.744, 0.504, 0], 0.126, 0.052, black);
  segment(body, [-0.744, 0.504, 0], [-0.938, 0.722, 0], 0.058, 0.002, bone);
  bodyRoot.add(body.mesh('stalker_carapace', shell));
  head.position.set(0.41, 0.409, 0);
  skull.add(
    contourHull(
      [
        [-0.21, 0.011, 0.02, 0],
        [-0.127, 0.155, 0.184, 0],
        [0.048, 0.125, 0.155, 0],
        [0.182, 0.077, 0.11, 0.018],
        [0.205, 0.01, 0.012, 0.028],
      ],
      12
    ).rotateZ(-Math.PI / 2),
    black
  );
  for (const s of [-1, 1]) {
    skull.cord(
      [
        [-0.166, 0.08, 0.13 * s],
        [0.012, 0.119, 0.092 * s],
        [0.171, 0.054, 0.055 * s],
      ],
      0.017,
      verdigris
    );
    segment(skull, [0.015, 0.041, 0.139 * s], [-0.163, 0.169, 0.235 * s], 0.044, 0.002, teal);
    segment(skull, [0.076, -0.038, 0.099 * s], [0.232, -0.108, 0.151 * s], 0.054, 0.032, bone);
    segment(skull, [0.232, -0.108, 0.151 * s], [0.321, -0.03, 0.061 * s], 0.035, 0.001, bone);
    eyes.oval(0xffffff, 0.101, 0.055, s * 0.095, 0.058, 0.023, 0.03);
    eyes.oval(0xffffff, 0.17, 0.024, s * 0.057, 0.025, 0.022, 0.021);
  }
  head.add(skull.mesh('stalker_skull', shell), eyes.mesh('stalker_eyes', gleam));
  bodyRoot.add(head);
  for (const direction of [1, -1])
    for (const side of [-1, 1]) {
      const leg = new THREE.Group(),
        shellLeg = new Pieces();
      leg.position.set(direction * 0.19, 0.361, side * 0.171);
      const knee: Point = [direction * 0.121, 0.217, side * 0.273];
      const ankle: Point = [direction * 0.247, -0.123, side * 0.442];
      segment(shellLeg, [0, 0, 0], knee, 0.071, 0.057, sinew);
      segment(shellLeg, [direction * 0.056, 0.118, side * 0.154], knee, 0.08, 0.076, black);
      shellLeg.oval(teal, ...knee, 0.089, 0.078, 0.079);
      segment(shellLeg, knee, [direction * 0.157, 0.335, side * 0.427], 0.057, 0.001, bone);
      segment(shellLeg, knee, ankle, 0.071, 0.033, black);
      segment(shellLeg, ankle, [direction * 0.31, -0.36, side * 0.385], 0.04, 0.001, 0x699088);
      shellLeg.oval(verdigris, direction * 0.148, 0.21, side * 0.331, 0.032, 0.029, 0.035);
      leg.add(shellLeg.mesh('stalker_limb', shell));
      bodyRoot.add(leg);
      extraLimbs.push(leg);
    }
  group.add(bodyRoot);
  group.userData.enemyAnim = { kind: 'enemy_stalker', bodyRoot, head, extraLimbs };
}

/** Pitched conductor's cap, brass relief, enameled shoulders and bellows. */
export function dressTrainGuard(root: THREE.Group, head: THREE.Group, arms: THREE.Group[], legs: THREE.Group[]) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.51,
    metalness: 0.38,
    side: THREE.DoubleSide,
  });
  const lacquer = 0x641e1b,
    black = 0x1b2120,
    gold = 0xd5a252,
    brass = 0x986438;
  const cap = new Pieces(),
    chest = new Pieces();
  cap.add(
    contourHull(
      [
        [0.096, 0.221, 0.238, 0],
        [0.115, 0.254, 0.264, 0],
        [0.179, 0.257, 0.271, 0],
        [0.209, 0.312, 0.315, -0.011],
        [0.255, 0.295, 0.302, -0.031],
        [0.281, 0.095, 0.098, -0.034],
        [0.283, 0.002, 0.002, -0.034],
      ],
      20
    ).rotateZ(0.085),
    black
  );
  cap.add(new THREE.CylinderGeometry(0.259, 0.253, 0.052, 20).rotateZ(0.085), lacquer, 0, 0.154, 0);
  for (const [y, r] of [
    [0.12, 0.257],
    [0.179, 0.264],
    [0.237, 0.307],
  ] as const)
    cap.add(new THREE.TorusGeometry(r, 0.011, 5, 24).rotateX(Math.PI / 2).rotateZ(0.085), gold, -0.021, y, 0);
  cap.oval(black, 0.218, 0.144, 0, 0.186, 0.032, 0.243);
  cap.add(new THREE.TorusGeometry(0.053, 0.013, 6, 12).rotateY(Math.PI / 2), gold, 0.298, 0.233, 0);
  cap.add(new THREE.BoxGeometry(0.033, 0.046, 0.046).rotateX(Math.PI / 4), lacquer, 0.301, 0.233, 0);
  cap.add(new THREE.TorusGeometry(0.124, 0.015, 6, 20).rotateY(Math.PI / 2), gold, 0.284, 0.02, 0);
  cap.add(new THREE.TorusGeometry(0.078, 0.009, 5, 18).rotateY(Math.PI / 2), brass, 0.314, 0.02, 0);
  for (const side of [-1, 1]) {
    cap.add(
      new THREE.CylinderGeometry(0.093, 0.093, 0.064, 12).rotateX(Math.PI / 2),
      brass,
      -0.032,
      0.004,
      0.241 * side
    );
    cap.add(
      new THREE.CylinderGeometry(0.071, 0.071, 0.067, 10).rotateX(Math.PI / 2),
      black,
      -0.032,
      0.004,
      0.25 * side
    );
    cap.add(
      new THREE.CylinderGeometry(0.041, 0.041, 0.072, 10).rotateX(Math.PI / 2),
      lacquer,
      -0.032,
      0.004,
      0.251 * side
    );
    chest.cord(
      [
        [0.356, 1.166, side * 0.128],
        [0.303, 1.045, side * 0.226],
        [0.233, 0.763, side * 0.301],
      ],
      0.018,
      gold
    );
    for (let i = 0; i < 3; i++) {
      chest.add(
        new THREE.CylinderGeometry(0.079, 0.076, 0.033, 10),
        i === 1 ? lacquer : black,
        -0.34,
        1.482 + i * 0.057,
        side * 0.16
      );
    }
    const shoulder = new Pieces(),
      leg = new Pieces();
    for (let i = 0; i < 3; i++) {
      const r = 0.174 + 0.016 * i,
        y = 0.113 - i * 0.08;
      shoulder.add(
        contourHull(
          [
            [y - 0.047, r, r, 0],
            [y + 0.018, r - 0.015, r - 0.013, 0],
            [y + 0.051, r - 0.06, r - 0.06, 0],
          ],
          12
        ),
        i % 2 ? lacquer : black
      );
      shoulder.add(new THREE.TorusGeometry(r, 0.009, 5, 12).rotateX(Math.PI / 2), gold, 0, y - 0.042, 0);
    }
    shoulder.add(new THREE.CylinderGeometry(0.076, 0.102, 0.053, 10), brass, 0, 0.16, 0);
    shoulder.add(new THREE.CylinderGeometry(0.051, 0.064, 0.019, 10), lacquer, 0, 0.19, 0);
    for (let i = 0; i < 3; i++) {
      leg.add(new THREE.CylinderGeometry(0.117, 0.119, 0.036, 10), i === 1 ? lacquer : gold, 0, -0.13 - i * 0.055, 0);
    }
    leg.add(bevelBox(0.339, 0.047, 0.214), black, 0.053, -0.547, 0);
    leg.add(bevelBox(0.321, 0.061, 0.215), brass, 0.062, -0.476, 0);
    const index = side < 0 ? 0 : 1;
    arms[index]!.add(shoulder.mesh('guard_pauldrons', mat));
    legs[index]!.add(leg.mesh('guard_greaves', mat));
  }
  chest.add(new THREE.TorusGeometry(0.209, 0.014, 6, 20).rotateY(Math.PI / 2), gold, 0.362, 0.96, 0);
  chest.add(
    contourHull(
      [
        [0.569, 0.274, 0.283, 0],
        [0.602, 0.366, 0.376, 0],
        [0.645, 0.375, 0.387, 0],
      ],
      20
    ),
    lacquer
  );
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    chest.add(
      new THREE.BoxGeometry(0.037, 0.06, 0.046).rotateY(-a),
      brass,
      0.376 * Math.cos(a),
      0.624,
      0.39 * Math.sin(a)
    );
  }
  head.add(cap.mesh('conductor_cap', mat));
  root.add(chest.mesh('guard_boiler_trim', mat));
}
