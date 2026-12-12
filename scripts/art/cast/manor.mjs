import {
  PI,
  TAU,
  sides,
  side,
  sin,
  cos,
  pow,
  abs,
  clamp,
  tint,
  mix,
  stops,
  gold,
  gilt,
  bronze,
  black,
  ink,
  light,
  metal,
  trim,
  filigree,
} from './forms.mjs';
import {
  silk,
  blood,
  coral,
  wine,
  fine,
  jade,
  green,
  humanoid,
  bone,
  mirror,
  cabochon,
  diamond,
  tassel,
  fingers,
  seal,
  sash,
  piping,
} from './ornament.mjs';
import { billow, drape, sleeve, cloudScroll, rosette } from './drape.mjs';

const pearl = 0xffe5be,
  dark = 0x36101d,
  cinnabar = 0xcb2227;
const paper = 0xf1dcb7,
  buff = 0xc99a64,
  ash = 0x3b2730,
  charcoal = 0x221b27;
const ribs = (a, t, k) =>
  cos(a * k + 0.5 * sin(a * 3 + 2 * t) + t * 0.72) * 0.076 +
  0.039 * cos(a * k * 0.5 - t) +
  0.028 * sin(a * 5 + t * 3);

function spirit(m, bride) {
  const y = bride ? 695 : 759;
  humanoid(m, {
    hip: [0, y - 168, 0],
    waist: [0, y - 115, 0],
    neck: [0, y + 25, 4],
    head: [0, y + 67, 9],
    arm: bride
      ? [
          [101, 695, 0],
          [153, 583, 9],
          [178, 487, 102],
        ]
      : [
          [100, 758, 0],
          [140, 599, 6],
          [151, 455, 106],
        ],
    coat: [
      [52, y - 130, 39],
      [52, y - 130, -39],
    ],
  });
  for (const s of sides) {
    const a = side(s);
    m.bone('Train' + a, 'Torso', [s * 105, y, -42]).bone('TrainEnd' + a, 'Train' + a, [s * 205, 383, -109]);
    const anchor = bride ? [s * 95, 905, 31] : s > 0 ? [102, 912, 6] : [0, 889, -66];
    m.bone('Pendulum' + a, 'Head', anchor);
    m.bone('Sleeve' + a, 'LowerArm' + a, [s * 158, y - 177, 14]);
    m.bone('Knot' + a, 'Hips', bride ? [0, 546, 94 * s] : [0, 612, 80 * s]);
  }
}

function skirtSkin(p) {
  const q = (p.z > 4 ? 'Panel' : 'Tail') + side(p.x);
  return ['Hips', q, clamp((545 - p.y) / 242)];
}

