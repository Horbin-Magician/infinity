import {
  PI,
  TAU,
  V,
  sides,
  side,
  sin,
  cos,
  abs,
  clamp,
  tint,
  stops,
  add,
  between,
  gold,
  gilt,
  bronze,
  black,
  light,
  metal,
  trim,
  filigree,
} from './forms.mjs';
import {
  blood,
  wine,
  fine,
  mint,
  jade,
  green,
  humanoid,
  bone,
  mirror,
  cabochon,
  diamond,
  fingers,
  seal,
  sash,
} from './ornament.mjs';
import { billow, drape } from './drape.mjs';
import { boots, windHair, lapels } from './tailor.mjs';

const jadeite = 0x55cba0,
  moon = 0xa5efbf,
  teal = 0x254d4b,
  pine = 0x20322f,
  scale = 0x283739,
  shell = 0x141e24,
  dark = 0x10121a;
const ivory = 0xe6d2a5,
  boneWhite = 0xffedce,
  copper = 0xc4894b,
  brass = 0xf0bb6a,
  flesh = 0x577b66;
const chip = stops(0x163c3a, 0x388774, 0x7ee2b5, 0xdfedbf);
function crystal(m, p, q, r, o = {}) {
  const bend = add(between(p, q, 0.62), o.bend ?? [0, 0, r * 0.51]);
  m.tube(
    [
      [...p, r * 0.69, r],
      [...between(p, bend, 0.75), r, r * 1.21],
      [...bend, r * 0.81, r],
      [...q, 0],
    ],
    chip,
    {
      n: 5,
      glow: (u, t) => t ** 2 * 0.49,
      metal: 0.3,
      shade: (u, t, i) => [0.42, 1.2, 0.96, 0.49, 0.81][i % 5],
      ...o,
    }
  );
  if (!o.small)
    m.line([add(p, [0, 0, 0.84 * r]), add(bend, [0, 0, 0.86 * r]), q], (t) => r * 0.057 * (1.1 - t), moon, {
      ...light,
      n: 3,
      bind: o.bind,
    });
}

function cluster(m, p, n, rise, sign = 1) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      h = rise * (i ? 0.48 + 0.28 * cos(3.7 * i) : 1),
      p0 = i ? add(p, [cos(a) * rise * 0.32, sin(i * 7) * rise * 0.1, sin(a) * rise * 0.3]) : p;
    crystal(
      m,
      p0,
      add(p0, [sign * h * (0.45 + 0.58 * cos(a + 2)), h, h * (0.53 * sin(a) - 0.37)]),
      rise * (i ? 0.125 : 0.24),
      { small: i > 0, fine: i > 0 }
    );
  }
}

function band(m, p, q, at, width, r, c = copper, o = {}) {
  const d = V(p).distanceTo(V(q));
  m.tube(
    [
      [-0.5, 0.91],
      [-0.36, 1],
      [0.36, 1],
      [0.5, 0.91],
    ].map(([t, k]) => [...between(p, q, at + (t * width) / d), r * k]),
    stops(bronze, c, brass, bronze),
    { n: 9, ...trim, ...o }
  );
}

