import * as THREE from 'three';
import { Pieces } from './jointParts';
import { bevelBox, plate, cloth, detail, batchDetails, contourHull } from './craft';

export function createRivalRailgun(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'player_weapon';
  const gun = new THREE.Group();
  gun.name = 'weapon_model_railgun';
  root.add(gun);
  const dark = new THREE.MeshStandardMaterial({
    color: 0x263037,
    roughness: 0.62,
    metalness: 0.65,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0x899b9b,
    roughness: 0.4,
    metalness: 0.8,
  });
  const plasma = new THREE.MeshStandardMaterial({
    color: 0xb83d43,
    emissive: 0xc52238,
    emissiveIntensity: 1.8,
  });
  detail(gun, bevelBox(0.42, 0.14, 0.13), dark, 0.13, 0.04, 0);
  detail(gun, bevelBox(0.08, 0.16, 0.07), dark, 0, -0.08, 0);
  for (const y of [-0.035, 0.09])
    detail(gun, bevelBox(0.72, 0.035, 0.09), steel, 0.63, y, 0);
  detail(gun, bevelBox(0.67, 0.025, 0.04), plasma, 0.62, 0.03, 0);
  detail(gun, bevelBox(0.08, 0.18, 0.16), dark, 0.93, 0.025, 0);
  detail(gun, bevelBox(0.18, 0.08, 0.065), dark, 0.13, 0.15, 0);
  for (let i = 0; i < 4; i++)
    detail(gun, bevelBox(0.025, 0.12, 0.145), steel, 0.11 + i * 0.07, 0.04, 0);
  batchDetails(gun);
  return root;
}