// The robe flares twice: a wide train near the floor and a wavy underskirt.
// A split outer robe parts over the embroidered centre panel, also at the back.
function brocade(m) {
  m.use('Hips');
  const baseOptions = { loop: true, flip: true, bind: skirtSkin };
  const reds = stops(0x510d19, 0xa71d24, 0x68101c, 0xc11d23);
  const train = drape(
    m,
    72,
    [0, 0.15, 0.48, 0.68, 0.77, 0.86, 0.954, 0.966, 0.99, 1],
    (u, t) => {
      const a = u * TAU,
        p = ribs(a, t, 18),
        flare = t ** 6;
      const r = 77 + 80 * t + 62 * t * t + 78 * flare;
      return [
        (1 + p * 1.55) * sin(a) * r,
        566 - 540 * t + t * t * (sin(a * 6) * 7 + cos(a * 18 + t) * 11 + sin(a * 13) * 4),
        (1 + p) * cos(a) * (0.78 * r + 19 * flare) - t * t * 31,
      ];
    },
    (u, t) => (t > 0.985 ? gilt : t > 0.966 ? gold : tint(reds(u, t), 0.83 + ribs(TAU * u, t, 18) * 2.3)),
    { ...baseOptions, metal: (u, t, i, k) => (k > 7 ? 0.65 : 0) }
  );
  for (let i = 0; i < 10; i++)
    cloudScroll(m, train, (i + 0.25) / 10, 0.046, 0.83, 0.12, 2.9, { bind: skirtSkin });
  const skirt = drape(
    m,
    64,
    [0, 0.24, 0.47, 0.65, 0.78, 0.89, 0.957, 0.97, 0.985, 1],
    (u, t) => {
      const a = u * TAU,
        p = ribs(a + 0.1, t, 16),
        r = 82 + 86 * t + 47 * t ** 2 + 46 * t ** 4;
      const pickup = pow(abs(sin(2 * a)), 4) * 75;
      return [
        r * sin(a) * (1 + p),
        574 - t * 528 + (22 + pickup + cos(a * 8) * 15 + sin(a * 14) * 7) * t * t,
        (0.83 * r + 23 * t) * cos(a) * (1 + p) - 22 * t * t,
      ];
    },
    (u, t) =>
      t > 0.98
        ? gilt
        : t > 0.955
          ? gold
          : tint(stops(wine, 0xad1922, 0x7b111c, 0xac1c22)(u, t), 0.92 + ribs(TAU * u + 0.1, t, 16) * 3.85),
    { ...baseOptions, metal: (u, t, i, k) => (k >= 7 ? 0.62 : 0) }
  );
  // A single flowering branch across the front, then a second on the train.
  for (const f of sides) {
    const q = (u, t, d = 4) => skirt(f === 1 ? u : 0.5 - u, t, d);
    const branch = [
      [0.056, 0.48],
      [0.042, 0.535],
      [0.048, 0.595],
      [0.036, 0.62],
      [0.026, 0.684],
      [0.008, 0.713],
      [-0.008, 0.77],
      [-0.02, 0.83],
      [-0.002, 0.878],
      [0.013, 0.91],
      [-0.014, 0.967],
    ];
    m.line(
      branch.map(([u, t]) => q(u, t)),
      (t) => 0.8 + 3 * t,
      stops(gold, bronze, gold),
      { ...filigree, bind: skirtSkin }
    );
    for (const [u, t, w] of [
      [0.043, 0.555, 14],
      [0.042, 0.628, 10],
      [0.017, 0.703, 16],
      [-0.018, 0.813, 12],
    ]) {
      rosette(m, q(u, t, 7), w, cinnabar, gold, { near: true, back: f < 0, bind: skirtSkin });
      m.line([q(u - 0.013, t), q(u - 0.024, t - 0.03), q(u - 0.021, t - 0.05)], 2, gilt, {
        ...filigree,
        bind: skirtSkin,
      });
    }
    for (const s of sides) cloudScroll(m, q, s * 0.048, s * 0.044, 0.787, 0.165, 3.2, { bind: skirtSkin });
  }
  for (const s of sides) {
    const sidePanel = drape(
      m,
      32,
      [0, 0.29, 0.48, 0.61, 0.76, 0.962, 0.973, 1],
      (u, t) => {
        const a = s * (PI * u + 0.24 * t ** 1.4 * cos(u * PI));
        const split = cos(PI * u) ** 4;
        const r = 82 + 143 * t + 37 * t * t - 74 * split * t * t;
        const p = ribs(a, t, 12) * 1.22;
        return [
          sin(a) * r * (1 + p),
          575 - (437 - 168 * split) * t + t * t * (21 * sin(u * PI * 6) - 10 * cos(16 * a)),
          cos(a) * (0.88 * r + 11 * t) * (1 + p) - 17 * t * t,
        ];
      },
      (u, t, i) =>
        t > 0.97 || i === 0 || i === 32
          ? gold
          : tint(
              stops(wine, 0xc41c24, 0x76101c, 0xaa1825)(u, t),
              0.69 + 0.38 * sin(u * PI * 13 + sin(t * 4)) + t * 0.16
            ),
      { flip: s > 0, bind: skirtSkin, metal: (u, t, i, k) => (k === 7 || i === 0 || i === 32 ? 0.5 : 0) }
    );
    for (let i = 0; i < 5; i++)
      cloudScroll(m, sidePanel, (i + 0.54) / 5, 0.096, 0.81, 0.143, 2.8, { bind: skirtSkin });
  }
  // Two short hip peplums under the girdle.
  for (const s of sides) {
    const uv = drape(
      m,
      24,
      [0, 0.33, 0.68, 0.906, 0.925, 1],
      (u, t) => {
        const a = PI * u * s,
          w = (72 + 57 * t) * (1 + ribs(a, t, 12) * 0.81);
        return [w * sin(a), 565 - t * (67 + abs(sin(3 * a)) * 18) - cos(2 * a) * 16, cos(a) * w * 0.92];
      },
      (u, t) => (t > 0.919 ? gold : tint(stops(wine, cinnabar, blood)(u, t), 0.93 + 0.22 * cos(10 * PI * u))),
      { flip: s > 0 }
    );
    for (let i = 0; i < 4; i++) cloudScroll(m, uv, (i + 0.5) / 4, 0.12, 0.43, 0.43, 2.3);
  }
}