// Six paired arches. The last segment of each leg is a hooked toe with a
// fixed sole landmark used by the offline tripod gait solver.
export function stalker(m) {
  m.bone('Hips', 'Root', [0, 259, -107])
    .bone('Torso', 'Hips', [0, 276, -22])
    .bone('Neck', 'Torso', [0, 273, 195])
    .bone('Head', 'Neck', [0, 264, 263])
    .bone('Crest', 'Hips', [0, 374, -285]);
  m.use('Torso');
  const back = (p) => ['Torso', 'Hips', clamp((-p.z + 18) / 170)];
  m.tube(
    [
      [0, 335, -496, 0],
      [0, 314, -441, 113, 80],
      [0, 280, -332, 161, 123],
      [0, 265, -135, 192, 155],
      [0, 251, 36, 174, 132],
      [0, 258, 191, 161, 116],
      [0, 271, 264, 122, 89],
      [0, 246, 343, 0],
    ],
    stops(green, pine, 0x141b23, black),
    { n: 16, bind: back }
  );
  for (let i = 0; i < 5; i++) {
    const z = 170 - i * 124,
      y = 302 + i * 11,
      k = 1 - 0.065 * i;
    const hull = stops(shell, scale, 0x394c47, teal);
    m.tube(
      [
        [0, y + 39, z - 166, 33 * k, 38 * k],
        [0, y + 28, z - 95, 212 * k, 115 * k],
        [0, y + 26, z - 74, 215 * k, 118 * k],
        [0, y + 6, z + 6, 193 * k, 114 * k],
        [0, y - 8, z + 94, 91 * k, 64 * k],
        [0, y + 16, z + 120, 0],
      ],
      (u, t) => tint(hull(u, t), 0.78 + 0.24 * cos(u * TAU * 6)),
      { n: 12, power: 0.78, bind: back }
    );
    for (const s of sides) {
      const out = [s * 0.64, 0.74, 0];
      const ridge = mirror(
        s,
        [94 * k, y + 49, z + 32, 17, 4],
        [158 * k, y + 58, z - 47, 46, 16],
        [214 * k, y + 77, z - 94, 31, 9],
        [222 * k, y + 102, z - 176, 0, 0]
      );
      m.leaf(ridge, stops(shell, teal, scale), { out, n: 3, bind: back });
      m.line(
        mirror(
          s,
          [87 * k, y + 97, z + 37],
          [161 * k, y + 99, z - 64],
          [213 * k, y + 88, z - 98],
          [222 * k, y + 102, z - 176]
        ),
        (t) => 4 * (1.15 - t),
        i % 2 ? 0x9f824b : jadeite,
        { n: 3, ...filigree, bind: back }
      );
    }
    // A line of translucent-looking jade spines grows out of a red dorsal seam.
    const h = [93, 158, 189, 296, 138][i],
      base = [0, y + 103 * k, z - 20],
      tip = [0, base[1] + h, z - h * 0.6];
    m.use(i >= 3 ? 'Crest' : 'Torso');
    m.tube(
      [
        [...base, 38, 52],
        [0, base[1] + h * 0.29, z - 26, 33, 46],
        [0, base[1] + h * 0.55, z - h * 0.17, 24, 42],
        [0, base[1] + h * 0.78, z - h * 0.36, 12, 22],
        [...tip, 0],
      ],
      stops(0x74312b, jadeite, 0x97dac2, 0xf2eabd),
      { n: 7, glow: (u, t) => t * 0.41, shade: (u) => 0.74 + 0.24 * cos(u * TAU * 3) }
    );
    m.use('Torso');
  }
  m.line(
    [
      [0, 365, 260],
      [0, 462, 118],
      [0, 478, -70],
      [0, 474, -354],
    ],
    17,
    blood,
    { n: 6, bind: back }
  );
  for (let layer = 0; layer < 4; layer++) {
    const z = 161 - 125 * layer,
      h = 453 + layer * 5,
      k = 1 - 0.071 * layer;
    for (const s of sides) {
      const cap = mirror(
        s,
        [13, h - 29, z + 53, 6, 1],
        [78 * k, h, z + 15, 36, 12],
        [147 * k, h - 12, z - 38, 46, 18],
        [194 * k, h - 35, z - 104, 33, 15],
        [226 * k, h - 19, z - 167, 0, 0]
      );
      m.leaf(cap, stops(wine, 0x202c35, 0x37463d, shell), {
        n: 4,
        axis: [0, 0.3, 1],
        out: [s * 0.36, 0.91, 0.16],
        bind: back,
      });
      m.line(
        mirror(
          s,
          [22, h - 14, z + 46],
          [78 * k, h + 11, z + 46],
          [150 * k, h + 6, z + 4],
          [192 * k, h - 23, z - 71],
          [226 * k, h - 19, z - 167]
        ),
        (t) => 3.7 * (1.17 - t * 0.7),
        layer % 2 ? 0x95b89c : copper,
        { n: 3, ...filigree, bind: back }
      );
      m.line(mirror(s, [26, h - 4, z + 24], [29, h + 8, z - 35], [45, h + 8, z - 85]), 5, wine, {
        near: true,
        bind: back,
      });
    }
    const w = 174 - 32 * layer,
      y = 347 - layer * 26;
    m.leaf(
      [
        [0, y + 43, -451 - layer * 9, w * 0.51, 18],
        [0, y, -505 + layer * 4, w, 33],
        [0, y - 42, -492 + layer * 4, w * 0.68, 21],
        [0, y - 63, -461, 1, 0],
      ],
      stops(scale, teal, 0x111a1f),
      { out: [0, 0, -1], n: 5, bind: 'Hips' }
    );
  }
  m.use('Head');
  m.tube(
    [
      [0, 271, 167, 112, 87],
      [0, 278, 229, 163, 126],
      [0, 278, 291, 174, 123],
      [0, 254, 374, 135, 94],
      [0, 204, 451, 74, 75],
      [0, 145, 502, 0],
    ],
    stops(green, scale, 0x202728, dark),
    { n: 14, power: 0.78 }
  );
  // Overhanging brow and two secondary eyelids around the glowing eye slit.
  m.leaf(
    [
      [0, 375, 244, 51, 15],
      [0, 369, 327, 121, 29],
      [0, 326, 407, 105, 31],
      [0, 275, 461, 55, 16],
      [0, 224, 490, 0, 0],
    ],
    stops(shell, 0x48544a, teal, 0x161e23),
    { out: [0, 0.6, 0.8], axis: [1, 0, 0], n: 6 }
  );
  diamond(m, [0, 299, 481], 17, 36, 9, brass, trim);
  for (const s of sides) {
    const a = side(s);
    m.bone('Jaw' + a, 'Head', [s * 83, 193, 385]);
    const out = [s * 0.46, 0.13, 0.89];
    const eye = mirror(
      s,
      [11, 222, 477, 0, 0],
      [48, 243, 464, 15, 5],
      [97, 278, 431, 18, 6],
      [144, 308, 365, 0, 0]
    );
    const eyelid = (dy, dz, w) => eye.map(([x, y, z, r, d]) => [x, y + dy, z + dz, w * r, d]);
    m.leaf(eyelid(0, 0, 1.87), 0x080f17, { out, n: 3 });
    m.leaf(eyelid(0, 9, 0.62), stops(0x19b692, mint, jade), { ...light, out, n: 3 });
    m.leaf(eyelid(26, -4, 1), stops(copper, scale, teal), { ...metal, out, n: 3 });
    m.line(
      mirror(s, [4, 212, 481], [67, 259, 464], [115, 308, 413], [155, 335, 340]),
      (t) => 4.3 * (1 - t * 0.5),
      copper,
      trim
    );
    m.leaf(
      mirror(s, [75, 192, 428, 16, 8], [133, 218, 396, 27, 13], [157, 247, 321, 22, 9], [208, 321, 255, 0, 0]),
      stops(bronze, copper, scale),
      { out, n: 3 }
    );
    m.leaf(
      mirror(
        s,
        [0, 174, 494, 3, 1],
        [35, 191, 469, 15, 9],
        [104, 225, 437, 18, 7],
        [135, 236, 406, 9, 8],
        [155, 265, 385, 0, 0]
      ),
      stops(black, 0x344442, teal, copper),
      { out, n: 3 }
    );
    m.leaf(
      mirror(
        s,
        [0, 299, 477, 1, 1],
        [48, 335, 449, 13, 6],
        [94, 355, 398, 19, 11],
        [128, 369, 354, 16, 6],
        [182, 404, 298, 0, 0]
      ),
      stops(0x334743, scale, 0x273039),
      { out: [s * 0.33, 0.65, 0.71], n: 4 }
    );
    m.line(
      mirror(s, [5, 289, 478], [59, 321, 452], [95, 351, 410], [132, 362, 366], [182, 404, 299]),
      (t) => 5.4 * (1 - t * 0.84),
      stops(copper, 0x624637, moon),
      { n: 3, ...trim }
    );
    m.line(mirror(s, [11, 209, 489], [41, 214, 480], [64, 223, 464], [71, 213, 457]), 3.2, brass, {
      n: 3,
      ...trim,
    });
    m.orb([151 * s, 275, 330], [24, 33, 34], stops(green, jade, moon), { n: 8, m: 4, glow: 0.7 });
    m.use('Jaw' + a);
    m.tube(
      mirror(
        s,
        [81, 206, 388, 24, 32],
        [93, 175, 412, 35, 26],
        [124, 138, 444, 28, 23],
        [104, 84, 483, 18, 16],
        [47, 29, 548, 0]
      ),
      stops(bronze, ivory, boneWhite, 0xc9bb94),
      { n: 8, power: 0.73 }
    );
    m.tube(mirror(s, [67, 189, 428, 13], [72, 132, 463, 11], [55, 103, 486, 0]), ivory, { n: 5, ...fine });
    m.use('Hips');
    crystal(m, ...mirror(s, [108, 369, -320], [230, 511, -542]), 39, { bend: [0, 23, 0] });
    cluster(m, [s * 138, 340, -278], 4, 102, s);
    for (let i = 0; i < 3; i++) {
      const suffix = a + i;
      const [hip, knee, heel, toe] = mirror(
        s,
        ...[
          [
            [123, 232, 143],
            [332, 436, 299],
            [447, 154, 408],
            [499, 0, 520],
          ],
          [
            [164, 218, -56],
            [458, 381, -61],
            [574, 123, -41],
            [635, 0, 53],
          ],
          [
            [140, 255, -240],
            [339, 442, -391],
            [466, 144, -440],
            [519, 0, -543],
          ],
        ][i]
      );
      const parent = i === 2 ? 'Hips' : 'Torso';
      m.bone('Coxa' + suffix, parent, hip)
        .bone('Shin' + suffix, 'Coxa' + suffix, knee)
        .bone('Claw' + suffix, 'Shin' + suffix, heel);
      m.use('Coxa' + suffix);
      m.orb(hip, [71, 64, 64], shell, { n: 8, m: 4 });
      const elbow = add(between(hip, knee, 0.31), [0, -14, 0]);
      m.tube(
        [
          [...hip, 47],
          [...elbow, 56],
          [...between(hip, knee, 0.63), 38],
          [...knee, 52],
        ],
        stops(black, 0x273734, dark, scale),
        { n: 8 }
      );
      band(m, hip, knee, 0.26, 21, 59, bronze, { near: true });
      m.use('Shin' + suffix);
      m.orb(knee, [55, 56, 53], scale, { n: 8, m: 4, power: 0.76 });
      const middle = add(between(knee, heel, 0.48), [s * 30, 0, i === 0 ? 27 : -16]);
      m.tube(
        [
          [...add(knee, [0, 43, 0]), 0],
          [...knee, 51, 57],
          [...between(knee, middle, 0.6), 40, 45],
          [...middle, 39, 50],
          [...add(middle, [-s * 9, -21, 0]), 24, 30],
          [...heel, 30],
        ],
        stops(dark, scale, 0x253538, 0x36725e),
        { n: 7, power: 0.78 }
      );
      band(m, knee, middle, 0.26, 29, 56, copper);
      const front = i === 2 ? -1 : 1,
        out = [0.46 * s, 0.09, 0.88 * front];
      const corner = (p, x, y, z, w, d) => [...add(p, [s * x, y, z * front]), w, d];
      const crown = [
        corner(knee, -13, 84, 9, 0, 0),
        corner(knee, 3, 39, 31, 29, 10),
        corner(knee, 14, 6, 49, 52, 13),
        corner(knee, 23, -22, 52, 39, 10),
        corner(knee, 32, -61, 46, 0, 0),
      ];
      m.leaf(crown, stops(green, scale, shell, 0x365951), { n: 4, out });
      m.stripe(
        crown.map(([x, y, z, w, d]) => [x + s * d * 0.5, y, z + front * (d + 3)]),
        (t) => 2 + 11 * sin(t * PI),
        copper,
        { out, ...trim }
      );
      band(m, knee, middle, 0.42, 22, 53, wine, { metal: 0.16, near: true });
      const spur = [
        corner(middle, -26, 49, 27, 12, 4),
        corner(middle, 0, 5, 36, 34, 11),
        corner(middle, 43, -26, 17, 24, 10),
        corner(middle, 57, -98, 4, 0, 0),
      ];
      m.leaf(spur, stops(0x34544d, scale, pine, jadeite), { n: 3, out });
      m.leaf(
        [
          corner(middle, 14, -12, 17, 19, 5),
          corner(heel, -4, 10, 19, 28, 16),
          corner(heel, 16, -31, 19, 20, 7),
          corner(toe, -2, 7, 0, 0, 0),
        ],
        stops(scale, green, 0x7fbfa4, ivory),
        { n: 3, out }
      );
      m.line(
        [
          add(middle, [s * 9, 13, 45 * front]),
          add(heel, [s * 6, 12, 35 * front]),
          add(heel, [s * 21, -31, 27 * front]),
        ],
        (t) => 3.9 - 2 * t,
        0x70b39a,
        { n: 3, near: true }
      );
      m.use('Claw' + suffix);
      m.tube(
        [
          [...add(heel, [0, 29, 0]), 24],
          [...heel, 33, 38],
          [...add(between(heel, toe, 0.44), [s * 13, 9, 0]), 22, 29],
          [...toe, 0],
        ],
        stops(teal, 0x58977e, moon, ivory),
        { n: 6, power: 0.73 }
      );
      if (i !== 1) {
        m.bone('Tie' + suffix, 'Coxa' + suffix, between(hip, knee, 0.8)).use('Tie' + suffix);
        const pt = between(hip, knee, 0.8);
        band(m, hip, knee, 0.8, 24, 52, blood, { metal: 0 });
        sash(
          m,
          [
            [...pt, 19, 6],
            [...add(pt, [-s * 13, -84, 11]), 18, 6],
            [...add(pt, [s * 16, -172, 31]), 13, 5],
            [...add(pt, [0, -229, 23]), 0, 0],
          ],
          stops(wine, blood, 0x7e2320),
          null,
          { n: 3 }
        );
      }
      m.use('Hips');
    }
    m.use('Head');
  }
}