/** Raised lacquer and gilded relief, following the contours of a festival wolf mask. */
export function addRivalEquipment(root: THREE.Group, model: THREE.Object3D): void {
  const head = model.getObjectByName('Head'),
    neck = model.getObjectByName('Neck');
  if (!head || !neck) return;
  const lacquer = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.46,
    metalness: 0.23,
    side: THREE.DoubleSide,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  const lens = new THREE.MeshStandardMaterial({
    color: 0xf03716,
    emissive: 0xe31f08,
    emissiveIntensity: 2.15,
  });
  const shade = 0x13141b,
    gold = 0xe0ac59,
    cinnabar = 0xa82019,
    porcelain = 0xe4cf9c;
  const mask = new Pieces(),
    eyes = new Pieces(),
    scarf = new Pieces();
  // A fitted hood and a faceted muzzle. Visible from the overhead camera.
  mask.add(
    contourHull(
      [
        [-0.058, 0.17, 0.16, -0.023],
        [0.033, 0.138, 0.133, -0.015],
        [0.139, 0.137, 0.139, -0.017],
        [0.208, 0.123, 0.132, -0.036],
        [0.26, 0.082, 0.105, -0.036],
        [0.278, 0.001, 0.001, -0.026],
      ],
      14
    ),
    shade
  );
  mask.add(
    contourHull(
      [
        [0.003, 0.051, 0.044, 0.102],
        [0.054, 0.066, 0.088, 0.097],
        [0.116, 0.042, 0.121, 0.09],
        [0.187, 0.032, 0.107, 0.085],
        [0.22, 0.028, 0.071, 0.072],
      ],
      10
    ),
    0x37272a
  );
  for (const s of [-1, 1]) {
    // Local X of the face plates runs across the brow.
    const relief = (path: Array<[number, number]>, color: number, x: number, depth = 0.009) => {
      const shape = plate(
        path.map(([u, v]) => [u * s, v]),
        depth
      );
      mask.add(shape.rotateY(Math.PI / 2 + s * 0.23), color, x);
    };
    relief(
      [
        [0.041, 0.185],
        [0.15, 0.329],
        [0.13, 0.176],
        [0.094, 0.149],
      ],
      gold,
      0.074,
      0.034
    );
    relief(
      [
        [0.061, 0.191],
        [0.138, 0.302],
        [0.119, 0.194],
        [0.101, 0.168],
      ],
      shade,
      0.101,
      0.012
    );
    relief(
      [
        [0.066, 0.186],
        [0.156, 0.194],
        [0.09, 0.137],
        [0.03, 0.126],
      ],
      porcelain,
      0.14
    );
    relief(
      [
        [0.004, 0.105],
        [0.036, 0.163],
        [0.136, 0.205],
        [0.098, 0.146],
        [0.027, 0.101],
      ],
      cinnabar,
      0.153
    );
    relief(
      [
        [0.005, 0.127],
        [0.035, 0.164],
        [0.131, 0.204],
        [0.097, 0.177],
      ],
      gold,
      0.161
    );
    relief(
      [
        [0.013, 0.086],
        [0.127, 0.135],
        [0.092, 0.084],
        [0.035, 0.07],
      ],
      shade,
      0.153
    );
    relief(
      [
        [0.027, 0.065],
        [0.136, 0.106],
        [0.106, 0.047],
        [0.053, 0.004],
      ],
      porcelain,
      0.158
    );
    relief(
      [
        [0.044, 0.056],
        [0.127, 0.092],
        [0.07, 0.048],
      ],
      cinnabar,
      0.17
    );
    relief(
      [
        [0.028, 0.06],
        [0.063, 0.034],
        [0.045, -0.012],
      ],
      gold,
      0.174
    );
    eyes.add(
      plate(
        [
          [0.023 * s, 0.095],
          [0.103 * s, 0.122],
          [0.071 * s, 0.095],
          [0.036 * s, 0.089],
        ],
        0.004
      ).rotateY(Math.PI / 2 + s * 0.23),
      0xffffff,
      0.17
    );
    mask.oval(gold, 0.044, 0.132, s * 0.128, 0.019, 0.021, 0.019);
    mask.cord(
      [
        [0.044, 0.132, s * 0.129],
        [0.061, 0.061, s * 0.154],
        [0.064, 0.027, s * 0.175],
      ],
      0.006,
      cinnabar
    );
    mask.oval(gold, 0.064, 0.029, s * 0.176, 0.012, 0.018, 0.012);
    mask.add(new THREE.ConeGeometry(0.014, 0.08, 6).rotateX(-s * 0.34), cinnabar, 0.063, -0.013, s * 0.188);
    mask.cord(
      [
        [0.069, 0.194, s * 0.094],
        [-0.049, 0.202, s * 0.129],
        [-0.145, 0.148, s * 0.079],
        [-0.164, 0.12, 0],
      ],
      0.011,
      gold
    );
    mask.cord(
      [
        [0.042, 0.184, s * 0.114],
        [-0.073, 0.163, s * 0.126],
        [-0.136, 0.101, s * 0.099],
      ],
      0.007,
      cinnabar
    );
    mask.cord(
      [
        [0.107, 0.181, s * 0.091],
        [0.041, 0.245, s * 0.075],
        [-0.078, 0.271, s * 0.054],
        [-0.168, 0.192, s * 0.036],
        [-0.173, 0.155, 0],
      ],
      0.014,
      0x6b1718
    );
  }
  mask.add(
    contourHull(
      [
        [0.018, 0.026, 0.036, 0.142],
        [0.053, 0.031, 0.048, 0.167],
        [0.088, 0.021, 0.022, 0.152],
        [0.153, 0.017, 0.011, 0.141],
      ],
      7
    ),
    porcelain
  );
  mask.oval(shade, 0.194, 0.059, 0, 0.019, 0.012, 0.026);
  mask.add(
    plate(
      [
        [0, 0.229],
        [0.027, 0.18],
        [0, 0.14],
        [-0.027, 0.18],
      ],
      0.008
    ).rotateY(Math.PI / 2),
    gold,
    0.149
  );
  mask.add(
    plate(
      [
        [0, 0.209],
        [0.013, 0.18],
        [0, 0.157],
        [-0.013, 0.18],
      ],
      0.005
    ).rotateY(Math.PI / 2),
    cinnabar,
    0.157
  );
  const face = mask.mesh('rival_mask', lacquer);
  face.add(eyes.mesh('rival_eyes', lens));
  head.getWorldPosition(face.position);
  root.add(face);
  head.attach(face);

  // A short oxblood mantle with a long, off-centre silk panel.
  scarf.add(
    contourHull(
      [
        [-0.122, 0.21, 0.329, -0.031],
        [-0.071, 0.207, 0.291, -0.032],
        [-0.019, 0.19, 0.25, -0.024],
        [0.041, 0.171, 0.174, -0.006],
      ],
      18
    ),
    0x661820
  );
  scarf.add(
    contourHull(
      [
        [-0.124, 0.214, 0.333, -0.031],
        [-0.11, 0.214, 0.328, -0.031],
      ],
      18
    ),
    gold
  );
  for (let i = 0; i < 2; i++) {
    scarf.add(
      new THREE.TorusGeometry(0.161, 0.042, 7, 20).rotateX(Math.PI / 2 + i * 0.13).rotateZ(-0.19 + i * 0.41),
      i ? 0x941721 : 0x4d0e19,
      -0.012,
      0.054 - i * 0.052,
      0
    );
  }
  const tail = cloth(0.135, 0.706, 3, 0.133)
    .rotateY(-Math.PI / 2)
    .rotateX(0.19)
    .rotateZ(-0.225);
  scarf.add(tail, 0x891420, -0.25, -0.378, -0.151);
  scarf.cord(
    [
      [-0.156, -0.094, -0.16],
      [-0.186, -0.176, -0.146],
      [-0.225, -0.296, -0.155],
    ],
    0.009,
    gold
  );
  for (const s of [-1, 1]) {
    scarf.cord(
      [
        [0.181, -0.074, 0.04 * s],
        [0.151, -0.084, 0.155 * s],
        [0.093, -0.092, 0.219 * s],
      ],
      0.008,
      gold
    );
  }
  scarf.add(new THREE.TorusGeometry(0.042, 0.009, 5, 12).rotateY(Math.PI / 2), gold, 0.175, -0.074, 0);
  const wrap = scarf.mesh('rival_scarf', clothMat);
  neck.getWorldPosition(wrap.position);
  root.add(wrap);
  neck.attach(wrap);
}