function phoenix(m) {
  m.use('Head');
  // Draped dark inner hood behind the square wedding veil.
  m.lathe(
    [
      [738, 33, 37, 0, 10],
      [775, 50, 54, 0, 10],
      [843, 43, 46, 0, 14],
      [912, 34, 36, 0, 11],
      [926, 0, 0],
    ],
    stops(black, 0x260f1a, black),
    { n: 18 }
  );
  const veil = drape(
    m,
    48,
    [0, 0.1, 0.25, 0.47, 0.65, 0.78, 0.9, 0.929, 0.956, 0.975, 1],
    (u, t) => {
      const a = u * TAU,
        wave = ribs(a, t, 16) * 1.55;
      const w = (37 + 32 * t + 34 * t * t) * (1 + t * wave),
        lift = cos(a) > 0 ? 47 * (1 - abs(sin(a)) ** 0.72) : 0;
      return [
        w * sin(a),
        940 - 202 * t + t * t * (lift + 13 * cos(4 * a) + 6 * cos(a * 8 + t)),
        cos(a) * (w + 11) + 15 - 6 * t,
      ];
    },
    (u, t, i, k) =>
      k >= 9
        ? gilt
        : k === 8
          ? gold
          : k === 7
            ? bronze
            : tint(stops(0x460c19, 0xd62028, 0x991320, 0xd92d25)(u, t), 0.88 + ribs(TAU * u, t, 16) * 3.1),
    { flip: true, loop: true, metal: (u, t, i, k) => (k >= 8 ? 0.64 : 0) }
  );
  for (let i = 0; i < 12; i++) cloudScroll(m, veil, (i + 0.5) / 12, 0.041, 0.695, 0.236, 1.73);
  // Headband and back clasp. The wings have two rows of individually swept
  // quills and a curved bar anchoring each dangling chain.
  m.lathe(
    [
      [901, 48, 53, 0, 9],
      [910, 65, 61, 0, 8],
      [922, 68, 63, 0, 7],
      [935, 56, 58, 0, 7],
      [944, 40, 42, 0, 6],
    ],
    stops(bronze, gilt, gold, bronze),
    { n: 20, ...metal }
  );
  m.orb([0, 958, 3], [28, 29, 28], stops(wine, 0xdb2521, coral), { n: 14, m: 7 });
  m.orb([-9, 974, 23], 4.6, pearl, { n: 6, m: 3, ...light });
  for (const f of sides) {
    const o = { out: [0, 0, f], ...trim, n: 3 };
    for (const s of sides) {
      for (let i = 0; i < 4; i++) {
        const x = 14 + i * 16,
          y = 932 - i * 5,
          z = f * (41 - i * 8) + 7;
        m.leaf(
          mirror(
            s,
            [x - 8, y - 13, z, 6, 2],
            [x + 3, y + 4, z + 4 * f, 11, 4],
            [x + 13, y + 13, z + 3 * f, 8, 2],
            [x + 18, y + 27, z, 0, 0]
          ),
          stops(bronze, gilt, gold),
          o
        );
        m.leaf(
          mirror(
            s,
            [x - 2, y - 9, z + 5 * f, 1, 0],
            [x + 4, y + 5, z + 8 * f, 6, 2],
            [x + 14, y + 17, z + 4 * f, 0, 0]
          ),
          stops(0x951c19, coral),
          o
        );
      }
    }
    m.tube(
      [
        [0, 929, 7 + f * 46, 17],
        [0, 929, 7 + f * 65, 20],
        [0, 929, 7 + f * 69, 8],
      ],
      stops(bronze, gold, bronze),
      { ...trim, n: 10 }
    );
    rosette(m, [0, 929, 7 + f * 66], 24, gold, gilt, { back: f < 0 });
    cabochon(m, [0, 930, 7 + f * 74], 11, silk, gilt, { back: f < 0 });
    diamond(m, [0, 905, 8 + 69 * f], 7, 12, 3, gilt, { back: f < 0, ...trim });
  }
  for (const s of sides) {
    m.use('Head');
    m.line(
      mirror(s, [35, 918, 18], [77, 901, 16], [128, 919, 8], [166, 942, 0]),
      (t) => 6 * (1 - t * 0.72),
      gold,
      { ...metal, n: 6 }
    );
    for (let i = 0; i < 7; i++) {
      const x = 34 + 7 * i,
        y = 918 - i * 2,
        z = 29 - i * 3;
      const h = [59, 51, 47, 70, 49, 30, 23][i],
        w = 60 + i * 5;
      const feather = mirror(
        s,
        [x, y, z, 5, 2],
        [x + 0.35 * w, y + 6, z, 10, 5],
        [x + w * 0.69, y + h * 0.38, z - 6, 10, 4],
        [x + w * 0.87, y + h * 0.62, z - 9, 6.5, 3],
        [x + w, y + h, z - 15, 0, 0]
      );
      m.leaf(feather, stops(0x934422, gold, gilt, gold), { out: [0, 0, 1], n: 4, ...metal });
      const quill = feather.map(([a, b, c, w]) => [a, b, c + 4, w * 0.46, w * 0.32]);
      m.leaf(quill, stops(gold, 0xffefaf, 0xf7ce66), { n: 2, ...filigree });
      m.line(
        feather.map(([a, b, c, w]) => [a, b - w * 0.59, c]),
        2,
        bronze,
        { n: 3, ...filigree }
      );
    }
    m.use('Pendulum' + side(s));
    for (let i = 0; i < 6; i++) {
      const x = 60 + i * 18,
        y = 923 - 17 * sin(i * 0.78),
        z = 55 - i * 8;
      const span = [165, 91, 126, 80, 118, 78][i];
      const pt = (t) => [s * (x + t * 3), y - t * span, z + sin(t * PI) * 3];
      m.line([pt(0), pt(0.6), pt(1)], 1.03, gilt, { ...trim, n: 3 });
      for (let k = 0; k < 4; k++)
        m.orb(pt(0.11 + k * 0.225), k === 1 ? 3.65 : 2.7, k === 1 ? silk : gold, {
          n: 5,
          m: 2,
          ...fine,
          near: true,
        });
      const [u, v, w] = pt(1);
      m.tube(
        [
          [u, v + 8, w, 1],
          [u, v, w, 4.6],
          [u, v - 7, w, 4],
          [u, v - 10, w, 0],
        ],
        stops(coral, silk, wine),
        { n: 6, ...fine }
      );
    }
  }
}