const gauze = 0xcaba94,
  linen = 0xeee0c1,
  patina = 0x688e76,
  leather = 0x422e28;
function mask(m) {
  m.use('Head');
  m.lathe(
    [
      [822, 18, 21, 0, 75],
      [846, 38, 42, 0, 64],
      [883, 53, 55, 0, 63],
      [918, 57, 56, 0, 55],
      [954, 49, 50, 0, 54],
      [968, 9, 9, 0, 45],
    ],
    stops(pine, 0x84735a, 0xc19664, pine),
    { n: 12, power: 0.77 }
  );
  // Deep hood cut open in front; the edge rolls out behind the temples.
  m.grid(
    20,
    5,
    (u, t, i, k) => {
      const a = (u * 2 - 1) * PI * (1 - 0.365 * t ** 0.74);
      const [y, w, d, z] = [
        [1003, 0, 0, 47],
        [978, 51, 81, 46],
        [951, 67, 89, 37],
        [903, 79, 97, 26],
        [859, 97, 107, 16],
        [844, 73, 95, 13],
      ][k];
      return [w * sin(a), y + abs(sin(a)) * 10 * t, z - d * cos(a)];
    },
    (u, t, i) =>
      i === 0 || i === 20
        ? bronze
        : tint(stops(0x121721, 0x323132, 0x252727, 0x4c3d30)(u, t), 0.9 + 0.2 * sin(u * TAU * 7)),
    { flip: false }
  );
  for (const s of sides) {
    const r = s > 0 ? 20 : 24,
      lens = [s * 22, 914, 110];
    m.roundel(lens, r + 3, 12, black, metal);
    m.orb(
      add(lens, [0, 0, 10]),
      [r * 0.87, r * 0.87, r * 0.49],
      stops(0x123935, green, s > 0 ? jade : jadeite, moon),
      { n: 10, m: 5, glow: s > 0 ? 0.88 : 0.39 }
    );
    m.ring(add(lens, [0, 0, 14]), r, 3.8, copper, { n: 14 });
    m.orb(add(lens, [-5, 4, 20]), 3.8, boneWhite, { n: 5, m: 3, ...light });
    m.line(mirror(s, [35, 920, 113], [53, 919, 89], [61, 914, 42], [46, 912, 8]), 5.4, leather);
  }
  m.line(
    [
      [-12, 920, 127],
      [0, 924, 131],
      [13, 920, 127],
    ],
    2.3,
    brass,
    trim
  );
  // Bronze respirator with a ridged central grille.
  m.tube(
    [
      [0, 872, 83, 46, 38],
      [0, 872, 109, 37, 35],
      [0, 877, 132, 22, 25],
      [0, 875, 144, 14, 18],
    ],
    stops(black, 0x4c4032, dark),
    { n: 10, power: 0.76, cap: true }
  );
  for (const s of sides) {
    m.tube(
      mirror(s, [23, 871, 103, 21], [42, 874, 112, 23], [49, 876, 116, 21], [54, 878, 119, 14]),
      stops(black, bronze, brass, shell),
      { n: 9, ref: [0, 1, 0], cap: true, ...metal }
    );
    m.line(mirror(s, [8, 854, 137], [14, 873, 144], [9, 896, 139], [0, 902, 136]), 2.5, brass, trim);
  }
  for (let j = 0; j < 4; j++)
    m.line(
      [
        [-10, 861 + j * 8, 144],
        [0, 863 + j * 8, 147],
        [10, 861 + j * 8, 144],
      ],
      2.1,
      copper,
      filigree
    );
  windHair(m, [0, 914, 72], 0.86);
  for (const s of sides) {
    m.line(mirror(s, [0, 996, 71], [30, 978, 110], [46, 947, 99], [66, 897, 74], [94, 868, 55]), 2.1, copper, {
      n: 3,
      ...trim,
    });
    for (let i = 0; i < 3; i++)
      m.leaf(
        mirror(
          s,
          [13, 972 - i * 4, 103, 7, 2],
          [29 + i * 9, 966 - i * 4, 117, 8, 5],
          [49 + i * 12, 951 - i * 3, 106, 7, 4],
          [44 + i * 19, 931 - i * 6, 101, 0, 0]
        ),
        stops(black, 0x30252b, dark),
        { n: 3, ...fine }
      );
  }
}