function weddingCollar(m) {
  m.use('Torso');
  const fit = bone('Hips', 'Torso', 565, 650);
  m.lathe(
    [
      [527, 90, 64],
      [571, 63, 46],
      [623, 67, 53],
      [652, 101, 80],
      [685, 111, 74],
      [705, 119, 62],
      [728, 61, 47],
      [769, 39, 43, 0, 8],
      [786, 42, 48, 0, 11],
    ],
    stops(wine, 0x67101a, 0xb41923, 0x600c1a, black),
    { n: 20, bind: fit }
  );
  const uv = drape(
    m,
    48,
    [0, 0.14, 0.44, 0.64, 0.82, 0.835, 0.953, 1],
    (u, t) => {
      const a = u * TAU,
        r = (41 + 100 * t) * (1 + 0.045 * sin(a * 12));
      return [
        r * sin(a),
        770 - 58 * t - 33 * abs(cos(a)) * t + cos(8 * a) * 9 * t - 0.5 * abs(sin(8 * a)) * 11 * t,
        (41 + 61 * t) * cos(a) + 4,
      ];
    },
    (u, t) => (t > 0.915 ? gilt : t > 0.82 ? gold : stops(0x36101b, wine, 0xa51620, wine)(u, t)),
    { loop: true, flip: true, metal: (u, t, i, k) => (k >= 5 ? 0.8 : 0) }
  );
  for (let i = 0; i < 10; i++) cloudScroll(m, uv, (i + 0.5) / 10, 0.047, 0.51, 0.34, 2.4);
  for (const f of sides) {
    // The clasp and metal fringe sit on the raised central collar panel.
    m.leaf(
      [
        [0, 747, 54 * f, 15, 1],
        [0, 724, 74 * f, 39, 19],
        [0, 705, 77 * f, 61, 14],
        [0, 676, 79 * f, 56, 13],
        [0, 654, 76 * f, 14, 9],
        [0, 641, 66 * f, 0, 0],
      ],
      stops(dark, blood, 0x9e1720, wine, dark),
      { n: 8, out: [0, 0, f] }
    );
    for (const s of sides) {
      m.line(
        mirror(s, [83, 686, f * 55], [48, 675, f * 85], [12, 656, f * 87], [0, 646, f * 78]),
        2.1,
        gold,
        filigree
      );
      for (let i = 0; i < 3; i++)
        diamond(m, [s * (8 + i * 10), 652 + i * 6, f * (87 + 2 * i)], 5, 6, 2, gilt, {
          ...filigree,
          back: f < 0,
        });
      cabochon(m, [s * 42, 708, f * 85], 12, 0x9de9a9, gilt, { back: f < 0 });
      m.line(mirror(s, [0, 706, f * 92], [14, 692, f * 93], [25, 680, f * 91]), 2, gold, filigree);
    }
    rosette(m, [0, 723, 93 * f], 12, gilt, gold, { back: f < 0 });
    for (const s of sides) {
      piping(m, [s * 41, 770, 48 * f], [s * 4, 690, 102 * f], 16, [gold, 2], wine, {
        out: [0, 0, f],
        via: mirror(s, [24, 745, 77 * f], [8, 727, 91 * f]),
      });
      for (let i = 0; i < 3; i++)
        diamond(m, [s * (16 + 10 * i), 919 + i * 3, f > 0 ? 70 - i * 4 : -55 + i * 4], 5, 9, 4, 0xbd2421, {
          back: f < 0,
          ...trim,
          bind: 'Head',
        });
    }
  }
  m.use('Hips');
  m.lathe(
    [
      [552, 81, 64],
      [581, 69, 61],
      [614, 71, 64],
      [622, 75, 65],
    ],
    stops(dark, wine, dark, bronze),
    { n: 22 }
  );
  for (const y of [568, 578, 603, 620])
    m.lathe(
      [
        [y, 76, 67],
        [y + 4, 76, 68],
      ],
      gold,
      { n: 22, ...trim, shape: ([x, h, z], a) => [x, h + sin(a * 2 + 0.04 * y) * 6, z] }
    );
  for (const f of sides) {
    m.tube(
      [
        [0, 595, 56 * f, 17],
        [0, 595, 68 * f, 23],
        [0, 595, 79 * f, 17],
        [0, 595, 79 * f, 0],
      ],
      stops(bronze, gold, wine),
      { n: 10, ...trim }
    );
    rosette(m, [0, 595, 79 * f], 23, cinnabar, gold, { back: f < 0 });
    m.line(
      [
        [0, 589, 73 * f],
        [0, 564, 84 * f],
        [0, 544, 94 * f],
      ],
      4,
      wine,
      { n: 5 }
    );
    diamond(m, [0, 562, 87 * f], 9, 19, 4, gilt, { back: f < 0, ...trim });
    cabochon(m, [0, 546, 94 * f], 11, 0x97e4ab, gilt, { back: f < 0 });
    for (const s of sides) {
      rosette(m, [s * 30, 593, f * 66], 10, blood, gilt, { near: true, back: f < 0 });
      m.line(mirror(s, [4, 553, 77 * f], [19, 541, 85 * f], [40, 556, 77 * f], [49, 585, 60 * f]), 1.65, gilt, {
        n: 4,
        ...filigree,
      });
    }
    m.use(f > 0 ? 'KnotL' : 'KnotR');
    m.line(
      [
        [0, 546, 94 * f],
        [0, 540, 92 * f],
        [0, 500, 108 * f],
        [0, 459, 127 * f],
      ],
      2,
      gilt,
      trim
    );
    for (let i = 0; i < 4; i++)
      m.orb([0, 523 - i * 18, (97 + i * 9) * f], 5.5, i % 2 ? gold : coral, {
        n: 6,
        m: 3,
        ...fine,
        near: true,
      });
    tassel(m, [0, 460, f * 128], 116, 8.2, gold);
    m.use('Hips');
  }
}

export function bride(m) {
  spirit(m, true);
  brocade(m);
  weddingCollar(m);
  phoenix(m);
  for (const s of sides) {
    const a = side(s);
    const bind = (p) =>
      p.y > 547
        ? ['UpperArm' + a, 'LowerArm' + a, clamp((685 - p.y) / 130)]
        : ['LowerArm' + a, 'Sleeve' + a, clamp((540 - p.y) / 110)];
    sleeve(m, s, a, {
      shoulder: [101 * s, 685, 13],
      elbow: [148 * s, 564, 25],
      centre: [165 * s, 501, 88],
      rw: 71,
      rh: 91,
      hem: stops(0x6f0d16, 0xbb1720, 0xab1a20),
      inner: 0x50212a,
      thread: gilt,
      border: gold,
      bind,
      pattern(uv, b) {
        for (let j = -2; j <= 2; j++) cloudScroll(m, uv, j * 0.137, 0.074, 0.66, 0.218, 3.2, { bind: b });
      },
    });
    m.use('Hand' + a);
    fingers(m, s, [178 * s, 487, 117], 20, 0x482e34, { nail: 0x240f18, reach: 1.16 });
    m.use('Sleeve' + a);
    m.line(mirror(s, [173, 438, 49], [183, 368, 72], [184, 332, 88]), 2.3, gold, trim);
    m.orb([s * 184, 313, 88], [20, 20, 18], stops(wine, silk, coral), { n: 10, m: 5, ...fine });
    for (const y of [297, 311, 329])
      m.lathe(
        [
          [y, y === 311 ? 21 : 13, y === 311 ? 19 : 12, s * 184, 88],
          [y + 3, y === 311 ? 22 : 12, y === 311 ? 20 : 11, s * 184, 88],
        ],
        gold,
        { n: 10, ...trim }
      );
    tassel(m, [184 * s, 295, 88], 90, 8, blood);
    // Side ribbons wind behind the arm and reappear just above the floor.
    const train = mirror(
      s,
      [85, 702, -58, 25, 4],
      [136, 645, -83, 32, 7],
      [190, 600, -78, 24, 10],
      [174, 537, -88, 31, 7],
      [220, 468, -129, 39, 12],
      [269, 388, -116, 27, 10],
      [250, 351, -85, 16, 7],
      [232, 306, -79, 28, 10],
      [256, 224, -119, 29, 14],
      [299, 172, -135, 22, 12],
      [267, 113, -125, 37, 10],
      [294, 63, -117, 25, 9],
      [366, 30, -76, 0, 0]
    );
    const tail = bone('Train' + a, 'TrainEnd' + a, 496, 328);
    sash(m, billow(train), stops(0x74121d, 0xc72629, 0x96121b, 0xdd4233, 0xa31c1e), 0xf26a42, { bind: tail });
    sash(
      m,
      billow(
        train.map(([x, y, z, w, h], i) => [
          x - s * cos(i * 1.1) * 20,
          y + 6,
          z - 20 + 34 * sin(i * 0.82),
          w * 0.59,
          -h * 0.64,
        ])
      ),
      stops(wine, 0x9b1923, 0xd93229, silk),
      null,
      { n: 4, bind: tail }
    );
    // Brocade stole with a narrow gilt seam down the back.
    sash(
      m,
      mirror(
        s,
        [70, 697, -80, 24, 4],
        [89, 573, -90, 29, 6],
        [106, 480, -121, 26, 5],
        [136, 309, -164, 34, 9],
        [197, 145, -208, 39, 7],
        [251, 89, -201, 12, 0]
      ),
      stops(wine, 0xac161d, 0xc72321, wine),
      gold,
      { out: [0, 0, -1], bind: tail }
    );
    m.use('Knot' + a);
    const pennant = mirror(
      s,
      [33, 576, 74, 9, 1],
      [34, 517, 118, 12, 2],
      [35, 447, 124, 13, 2],
      [36, 414, 141, 13, 3],
      [29, 400, 142, 0, 0]
    );
    const bindPennant = bone('Hips', 'Knot' + a, 576, 420);
    sash(m, pennant, blood, gilt, { bind: bindPennant });
    m.line(mirror(s, [33, 548, 93], [34, 486, 116], [36, 439, 137]), 1.5, gold, { ...trim, bind: bindPennant });
  }
}