function bandagedArm(m, s) {
  const a = side(s);
  const [shoulder, elbow, wrist] = mirror(s, [111, 784, 0], [156, 623, 2], [189, 476, 53]);
  const fit = bone('UpperArm' + a, 'LowerArm' + a, 674, 593);
  m.use('UpperArm' + a);
  m.tube(
    [
      [...shoulder, 38],
      [...add(shoulder, [s * 19, -58, 5]), 34],
      [...elbow, 29],
      [...between(elbow, wrist, 0.28), 37, 34],
      [...between(elbow, wrist, 0.66), 24],
      [...wrist, 16],
    ],
    stops(green, pine, 0x2a483e, flesh, patina),
    { n: 9, bind: fit }
  );
  m.tube(
    mirror(
      s,
      [86, 811, 2, 17, 29],
      [113, 788, 3, 51, 57],
      [131, 717, 9, 42, 50],
      [137, 679, 9, 52, 54],
      [139, 674, 9, 46, 46]
    ),
    stops(gauze, linen, 0x9e8667, linen, 0x726550),
    { n: 11, shade: (u, t) => 0.87 + 0.19 * sin(u * TAU * 4 + t * 2), bind: fit }
  );
  for (let i = 0; i < 3; i++) {
    const y = 666 - i * 37 + (s > 0 ? 0 : 13),
      x = (141 + i * 10) * s;
    m.lathe(
      [
        [y - 22, 29 + i * 4, 36, x + s * 9, 12],
        [y - 11, 43 + i, 48, x + s * 5, 12],
        [y + 11, 41 + i, 46, x, 10],
        [y + 21, 33, 32, x, 6],
      ],
      stops(0x8c7c5d, linen, gauze, 0xbaad8c),
      { n: 9, ...fine, bind: fit, shape: ([x, h, z], a) => [x, h + sin(a + 2.3 * i) * 14, z] }
    );
  }
  m.lathe(
    [
      [575, 23, 23, s * 179, 7],
      [585, 37, 40, s * 165, 9],
      [619, 41, 42, s * 159, 6],
      [649, 39, 39, s * 152, 7],
      [674, 34, 33, s * 144, 10],
    ],
    stops(pine, gauze, 0xa69e7f, 0x6d7256),
    { n: 10, bind: fit }
  );
  m.use('LowerArm' + a);
  const r = s < 0 ? 1.18 : 0.86;
  m.tube(
    mirror(
      s,
      [166, 577, 22, 35, 29],
      [171, 543, 30, 27, 27],
      [181, 504, 39, 17 * r, 19],
      [190, 471, 55, 17, 15]
    ),
    stops(pine, green, 0x689077, flesh),
    { n: 10, shade: (u, t) => 0.83 + 0.17 * sin(TAU * u * 4 + t * 3) }
  );
  for (let j = 0; j < 3; j++) {
    const z = 44 + j * 10;
    m.line(
      mirror(s, [157 + 7 * j, 555, 50], [172 + j * 9, 528, z], [175 + j * 11, 491, 59], [181 + j * 9, 465, 72]),
      (t) => 1 + 2 * sin(t * PI),
      j === 1 ? 0x82b89a : pine,
      { n: 3, near: true }
    );
  }
  cluster(m, [s * 184, 545, 35], 3, 40 * r, s);
  m.use('Hand' + a);
  fingers(m, s, wrist, 23 * r, flesh, { reach: 1.23, curl: 1.4, nail: 0x284538 });
  if (s < 0) {
    m.bone('Bandage', 'LowerArmR', [-181, 570, 12]).use('Bandage');
    sash(
      m,
      billow(
        [
          [-173, 581, 13, 15, 4],
          [-220, 538, 21, 16, 6],
          [-235, 498, 18, 9, 4],
          [-263, 448, 1, 12, 5],
          [-249, 409, 9, 0, 0],
        ],
        13
      ),
      stops(gauze, patina, gauze, teal),
      null,
      { n: 3 }
    );
  }
}

function vials(m) {
  m.bone('Vials', 'Hips', [-72, 628, 52]).use('Vials');
  for (let i = 0; i < 2; i++) {
    const p = [-73 - i * 36, 587 - i * 9, 88 - i * 25],
      q = add(p, [-18, -77, 16]);
    m.line([[-60 - i * 23, 634, 61 - i * 10], add(p, [0, 16, 0]), p], 3, copper, trim);
    m.tube(
      [
        [...p, 15],
        [...between(p, q, 0.27), 15],
        [...between(p, q, 0.65), 15],
        [...q, 13],
      ],
      stops(green, 0x82e0b1, 0x3e8e73, pine),
      { n: 9, glow: 0.41, shade: (u) => 0.74 + 0.28 * cos(TAU * u * 3) }
    );
    band(m, p, q, 0.04, 16, 20, brass);
    band(m, p, q, 0.95, 15, 19, copper);
    m.line([add(p, [-5, -5, 15]), add(q, [-3, 5, 15])], 1.65, mint, { n: 3, ...light });
  }
  for (let i = 0; i < 3; i++) {
    const p = [-16 - i * 37, 606 - i * 32, 85 + i * 7];
    const tag = add(p, [8 - i * 9, -75, 26]);
    m.line([p, between(p, tag, 0.64), tag], 1.7, gold, trim);
    const uv = drape(
      m,
      2,
      [0, 0.45, 0.94, 1],
      (u, t) => add(tag, [(u - 0.5) * 23 - t * 9, -75 * t, 11 * t + 2 * sin(PI * u)]),
      (u, t) => (t > 0.97 ? copper : 0x9f2823),
      { flip: true, ...fine }
    );
    seal(m, (x, y) => uv(0.5 + x * 0.32, 0.1 + y * 0.77, 1.6), copper, { near: true, width: 1.7 });
  }
}