// Staggered paper shingles with a crease running down each sheet. The ink
// seal is drawn in the folded paper's own coordinates, including the torn tip.
function paperSkirt(m) {
  m.use('Hips');
  const shade = (u, t) => tint(stops(charcoal, 0x513134, ash)(u, t), 0.72 + 0.27 * cos(u * TAU * 16));
  drape(
    m,
    48,
    [0, 0.24, 0.53, 0.76, 0.9, 0.98, 1],
    (u, t) => {
      const a = u * TAU,
        r = (70 + 63 * t + 23 * t ** 4) * (1 + ribs(a, t, 16));
      return [sin(a) * r, 615 - 591 * t + (sin(5 * a) * 9 + cos(13 * a) * 8) * t * t, cos(a) * r * 0.86];
    },
    shade,
    { loop: true, flip: true, bind: skirtSkin }
  );
  for (const s of sides)
    for (const f of sides) {
      sash(
        m,
        mirror(
          s,
          [56, 460, 48 * f, 16, 4],
          [79, 192, 89 * f, 18, 6],
          [92, 22, 115 * f, 14, 4],
          [106, 14, 109 * f, 0, 0]
        ),
        stops(wine, blood, silk),
        null,
        { n: 3, bind: skirtSkin, out: [0, 0, f] }
      );
    }
  for (let layer = 0; layer < 3; layer++) {
    const count = [21, 17, 13][layer],
      start = [353, 526, 641][layer],
      length = [255, 316, 296][layer];
    for (let i = 0; i < count; i++) {
      const a = ((i + layer * 0.24) * TAU) / count,
        ang = sin(a * 2.3 + layer),
        tear = sin(i * 14.1 + layer * 3);
      const w = (0.58 * TAU) / count;
      const pigment = stops(0x876047, buff, mix(paper, 0xedbd7a, 0.28 + 0.21 * ang), paper);
      const at = drape(
        m,
        4,
        [0, 0.33, 0.73, 0.97, 1],
        (u, t) => {
          const edge = (u - 0.5) * 2,
            arc = a + w * edge + ang * t * 0.107;
          const reach = length + (24 * tear + 21 * ang + abs(sin(a * 2)) * 37 - 34 * abs(sin(a)));
          const y =
            start -
            reach * t +
            edge * (14 + tear * 13) * t +
            10 * abs(edge) * t ** 4 +
            (t === 1 ? 6 * sin(i * 5 + u * 26) : 0);
          const r =
            57 +
            (622 - y) * 0.15 +
            layer * 6 +
            (12 + 24 * t) * t +
            (1 - abs(edge)) * 10 +
            tear * 6 +
            sin(i * 9 + t * 4) * 4;
          return [sin(arc) * r, y, cos(arc) * r * 0.84];
        },
        (u, t, j, k) => (k === 4 ? tint(buff, 0.66) : tint(pigment(u, t), [0.54, 0.89, 1.07, 0.85, 0.62][j])),
        { flip: true, bind: skirtSkin }
      );
      if ((i + layer) % 3 === 1 || (i === 0 && layer === 1))
        seal(m, (x, y) => at(0.5 + 0.27 * x, 0.45 + 0.45 * y, 3.2), i % 2 ? 0xa62c19 : 0xcb4821, {
          near: true,
          width: layer === 2 ? 2.4 : 3.3,
          bind: skirtSkin,
          out: [sin(a), 0, cos(a)],
        });
      else
        m.stripe([at(0.55, 0.28, 1), at(0.56, 0.76, 1), at(0.72, 0.884, 1)], (s) => 3 * (1 - s), 0xba8756, {
          near: true,
          bind: skirtSkin,
          out: [sin(a), 0, cos(a)],
        });
    }
  }
}