export function zombie(m) {
  const leg = [
    [54, 511, 0],
    [69, 290, 28],
    [75, 55, -8],
  ];
  humanoid(m, {
    hip: [0, 514, 0],
    waist: [0, 632, 0],
    neck: [0, 803, 12],
    head: [0, 851, 47],
    leg,
    arm: [
      [111, 784, 0],
      [156, 623, 2],
      [189, 476, 53],
    ],
    coat: [
      [53, 608, 48],
      [53, 608, -48],
    ],
  });
  m.use('Hips');
  m.lathe(
    [
      [455, 68, 47],
      [478, 84, 59],
      [542, 78, 54],
      [619, 75, 54],
      [663, 72, 49],
    ],
    stops(dark, pine, shell, teal),
    { n: 14, cap: true }
  );
  const fit = bone('Hips', 'Torso', 578, 686);
  m.use('Torso');
  m.lathe(
    [
      [598, 74, 58],
      [652, 82, 59],
      [704, 103, 65],
      [774, 122, 68],
      [799, 109, 58],
      [814, 63, 45],
      [858, 45, 43, 0, 29],
    ],
    stops(black, teal, scale, pine),
    { n: 18, bind: fit }
  );
  m.lathe(
    [
      [787, 78, 61, 0, 11],
      [804, 58, 61, 0, 19],
      [849, 58, 57, 0, 24],
      [861, 61, 56, 0, 25],
      [866, 54, 48, 0, 28],
    ],
    stops(pine, teal, shell, bronze),
    { n: 13 }
  );
  m.line(
    [
      [0, 636, 60],
      [0, 719, 69],
      [0, 778, 68],
      [0, 814, 82],
      [0, 859, 86],
    ],
    2.2,
    copper,
    trim
  );
  for (const y of [657, 706, 767]) {
    m.line(
      [
        [-24, y, 68],
        [0, y, 74],
        [24, y, 68],
      ],
      3.3,
      copper,
      trim
    );
    for (const s of sides) {
      diamond(m, [s * 22, y, 69], 8, 9, 3, brass, trim);
      diamond(m, [s * 22, y, 72], 4, 5, 2, leather, fine);
    }
  }
  for (const s of sides) {
    const a = side(s);
    boots(m, s, { leg, cloth: 0x303032, shade: 0x182427 });
    const bind = (p) => ['Hips', (p.z > 0 ? 'Panel' : 'Tail') + a, clamp((604 - p.y) / 180)];
    const coat = lapels(m, s, stops(0x918573, linen, 0xd2bc99, linen, gauze), 0x978969, 0.22, bind);
    for (const j of [1, 6, 10, 14, 18]) {
      const u = (j + (s > 0 ? 0.5 : 0)) / 20;
      const pos = coat(u, 0.973, 1.5);
      const normal = [s * sin(u * PI), 0, cos(u * PI)];
      m.leaf(
        [
          [...coat(u, 0.875, 1.9), 0, 0],
          [...pos, 7, 1],
          [...add(pos, [s * 3, -23 - abs(sin(j * 4)) * 29, -5]), 0, 0],
        ],
        stops(patina, gauze, 0xb8aa83),
        { out: normal, n: 2, bind }
      );
    }
    const centre = (u, t) => coat(1 - u, t, 3);
    // Split seal medallion follows the two back panels separately.
    m.line(
      Array.from({ length: 14 }, (_, i) =>
        centre(sin((i * PI) / 13) * 0.18, 0.488 + 0.148 * cos((i * PI) / 13))
      ),
      3.3,
      patina,
      { n: 4, near: true, bind }
    );
    for (const path of [
      [
        [0, 0.42],
        [0.13, 0.42],
        [0.13, 0.48],
        [0.04, 0.48],
        [0.04, 0.45],
        [0.08, 0.45],
      ],
      [
        [0, 0.585],
        [0, 0.516],
        [0.12, 0.516],
        [0.1, 0.565],
        [0.05, 0.566],
        [0.05, 0.535],
      ],
    ])
      m.line(
        path.map((p) => centre(...p)),
        3.2,
        patina,
        { n: 4, near: true, bind }
      );
    if (s > 0) {
      const phi = (t) => [0.126 + 0.077 * sin(t * TAU), 0.685 + 0.098 * cos(t * TAU)];
      const points = Array.from({ length: 25 }, (_, i) => coat(...phi(i / 24), 4));
      m.line(points, 3.9, patina, { n: 3, near: true, bind });
      seal(m, (x, y) => coat(0.128 + 0.05 * x, 0.621 + 0.124 * y, 3.6), patina, {
        near: true,
        width: 4.6,
        bind,
        out: [0.71, 0, 0.71],
      });
    }
    m.use('Torso');
    drape(
      m,
      13,
      [0, 0.146, 0.29, 0.58, 0.87, 1],
      (u, t) => {
        const b = (0.41 - 0.26 * t + u * (PI - 0.41 + 0.26 * t)) * s;
        return [
          sin(b) * (83 + 40 * sin(PI * t ** 0.72)),
          814 - 194 * t + 9 * cos(b) * t + 6 * cos(3 * b),
          cos(b) * (61 + 21 * sin(t * 2.5)) + 1,
        ];
      },
      (u, t) => tint(stops(gauze, linen, 0xa89571)(u, t), 0.94 + 0.12 * sin(6 * TAU * u)),
      { flip: s > 0, bind: fit }
    );
    const lapel = mirror(
      s,
      [57, 815, 33, 18, 6],
      [76, 782, 51, 41, 8],
      [71, 741, 69, 36, 8],
      [55, 674, 70, 19, 6],
      [42, 636, 63, 0, 0]
    );
    m.leaf(lapel, stops(0xa29173, linen, gauze, linen), { n: 4, bind: fit });
    m.leaf(
      mirror(s, [47, 857, 14, 0, 0], [64, 830, 26, 23, 6], [71, 794, 60, 25, 6], [32, 761, 75, 0, 0]),
      stops(gauze, linen, gauze),
      { n: 3 }
    );
    m.line(
      mirror(s, [61, 848, 14], [43, 797, 57], [38, 752, 76], [41, 706, 78], [42, 626, 64]),
      1.7,
      0x816b4d,
      { near: true, n: 3, bind: fit }
    );
    cluster(m, [s * 115, 795, -23], s < 0 ? 6 : 4, s < 0 ? 82 : 55, s);
    bandagedArm(m, s);
  }
  m.use('Torso');
  for (const s of sides) {
    m.line(mirror(s, [0, 804, -61], [32, 785, -74], [68, 774, -65], [98, 773, -48]), 2.4, 0x9c8a67, { n: 3 });
    m.stripe(mirror(s, [0, 730, -86], [34, 722, -83], [76, 712, -66], [95, 708, -54]), 14, leather, {
      out: [0, 0, -1],
    });
    m.stripe(mirror(s, [6, 724, -86], [51, 690, -81], [76, 667, -58]), 9, leather, { out: [0, 0, -1] });
  }
  cabochon(m, [0, 728, -86], 15, jadeite, copper, { back: true });
  m.stripe(
    [
      [-51, 669, 70],
      [-1, 695, 80],
      [52, 734, 84],
    ],
    23,
    gauze
  );
  m.stripe(
    [
      [-47, 674, 71],
      [0, 704, 81],
      [53, 742, 85],
    ],
    3,
    patina
  );
  m.stripe(
    [
      [78, 777, 69],
      [82, 728, 82],
      [84, 711, 83],
    ],
    15,
    0xa02e26
  );
  m.use('Hips');
  m.lathe(
    [
      [589, 101, 82],
      [594, 108, 88],
      [633, 107, 88],
      [641, 101, 84],
    ],
    stops(0x301d22, leather, 0x604634, bronze),
    { n: 18, shape: ([x, h, z], a) => [x, h + 6 * sin(a), z] }
  );
  for (const s of sides) {
    for (const f of sides) {
      m.line(
        mirror(s, [25, 628, 86 * f], [49, 633, 78 * f], [83, 636, 61 * f], [106, 636, 22 * f]),
        1.5,
        bronze,
        filigree
      );
      m.line(mirror(s, [22, 601, 88 * f], [67, 598, 69 * f], [98, 592, 37 * f]), 1.3, bronze, filigree);
      for (let i = 0; i < 3; i++)
        m.orb([s * (34 + 19 * i), 614 + s * 4, f * (86 - 3 * i - 3 * i * i)], 3.4, i === 1 ? gold : bronze, {
          m: 3,
          n: 5,
          ...filigree,
        });
    }
  }
  m.roundel([0, 617, 88], 25, 8, leather, metal);
  m.ring([0, 617, 97], 21, 3.2, gold);
  seal(m, (x, y) => [x * 12, 631 - y * 27, 99], copper, { near: true, width: 2.5 });
  vials(m);
  mask(m);
}

// The swept plates curve down towards the outside of each shoulder. Angular
// meanders follow the actual triangle surface, including its lower rolled lip.
function pauldron(m, s) {
  const fit = (p) => ['Torso', 'UpperArm' + side(s), clamp((abs(p.x) - 187) / 104)];
  for (let i = 0; i < 3; i++) {
    const cx = (243 - i * 21) * s,
      cy = 690 + i * 52;
    const uv = drape(
      m,
      22,
      [0, 0.09, 0.12, 0.41, 0.63, 0.84, 0.9, 0.973, 1],
      (u, t) => {
        const a = (u - 0.5) * PI * 1.41,
          arc = t * 1.12;
        const w = 34 + sin(arc) * 117;
        return [
          cx + s * (w * cos(a) - 12 * t),
          cy + 43 - 129 * (1 - cos(arc)) - 38 * (1 - cos(a)) - 17 * t * sin(2 * a) ** 2,
          (w + 10) * sin(a) + 4,
        ];
      },
      (u, t, j, k) =>
        k === 0 || k >= 6 || !j || j === 22
          ? stops(bronze, copper, brass, bronze)(u, k === 7 ? 0.63 : 0.3)
          : tint(stops(shell, scale, 0x3c3933, 0x1e2629)(u, t), 0.84 + 0.15 * cos(TAU * (u * 8 + t * 0.1))),
      { flip: s < 0, bind: fit, metal: 0.74 }
    );
    for (const f of sides) {
      const base = f > 0 ? 0.82 : 0.18;
      const stroke = (points, w, c) =>
        m.line(
          points.map(([u, t]) => uv(base + f * u, t, 4)),
          w,
          c,
          { n: 3, ...filigree, bind: fit }
        );
      stroke(
        [
          [-0.073, 0.31],
          [-0.073, 0.71],
          [0.061, 0.71],
          [0.061, 0.41],
          [-0.008, 0.41],
          [-0.008, 0.565],
          [0.023, 0.565],
        ],
        3.9,
        copper
      );
      stroke(
        [
          [0.097, 0.34],
          [0.097, 0.77],
          [0.16, 0.77],
        ],
        2.9,
        gold
      );
      m.orb(uv(base + f * 0.137, 0.36, 4), 6, brass, { n: 5, m: 3, ...filigree, bind: fit });
    }
  }
}

function taotie(m) {
  m.use('Head');
  m.lathe(
    [
      [756, 51, 51, 0, 104],
      [777, 78, 73, 0, 96],
      [831, 96, 92, 0, 90],
      [909, 112, 96, 0, 79],
      [950, 97, 84, 0, 65],
      [970, 71, 67, 0, 50],
      [982, 0, 0, 0, 49],
    ],
    stops(black, pine, 0x1a2327, shell),
    { n: 16, power: 0.63, shade: (u) => 0.87 + 0.18 * cos(u * TAU * 6) }
  );
  m.lathe(
    [
      [754, 39, 29, 0, 165],
      [768, 56, 36, 0, 174],
      [822, 58, 34, 0, 175],
      [862, 43, 22, 0, 170],
    ],
    stops(0x302c27, 0x0a1219, 0x322820),
    { n: 12, power: 0.54 }
  );
  for (let i = -3; i <= 3; i++) {
    const x = i * 12;
    m.line(
      [
        [x * 0.86, 764 + abs(i) * 2, 211 - i * i],
        [x, 790, 215 - i * i],
        [x, 825, 216 - i * i],
        [x * 0.91, 840, 211 - i * i],
      ],
      3.8,
      i % 3 ? 0x525347 : bronze,
      { ...trim, n: 5 }
    );
  }
  m.tube(
    [
      [0, 887, 57, 108, 90],
      [0, 905, 51, 124, 102],
      [0, 943, 43, 123, 102],
      [0, 972, 31, 84, 82],
      [0, 989, 18, 0],
    ],
    stops(black, 0x493d30, 0x243639, scale),
    { n: 14, power: 0.66, ...metal }
  );
  for (const s of sides) {
    const out = [s * 0.47, 0, 0.88];
    // The bronze horn sweeps outward, then turns up and inward at the tip.
    const horn = mirror(
      s,
      [0, 887, 217, 27, 12],
      [61, 899, 201, 26, 17],
      [119, 915, 148, 28, 27],
      [148, 935, 82, 21, 16],
      [149, 959, 43, 15, 12],
      [124, 988, 23, 0, 0]
    );
    m.tube(horn, stops(0x7f4722, brass, copper, brass), { ...metal, n: 8, power: 0.71, ref: [0, 1, 0] });
    m.tube(
      horn.map(([x, y, z, w, d]) => [x - s * 5, y - 19, z - 9, w * 0.86, d * 0.91]),
      stops(black, scale, 0x292d2e),
      { n: 7, ref: [0, 1, 0] }
    );
    m.line(mirror(s, [0, 892, 230], [58, 905, 218], [114, 919, 180], [155, 934, 95]), 3.5, gilt, trim);
    const slit = mirror(
      s,
      [9, 849, 209, 1, 0],
      [29, 852, 206, 18, 4],
      [78, 864, 180, 21, 4],
      [104, 883, 149, 0, 0]
    );
    m.leaf(slit, 0x070f18, { out, n: 3 });
    m.leaf(
      slit.map(([x, y, z, w, d]) => [x, y, z + 4, w * 0.46, d + 1]),
      stops(0x20b28c, 0xd0ffe0, jade),
      { out, n: 3, ...light }
    );
    m.leaf(
      mirror(
        s,
        [22, 842, 199, 6, 4],
        [70, 827, 177, 31, 13],
        [111, 844, 142, 44, 17],
        [126, 867, 91, 35, 13],
        [111, 916, 26, 0, 0]
      ),
      stops(black, 0x393732, shell),
      { out, n: 4, ...metal }
    );
    m.line(
      mirror(
        s,
        [39, 795, 209],
        [40, 821, 213],
        [74, 832, 194],
        [92, 828, 182],
        [93, 806, 178],
        [71, 799, 194],
        [69, 816, 195],
        [78, 816, 189]
      ),
      5,
      copper,
      { ...trim, n: 4, angle: 0.75 }
    );
    m.line(
      mirror(
        s,
        [95, 853, 172],
        [114, 852, 153],
        [113, 877, 151],
        [95, 882, 169],
        [98, 868, 171],
        [105, 868, 164]
      ),
      5,
      bronze,
      trim
    );
    m.tube(
      mirror(s, [68, 814, 185, 13], [61, 797, 201, 15], [51, 774, 217, 12], [31, 752, 231, 0]),
      stops(0x82603e, ivory, boneWhite),
      { n: 6, power: 0.72 }
    );
    m.line(mirror(s, [78, 905, 185], [74, 947, 136], [56, 977, 99], [43, 987, 18]), 10, bronze, {
      n: 6,
      ...metal,
    });
  }
  diamond(m, [0, 898, 232], 15, 24, 5, brass, trim);
  diamond(m, [0, 900, 238], 6, 13, 4, jade, light);
}

function reactor(m) {
  m.bone('weakspot', 'Torso', [0, 645, 165]);
  m.use('weakspot');
  m.roundel([0, 645, 142], 103, 45, shell, { n: 20, ...metal });
  m.roundel([0, 645, 173], 86, 29, stops(bronze, copper, 0x613c2a), { n: 20, ...metal });
  m.ring([0, 645, 195], 82, 7.5, brass, { n: 22, m: 5 });
  m.ring([0, 645, 200], 60, 9, bronze, { n: 20, m: 5 });
  // A domed, layered amber lens. Dark outer meniscus, lit heart and glints.
  m.orb([0, 645, 202], [57, 57, 33], stops(0xffcf58, 0xe5771c, 0xffbd32, 0x9f4214), { n: 16, m: 9, glow: 0.9 });
  m.orb([-21, 673, 228], [10, 7, 5], 0xfff9cd, { n: 7, m: 3, ...light });
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12,
      p = (r, z) => [r * sin(a), 645 + r * cos(a), z];
    m.orb(p(92, 188), 5.6, brass, { n: 6, m: 3, ...filigree });
    if (i % 3 === 0) m.line([p(74, 202), p(104, 185)], 10.5, copper, { n: 5, ...trim });
    m.orb(p(34 + 8 * sin(7 * i), 234 - 5 * cos(2 * a)), (i % 3) + 2, i % 2 ? ivory : brass, {
      n: 4,
      m: 2,
      ...light,
    });
  }
}