function courtFace(m) {
  m.use('Head');
  m.lathe(
    [
      [813, 38, 40, 0, -1],
      [847, 53, 56, 0, 2],
      [893, 56, 57, 0, 1],
      [924, 41, 42, 0, 1],
      [932, 5, 5, 0, 1],
    ],
    stops(ink, ash, black),
    { n: 14, cap: true }
  );
  m.lathe(
    [
      [804, 11, 11, 0, 54],
      [818, 27, 26, 0, 39],
      [842, 43, 35, 0, 34],
      [870, 49, 39, 0, 32],
      [892, 46, 41, 0, 25],
      [905, 34, 35, 0, 21],
    ],
    stops(0xaa754d, paper, 0xffefd2, buff),
    { n: 12, power: 0.76, cap: true, shade: (u) => 0.84 + 0.21 * cos(u * TAU) }
  );
  for (const s of sides) {
    m.orb([s * 49, 851, 27], [9, 16, 6], buff, { n: 6, m: 4 });
    const eye = (v) =>
      mirror(
        s,
        [5, 853 + v, 72, 0, 0],
        [16, 856 + v, 72, 4, 1],
        [30, 861 + v, 66, 5, 1],
        [43, 872 + v, 54, 0, 0]
      );
    m.leaf(eye(1), 0x221522, { n: 2, ...fine });
    m.leaf(
      eye(10).map(([x, y, z, w, d]) => [x, y, z, w * 0.45, d]),
      ash,
      { n: 2, ...fine }
    );
    m.orb([s * 21, 857, 72], 1.8, 0xf5c679, { n: 5, m: 2, ...light });
    m.orb([s * 29, 840, 61], [8.7, 10, 4.1], stops(0x78161a, 0xc9241f), { n: 8, m: 4, ...fine });
    m.stripe(
      mirror(s, [1, 819, 68], [9, 821, 68], [17, 825, 65], [26, 831, 60]),
      (t) => 4.4 * (1 - t) + 0.45,
      0x7e1319
    );
    m.stripe(mirror(s, [44, 846, 50], [42, 832, 49], [45, 810, 46]), (t) => 4 * (1 - t), wine);
    m.leaf(mirror(s, [42, 887, 37, 14, 6], [46, 853, 44, 6, 3], [45, 837, 46, 0, 0]), charcoal);
  }
  diamond(m, [0, 817, 68], 7, 4.5, 2, 0xb92925, fine);
  // A broad peaked guan with projecting folded paper wings.
  m.lathe(
    [
      [878, 56, 58, 0, 6],
      [894, 65, 64, 0, 0],
      [933, 73, 72, 0, -4],
      [951, 52, 54, 0, -5],
      [967, 33, 41, 0, -4],
      [980, 0, 0],
    ],
    stops(black, 0x3a2a2a, 0x241a20, 0x54362d),
    {
      n: 12,
      power: 0.67,
      cap: true,
      shape: ([x, y, z], a, t) => [x, y - abs(sin(a)) * (1 - t) * 9, z],
      shade: (u) => 0.9 + 0.18 * cos(u * TAU * 6),
    }
  );
  for (const s of sides) {
    const wing = mirror(
      s,
      [48, 895, 0, 8, 5],
      [88, 899, -3, 12, 9],
      [126, 897, -15, 21, 9],
      [158, 923, -25, 12, 4],
      [170, 939, -28, 0, 0]
    );
    m.leaf(wing, stops(black, 0x422a2b, 0x301c23), { n: 3 });
    m.leaf(
      wing.map(([x, y, z, r, h]) => [x, y, z, r, -h]),
      0x302028,
      { out: [0, 0, -1], n: 2 }
    );
    m.line(mirror(s, [61, 890, 52], [49, 923, 64], [31, 962, 37], [0, 977, 8]), 1.5, 0x735142, { n: 3 });
    m.line(mirror(s, [61, 900, 9], [95, 908, 7], [138, 914, -6], [169, 939, -24]), 1.6, 0x916347, { n: 3 });
  }
  m.lathe(
    [
      [873, 58, 62, 0, 4],
      [882, 61, 65, 0, 4],
      [902, 66, 68, 0, 3],
      [906, 68, 69, 0, 2],
    ],
    stops(0x70503c, 0x140f1b, 0x18151c, 0x624333),
    { n: 14, power: 0.62, shape: ([x, y, z], a) => [x, y + cos(a * 2) * 6, z] }
  );
  m.orb([0, 979, -4], [20, 16, 17], stops(wine, 0xa8251f, coral), { n: 7, m: 4 });
  m.line(
    [
      [0, 975, 7],
      [0, 957, 49],
      [0, 934, 72],
      [0, 906, 75],
    ],
    2.4,
    blood
  );
  m.line(
    [
      [0, 972, -10],
      [0, 940, -76],
      [0, 885, -71],
    ],
    2.3,
    wine
  );
  m.use('PendulumL');
  m.line(
    [
      [102, 912, 6],
      [101, 883, 13],
      [100, 841, 18],
    ],
    2.3,
    blood
  );
  tassel(m, [100, 854, 18], 99, 9, silk);
  m.use('PendulumR');
  cabochon(m, [0, 889, -66], 11, blood, bronze, { back: true });
  tassel(m, [0, 878, -72], 117, 10, blood);
  m.use('Head');
  const paperAt = drape(
    m,
    2,
    [0, 0.14, 0.32, 0.62, 0.97, 1],
    (u, t) => [
      (u - 0.5) * 28 + sin(t * 4) * 2,
      920 - 83 * t + 2 * cos(u * PI * 3) * t,
      62 + 13 * Math.min(1, t / 0.14) + t * 6 + sin(u * PI) * 3 + sin(t * PI) * 4,
    ],
    (u, t) => (t > 0.99 ? 0x834927 : tint(0xffc873, 0.92 + 0.14 * sin(u * PI))),
    { flip: true, fine: true }
  );
  seal(m, (x, y) => paperAt(0.5 + x * 0.35, 0.05 + y * 0.87, 2), 0x921f13, { width: 2.5 });
}