function containment(m, s) {
  const x = 161 * s;
  m.use('Torso');
  const shape = (h, r) => [h, r, r, x, -106];
  const glass = stops(pine, 0x23594e, 0x46b592, green, pine);
  m.lathe([shape(543, 51), shape(584, 70), shape(713, 72), shape(830, 70), shape(874, 59)], glass, {
    n: 15,
    cap: true,
    glow: (u, t) => 0.48 * sin(t * PI),
    shade: (u) => 0.92 + 0.16 * sin(u * TAU * 6),
  });
  for (const y of [568, 831]) {
    m.lathe(
      [shape(y - 29, 67), shape(y - 18, 78), shape(y + 16, 78), shape(y + 23, 74), shape(y + 29, 63)],
      stops(shell, copper, 0x84512b, brass, shell),
      { n: 14, cap: true, ...metal }
    );
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      m.orb([x + sin(a) * 77, y, cos(a) * 77 - 106], 5.3, brass, { n: 5, m: 3, ...filigree });
    }
  }
  m.lathe(
    [shape(855, 43), shape(871, 47), shape(889, 37), shape(922, 40), shape(927, 31)],
    stops(black, shell, brass, bronze, copper),
    { n: 12, ...metal, cap: true }
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    m.line(
      [
        [x + sin(a) * 72, 591, cos(a) * 72 - 106],
        [x + sin(a) * 74, 819, cos(a) * 74 - 106],
      ],
      6.5,
      0x4a3c32,
      { ...trim, n: 5 }
    );
  }
  const tubing = mirror(s, [161, 916, -108], [144, 957, -90], [104, 966, -30], [91, 939, 42], [101, 871, 54]);
  m.line(tubing, 13, 0x221f23, { n: 7, fine: false });
  for (let i = 0; i < 3; i++) band(m, tubing[i], tubing[i + 1], 0.6, 10, 15, copper, { n: 7 });
  const hose = mirror(
    s,
    [190, 666, -136],
    [278, 631, -161],
    [316, 534, -118],
    [301, 461, -53],
    [280, 455, -13]
  );
  m.tube(
    hose.map((p, i) => [...p, i === 2 ? 12 : 16]),
    stops(green, black, scale, shell),
    { n: 8, bind: (p) => ['Torso', 'LowerArm' + side(s), clamp((624 - p.y) / 158)] }
  );
  cluster(m, [s * 239, 826, -41], 6, 81, s);
}

function massiveLimb(m, s) {
  const a = side(s);
  m.use('UpperArm' + a);
  const bind = bone('UpperArm' + a, 'LowerArm' + a, 582, 489);
  m.tube(
    mirror(
      s,
      [191, 753, 7, 79, 82],
      [245, 689, 3, 87, 91],
      [268, 608, -13, 82, 78],
      [277, 527, 2, 60],
      [305, 465, 31, 84, 81],
      [321, 390, 78, 65, 62],
      [318, 345, 101, 51]
    ),
    stops(pine, 0x526b58, 0x30493e, flesh, 0x395046),
    { n: 12, bind, shade: (u, t) => 0.88 + 0.12 * cos(u * TAU * 5 + t * 4) }
  );
  m.tube(
    mirror(s, [232, 702, 67, 25, 21], [247, 647, 62, 56, 37], [269, 586, 48, 54, 35], [275, 546, 43, 0]),
    stops(pine, flesh, 0x3b5145),
    { n: 10, bind }
  );
  pauldron(m, s);
  m.use('LowerArm' + a);
  const cuff = mirror(
    s,
    [305, 479, 41, 80],
    [311, 465, 48, 86],
    [321, 406, 74, 70],
    [320, 389, 87, 71],
    [321, 382, 90, 63]
  );
  m.tube(cuff, stops(copper, scale, shell, 0x3e342e, gold), { n: 11, ...metal });
  const [p, q] = mirror(s, [305, 480, 38], [324, 370, 90]);
  band(m, p, q, 0.83, 18, 76, brass, { n: 12 });
  band(m, p, q, 0.11, 11, 91, copper, { n: 12 });
  cluster(m, [s * 348, 483, 92], 7, 92, s);
  m.use('Hand' + a);
  m.tube(
    mirror(
      s,
      [320, 377, 91, 54, 53],
      [325, 322, 121, 80, 61],
      [326, 270, 123, 86, 63],
      [320, 223, 146, 61, 40],
      [320, 206, 154, 0]
    ),
    stops(0x32473d, flesh, 0x526250, 0x263a32),
    { n: 12, power: 0.76 }
  );
  for (let i = 0; i < 4; i++) {
    const x = 274 + i * 34,
      y = 282 + 10 * abs(i - 2),
      z = 141 - 5 * abs(i - 2);
    m.tube(
      mirror(
        s,
        [x, y + 22, z, 21, 30],
        [x + 4, y - 4, z + 28, 24, 28],
        [x + 8, y - 43, z + 37, 21, 25],
        [x + 4, y - 79 + i * 4, z + 11, 19, 19],
        [x - 8, y - 73 + i * 4, z - 25, 9, 12]
      ),
      stops(0x374939, 0x62765c, 0x536452, pine, 0x253832),
      { n: 8, power: 0.71, cap: true }
    );
    m.line(
      mirror(s, [x + 7, y + 56, z + 18], [x + 5, y + 19, z + 46], [x + 9, y - 15, z + 55]),
      (t) => 4 * sin(t * PI),
      0x7b9070,
      { n: 3 }
    );
  }
  m.tube(
    mirror(
      s,
      [280, 332, 122, 22],
      [250, 302, 167, 32],
      [243, 259, 193, 25],
      [256, 232, 186, 19],
      [272, 224, 163, 0]
    ),
    stops(pine, flesh, 0x5c745c, shell),
    { n: 9 }
  );
}

function tyrantLeg(m, s) {
  const a = side(s),
    bind = bone('UpperLeg' + a, 'LowerLeg' + a, 277, 181);
  m.use('UpperLeg' + a);
  m.tube(
    mirror(
      s,
      [87, 445, 0, 92, 99],
      [115, 365, 0, 99, 98],
      [131, 289, 16, 82, 84],
      [138, 222, 22, 64, 71],
      [145, 182, 5, 69, 65],
      [150, 140, -3, 58, 61],
      [153, 65, 0, 46, 43]
    ),
    stops(0x273830, flesh, 0x405243, pine, flesh),
    { n: 11, bind }
  );
  m.orb([s * 137, 218, 54], [53, 52, 34], stops(0x2a3e35, flesh, 0x354a40), { n: 9, m: 4, bind });
  m.use('LowerLeg' + a);
  const leg = [s * 150, 0];
  m.lathe(
    [
      [73, 56, 60, ...leg],
      [88, 64, 70, ...leg],
      [132, 61, 72, ...leg],
      [159, 77, 83, ...leg],
      [179, 72, 81, ...leg],
    ],
    stops(bronze, copper, shell, 0x37332e, brass),
    { n: 12, ...metal, power: 0.8, shape: ([x, y, z], a, t) => [x, y + (7 + 15 * t) * cos(a), z] }
  );
  for (const h of [89, 163])
    m.lathe(
      [
        [h - 5, h === 89 ? 66 : 79, h === 89 ? 74 : 85, ...leg],
        [h + 5, h === 89 ? 68 : 80, h === 89 ? 75 : 87, ...leg],
      ],
      copper,
      { n: 12, power: 0.83, ...trim, shape: ([x, y, z], a) => [x, y + cos(a) * (h === 89 ? 12 : 21), z] }
    );
  m.line(
    mirror(s, [124, 175, 85], [124, 143, 77], [171, 143, 77], [171, 164, 82], [143, 164, 85], [143, 152, 81]),
    3.6,
    copper,
    filigree
  );
  cluster(m, [s * 204, 181, 38], 5, 78, s);
  m.use('Foot' + a);
  m.lathe(
    [
      [1, 77, 97, s * 155, 37],
      [13, 87, 112, s * 156, 41],
      [48, 79, 108, s * 153, 32],
      [72, 60, 84, s * 150, 12],
      [102, 50, 56, s * 150, 5],
    ],
    stops(pine, flesh, 0x486247, 0x2b3d32),
    { n: 12, power: 0.72, cap: true }
  );
  for (let i = 0; i < 4; i++) {
    const x = (99 + i * 43) * s,
      z = 116 - 8 * abs(i - 1),
      r = 25 - abs(1 - i) * 2;
    m.lathe(
      [
        [0, r - 2, 44, x, z],
        [12, r + 2, 54, x, z],
        [36, r, 51, x, z - 4],
        [51, r * 0.69, 36, x, z - 16],
        [63, 0, 0, x, z - 37],
      ],
      stops(0x27302c, 0x465e4c, 0x62775d),
      { n: 8, power: 0.78, cap: true }
    );
    m.leaf(
      [
        [x, 32, z + 37, 14, 4],
        [x, 18, z + 54, 13, 4],
        [x, 4, z + 65, 1, 0],
      ],
      stops(0x746651, 0x292622),
      { n: 3, ...fine }
    );
  }
  // Three hip lames attached to the thigh. A soft skirt beneath is free to lift.
  for (let i = 0; i < 3; i++) {
    const uv = drape(
      m,
      12,
      [0, 0.3, 0.77, 0.899, 0.935, 1],
      (u, t) => {
        const a = -0.09 + u * PI * 1.02,
          w = 99 + t * 42 - i * 6;
        return [
          s * (94 + w * sin(a) + 11 * i),
          501 - i * 69 - t * 94 + cos(a * 3) * 12,
          cos(a) * (w + 25) + i * 8,
        ];
      },
      (u, t, j, k) => (k >= 4 || j === 0 ? copper : tint(scale, 0.75 + 0.26 * sin(4 * PI * u))),
      { flip: s > 0, bind: 'UpperLeg' + a, metal: 0.72 }
    );
    m.line(
      [
        [0.01, 0.28],
        [0.03, 0.79],
        [0.19, 0.8],
        [0.19, 0.52],
        [0.12, 0.52],
        [0.12, 0.68],
      ].map(([u, t]) => uv(u, t, 4)),
      4,
      bronze,
      { n: 3, ...filigree }
    );
  }
}

export function tyrant(m) {
  humanoid(m, {
    hip: [0, 424, 0],
    waist: [0, 548, 0],
    neck: [0, 797, 41],
    head: [0, 842, 82],
    arm: [
      [200, 734, 11],
      [277, 527, 2],
      [318, 345, 101],
    ],
    leg: [
      [91, 423, 0],
      [138, 222, 22],
      [153, 65, 0],
    ],
    coat: [
      [65, 517, 84],
      [65, 517, -94],
    ],
  });
  const bind = bone('Hips', 'Torso', 493, 615);
  m.use('Hips');
  m.lathe(
    [
      [350, 127, 106],
      [431, 160, 127],
      [518, 149, 117],
      [575, 151, 118],
      [626, 190, 143],
      [716, 238, 160],
      [757, 233, 151],
      [797, 185, 127],
      [835, 117, 105],
      [869, 77, 75, 0, 22],
    ],
    stops(dark, 0x332622, 0x23292b, 0x394139, pine, black),
    { n: 20, power: 0.77, bind, cap: true }
  );
  m.lathe(
    [
      [481, 155, 129],
      [488, 161, 135],
      [514, 160, 134],
      [522, 153, 124],
    ],
    stops(bronze, 0x4a3328, 0x684532, copper),
    { n: 20, ...metal }
  );
  for (const f of sides) {
    const out = [0, 0, f];
    m.leaf(
      [
        [0, 497, 138 * f, 62, 8],
        [0, 413, 145 * f, 67, 14],
        [0, 337, 158 * f, 55, 13],
        [0, 302, 166 * f, 0, 0],
      ],
      stops(wine, blood, 0x4b1921),
      { out, n: 5 }
    );
    m.leaf(
      [
        [0, 523, 136 * f, 49, 6],
        [0, 467, 155 * f, 44, 11],
        [0, 358, 172 * f, 48, 14],
        [0, 337, 181 * f, 19, 3],
      ],
      stops(copper, shell, 0x352f2c, bronze),
      { out, n: 5, metal: 0.67 }
    );
    for (const s of sides) {
      m.line(
        mirror(s, [40, 506, 148 * f], [39, 465, 169 * f], [45, 355, 177 * f], [9, 340, 186 * f]),
        3.5,
        copper,
        filigree
      );
      m.line(
        mirror(
          s,
          [28, 461, 174 * f],
          [27, 378, 185 * f],
          [7, 378, 190 * f],
          [7, 404, 187 * f],
          [17, 404, 185 * f]
        ),
        3.3,
        copper,
        filigree
      );
      m.line(
        mirror(s, [0, 501, 145 * f], [63, 505, 135 * f], [124, 515, 89 * f], [158, 523, 41 * f]),
        9,
        copper,
        { ...trim, n: 6 }
      );
    }
    cabochon(m, [0, 501, 151 * f], 18, brass, bronze, { back: f < 0 });
  }
  for (const s of sides) {
    const a = side(s);
    tyrantLeg(m, s);
    massiveLimb(m, s);
    containment(m, s);
    m.use('Torso');
    // Small raised scales bridge the straps and the double containment tanks.
    for (let j = 0; j < 3; j++) {
      const y = 718 - 47 * j,
        z = -163 + 8 * j;
      m.leaf(
        mirror(
          s,
          [0, y + 41, z, 0, 0],
          [43, y + 18, z - 2, 24, 11],
          [76, y + 16, z + 6, 22, 8],
          [115, y + 33, z + 19, 0, 0]
        ),
        stops(dark, scale, 0x4d5041),
        { out: [0, 0, -1], n: 3, metal: 0.58 }
      );
      m.line(mirror(s, [0, y + 15, z - 4], [43, y - 2, z - 9], [84, y - 1, z + 1]), 3, copper, filigree);
    }
    m.tube(
      mirror(
        s,
        [12, 708, 115, 67, 28],
        [105, 707, 103, 84, 61],
        [184, 738, 48, 72, 61],
        [217, 713, -2, 39, 41]
      ),
      stops(shell, 0x34423f, shell, black),
      { n: 11 }
    );
    m.line(mirror(s, [74, 699, 175], [109, 715, 174], [154, 739, 143], [197, 751, 99]), 6.2, bronze, trim);
    m.line(
      mirror(
        s,
        [0, 767, 168],
        [94, 777, 144],
        [141, 806, 75],
        [140, 808, -43],
        [84, 807, -116],
        [0, 812, -130]
      ),
      17,
      wine,
      { n: 7 }
    );
    m.line(mirror(s, [40, 696, 185], [92, 702, 171], [135, 733, 153], [192, 756, 107]), 14, 0x312c26, { n: 7 });
    m.line(
      mirror(
        s,
        [77, 647, 177],
        [106, 643, 158],
        [158, 616, 113],
        [178, 585, 43],
        [165, 582, -61],
        [88, 599, -138],
        [1, 604, -152]
      ),
      11.6,
      copper,
      { n: 6, ...trim }
    );
    for (let j = 0; j < 3; j++)
      m.orb([s * (108 + 32 * j), 710 + 17 * j, 168 - j * 21], 7, copper, { n: 6, m: 3, ...filigree });
    m.use('Panel' + a);
    sash(
      m,
      billow(
        mirror(
          s,
          [62, 507, 132, 27, 4],
          [85, 425, 152, 24, 5],
          [62, 369, 177, 32, 5],
          [74, 273, 153, 14, 4],
          [62, 233, 142, 0, 0]
        ),
        13
      ),
      stops(wine, blood, 0x931f22, wine),
      null,
      { n: 4 }
    );
    m.use('Tail' + a);
    sash(
      m,
      billow(
        mirror(
          s,
          [66, 515, -127, 19, 4],
          [106, 391, -152, 23, 7],
          [161, 317, -118, 30, 6],
          [187, 268, -77, 0, 0]
        ),
        12
      ),
      stops(wine, 0xa62020, blood),
      null,
      { out: [0, 0, -1], n: 4 }
    );
  }
  taotie(m);
  reactor(m);
}