export function wraith(m) {
  spirit(m, false);
  paperSkirt(m);
  m.use('Torso');
  const upper = bone('Hips', 'Torso', 606, 695);
  m.lathe(
    [
      [556, 84, 62],
      [641, 65, 44],
      [715, 66, 44],
      [754, 61, 40],
      [774, 39, 32],
      [803, 31, 32, 0, 3],
      [819, 29, 29, 0, 8],
    ],
    stops(ash, blood, ash, charcoal),
    { n: 14, bind: upper }
  );
  const collar = drape(
    m,
    32,
    [0, 0.05, 0.24, 0.34, 0.67, 0.94, 0.988, 1],
    (u, t) => {
      const a = u * TAU,
        r = (43 + 65 * t + 49 * t * t) * (1 + ribs(a, t, 10));
      return [
        sin(a) * r,
        810 - 120 * t + 26 * sin(a) ** 2 * t + 5 * sin(a * 8) - 11 * cos(a) * t,
        cos(a) * (49 + 42 * t + 8 * cos(a * 8) * t),
      ];
    },
    (u, t, k) =>
      t < 0.1
        ? blood
        : t === 1
          ? 0x7b5237
          : tint(stops(buff, 0xf3dab0, paper, buff)(u, t), 0.84 + 0.17 * cos(u * TAU * 10)),
    { loop: true, flip: true }
  );
  for (let i = 0; i < 8; i++) cloudScroll(m, collar, (i + 0.5) / 8, 0.065, 0.52, 0.38, 2.6, { metal: 0 });
  // Snap the cord and both frog closures to the actual folded paper.
  m.line(
    [0.03, 0.24, 0.34, 0.67, 0.94, 0.988, 1].map((t) => collar(0, t, 1.4)),
    2,
    wine
  );
  for (const t of [0.58, 0.37]) {
    const loop = [-0.032, -0.018, 0, 0.018, 0.032].map((u) => collar(u, t, 2.5));
    m.line(loop, 3.9, blood);
    for (const p of [loop[0], loop.at(-1)]) m.orb(p, 5.6, silk, { n: 6, m: 3, ...fine, near: true });
  }
  m.use('Hips');
  m.lathe(
    [
      [588, 78, 67],
      [596, 86, 71],
      [620, 81, 67],
      [642, 83, 68],
      [649, 78, 62],
    ],
    stops(bronze, wine, 0x45131b, blood, bronze),
    { n: 18, shape: ([x, y, z], a) => [x, y + sin(a * 2) * 8, z] }
  );
  for (const f of sides) {
    for (const s of sides) {
      m.line(mirror(s, [0, 611, 82 * f], [39, 629, 74 * f], [66, 626, 49 * f], [86, 615, 8 * f]), 6.1, blood, {
        n: 6,
      });
      m.line(mirror(s, [0, 620, 89 * f], [32, 607, 79 * f], [62, 603, 54 * f], [87, 611, 8 * f]), 3, gold, {
        n: 4,
      });
    }
    m.tube(
      [
        [0, 616, 61 * f, 13],
        [0, 616, 78 * f, 17],
        [0, 616, 87 * f, 8],
      ],
      stops(wine, blood, bronze),
      { n: 8, ...trim }
    );
    rosette(m, [0, 616, 87 * f], 18, blood, gilt, { back: f < 0 });
    m.use(f > 0 ? 'KnotL' : 'KnotR');
    m.line(
      [
        [0, 612, 80 * f],
        [0, 608, 94 * f],
        [0, 561, 108 * f],
        [0, 516, 110 * f],
        [0, 479, 133 * f],
      ],
      3,
      blood
    );
    m.ring([0, 544, 117 * f], 17, 6.5, 0xa8eeb1, { n: 14, m: 5, metal: 0.08, glow: 0.3 });
    tassel(m, [0, 502, 128 * f], 115, 12, blood);
    m.use('Hips');
  }
  for (const s of sides) {
    const a = side(s);
    const bind = (p) =>
      p.y > 540
        ? ['UpperArm' + a, 'LowerArm' + a, clamp((751 - p.y) / 156)]
        : ['LowerArm' + a, 'Sleeve' + a, clamp((540 - p.y) / 160)];
    sleeve(m, s, a, {
      shoulder: [94 * s, 726, 0],
      elbow: [152 * s, 556, -5],
      centre: [155 * s, 458, 60],
      rw: 81,
      rh: 126,
      hem: stops(0xae825d, paper, 0xeac69a, paper),
      inner: ash,
      thread: blood,
      border: 0x9f251f,
      bind,
      pattern(uv, b) {
        for (let i = 0; i < 6; i++) cloudScroll(m, uv, i / 6, 0.08, 0.68, 0.19, 3, { bind: b, metal: 0.05 });
      },
    });
    m.use('Hand' + a);
    fingers(m, s, [152 * s, 459, 111], 26, paper, { paper: true, reach: 1.25, curl: 1.18 });
    m.use('UpperArm' + a);
    const x = 132 * s;
    cabochon(m, [x, 677, 48], 14, blood, gold);
    // Ghost light: a blue-green hollow outer tongue, warm ivory core.
    m.leaf(
      mirror(
        s,
        [133, 684, 56, 2, 0],
        [138, 706, 55, 13, 4],
        [130, 724, 52, 10, 3],
        [141, 736, 49, 4, 2],
        [139, 751, 48, 0, 0]
      ),
      stops(green, jade, 0xadf8cb),
      { ...light, n: 3 }
    );
    m.leaf(mirror(s, [133, 685, 59, 0, 0], [139, 706, 61, 6, 1], [135, 723, 59, 0, 0]), 0xfff4c4, {
      ...light,
      n: 2,
    });
    m.use('Train' + a);
    const tail = bone('Train' + a, 'TrainEnd' + a, 536, 338);
    sash(
      m,
      mirror(
        s,
        [98, 737, -32, 19, 4],
        [138, 626, -61, 30, 6],
        [161, 465, -91, 32, 5],
        [183, 298, -89, 35, 5],
        [177, 214, -98, 0, 0]
      ),
      stops(ash, blood, wine),
      0x521420,
      { n: 3, bind: tail }
    );
    for (let j = 0; j < 3; j++) {
      const delta = j * 32;
      m.leaf(
        mirror(
          s,
          [139, 524, -28, 19, 4],
          [135 + delta, 412, -31, 26, 7],
          [134 + delta, 288 + j * 21, -33, 23, 9],
          [120 + delta, 245 + j * 26, -31, 1, 0]
        ),
        stops(0x201621, 0x4b3440, 0x281c27),
        { bind: tail, n: 2 }
      );
    }
  }
  courtFace(m);
}
