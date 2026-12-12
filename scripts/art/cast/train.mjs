import {
  PI,
  TAU,
  cos,
  sin,
  abs,
  ramp,
  tint,
  add,
  clamp,
  stops,
  sides,
  side,
  gold,
  gilt,
  bronze,
  ink,
  black,
  trim,
  filigree,
  metal,
  light,
} from './forms.mjs';
import {
  silk,
  wine,
  fine,
  humanoid,
  bone,
  mirror,
  cabochon,
  diamond,
  fingers,
  sash,
  piping,
  scarf,
} from './ornament.mjs';
import { billow, drape, cloudScroll } from './drape.mjs';
import { boots, windHair } from './tailor.mjs';

const brass = 0xe2a352,
  umber = 0x79412a,
  edge = 0xb77b44,
  dark = 0x101421;
const coal = 0x242332,
  blue = 0x2d3943,
  brown = 0x4a3026,
  burgundy = 0x761c2c,
  crimson = 0xa71c25;
const fire = 0xff9628,
  pearl = 0xfde8be;
const cogColors = stops(bronze, brass, gold, edge);

function gear(m, p, r, count) {
  m.roundel(p, r * 0.94, 11, brown, { back: true, n: 14, ...metal });
  m.ring(add(p, [0, 0, -11]), r * 0.81, r * 0.127, brass, { n: count * 2, m: 4, ...trim });
  m.roundel(add(p, [0, 0, -10]), r * 0.33, 11, edge, { n: 8, ...filigree, back: true });
  const point = (a, w, z) => add(p, [cos(a) * r * w, sin(a) * r * w, -z]);
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count;
    m.line([point(a, 0.83, 11), point(a, 1.06, 11)], r * 0.094, brass, {
      near: count === 12,
      n: 4,
      power: 0.5,
      cap: true,
      ...trim,
    });
    if (i % 3 === 0) m.line([point(a, 0.27, 16), point(a, 0.78, 13)], r * 0.075, edge, { ...filigree, n: 4 });
  }
}

function clockwork(m) {
  m.bone('WindingKey', 'Torso', [0, 719, -164])
    .bone('DriveWheel', 'Torso', [0, 719, -116])
    .bone('Escapement', 'Torso', [0, 609, -133]);
  m.use('Torso');
  m.lathe(
    [
      [588, 138, 98],
      [640, 152, 112],
      [734, 167, 117],
      [778, 165, 97],
      [810, 126, 91],
      [847, 110, 98],
      [855, 105, 93],
    ],
    stops(ink, blue, 0x3a4046, blue, dark),
    { n: 18, power: 0.75, cap: true, ...metal }
  );
  m.lathe(
    [
      [807, 112, 98],
      [816, 118, 103],
      [847, 117, 102],
      [856, 114, 100],
      [858, 96, 86],
    ],
    stops(ink, coal, blue, brass, gold),
    { n: 16, ...metal }
  );
  for (const s of sides) {
    const back = mirror(
      s,
      [136, 753, -38],
      [160, 746, -78],
      [153, 713, -108],
      [132, 648, -131],
      [37, 620, -146]
    );
    m.line(back, 9.2, edge, { n: 7, ...trim });
    for (const [x, y, z] of back.slice(1, -1)) m.orb([x, y, z], 12, edge, { n: 6, m: 3, ...filigree });
    m.line(mirror(s, [69, 609, -94], [92, 540, -111], [99, 505, -124], [132, 492, -101]), 9, brass, {
      n: 6,
      ...trim,
      bind: bone('Hips', 'Torso', 508, 593),
    });
    // The stack is hollow at the top. Slits are visible in the field view.
    const stack = (y, w) => [y, w, w, 159 * s, -45];
    m.lathe(
      [
        stack(749, 43),
        stack(793, 45),
        stack(813, 42),
        stack(818, 34),
        stack(870, 34),
        stack(885, 37),
        stack(896, 32),
        stack(896, 21),
        stack(852, 18),
      ],
      stops(umber, brass, 0x221f28, black, brass),
      { n: 12, ...metal }
    );
    for (const y of [812, 884]) m.lathe([stack(y - 4, 42), stack(y + 5, 43)], brass, { n: 12, ...trim });
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6;
      m.line(
        [
          [s * 159 + 34 * sin(a), 832, 34 * cos(a) - 45],
          [s * 159 + 34 * sin(a), 862, 34 * cos(a) - 45],
        ],
        3.5,
        black,
        { n: 3 }
      );
    }
    const wing = mirror(
      s,
      [0, 693, 119, 22, 6],
      [46, 721, 112, 18, 6],
      [98, 750, 91, 16, 6],
      [148, 766, 48, 10, 4]
    );
    m.leaf(wing, stops(gold, brass, edge), { n: 3, ...metal, axis: [0, 1, 0] });
    m.leaf(
      wing.map(([x, y, z, w]) => [x, y, z, w, 15]),
      stops(umber, edge, bronze),
      { n: 3, ...metal, axis: [0, 1, 0], out: [0, 0, -1] }
    );
    m.line(mirror(s, [0, 679, 124], [47, 706, 116], [99, 735, 93], [149, 757, 50]), 2.4, bronze, filigree);
    m.line(mirror(s, [2, 744, 118], [66, 780, 91], [123, 799, 53]), 4.2, edge, filigree);
    for (let i = 0; i < 3; i++)
      m.orb([s * (81 + i * 23), 679 + i * 7, 100 - i * 10], 4.2, gold, { n: 6, m: 3, ...filigree });
    m.line(
      mirror(
        s,
        [70, 629, 106],
        [81, 667, 100],
        [98, 680, 94],
        [129, 682, 78],
        [139, 697, 69],
        [137, 711, 68],
        [119, 712, 78],
        [114, 700, 84],
        [124, 696, 79]
      ),
      2.4,
      brass,
      { ...filigree, n: 3 }
    );
  }
  m.tube(
    [
      [0, 776, 77, 27, 34],
      [0, 776, 114, 37, 46],
      [0, 776, 122, 29, 39],
      [0, 776, 122, 0, 0],
    ],
    stops(black, umber, edge),
    { ...metal, n: 4 }
  );
  diamond(m, [0, 776, 119], 34, 43, 15, gold, { ...metal, n: 4 });
  diamond(m, [0, 784, 133], 10, 24, 6, gilt, trim);
  m.tube(
    [
      [0, 609, -76, 13],
      [0, 609, -132, 17],
    ],
    bronze,
    { n: 8, ...metal }
  );
  m.use('DriveWheel');
  gear(m, [0, 719, -114], 75, 18);
  m.use('Escapement');
  gear(m, [0, 609, -129], 39, 12);
  m.use('WindingKey');
  m.tube(
    [
      [0, 719, -122, 12],
      [0, 719, -144, 24],
      [0, 719, -182, 15],
      [0, 719, -195, 15],
    ],
    cogColors,
    { n: 9, cap: true, ...metal }
  );
  for (const s of sides) m.ring([s * 37, 719, -192], 31, 12, brass, { n: 14, m: 6, fine: false });
  m.line(
    [
      [0, 616, -192],
      [0, 713, -192],
    ],
    12,
    brass,
    { n: 7, ...metal }
  );
  m.line(
    [
      [0, 602, -192],
      [0, 620, -192],
    ],
    18,
    edge,
    { n: 8, cap: true, ...metal }
  );
  m.line(
    [
      [-21, 719, -192],
      [21, 719, -192],
    ],
    16,
    brass,
    { n: 7, ...metal }
  );
  cabochon(m, [0, 719, -207], 13, brass, gilt, { back: true });
  m.use('Torso');
  m.roundel([0, 566, 77], 104, 62, coal, { n: 20, ...metal });
  m.ring([0, 566, 135], 91, 9, umber, { n: 20 });
  m.ring([0, 566, 141], 82, 8, brass, { n: 20 });
  m.roundel([0, 566, 138], 75, 6, 0x231727, { n: 18, ...fine });
  m.orb([0, 562, 143], [72, 65, 6], stops(0x8c231d, 0xff9023, 0xffc52e, 0xa3360d, 0x491522), {
    n: 15,
    m: 7,
    glow: 0.88,
  });
  for (let i = -3; i <= 3; i++) {
    const h = Math.sqrt(78 ** 2 - (i * 20) ** 2);
    m.tube(
      [
        [i * 20, 566 - h, 148, 5],
        [i * 20, 566, 156, 5],
        [i * 20, 566 + h, 148, 5],
      ],
      stops(umber, brass, gold, edge),
      { n: 6, ...trim }
    );
  }
  // Small enamel gauge between the two large forms.
  m.tube(
    [
      [0, 675, 99, 16],
      [0, 675, 125, 26],
      [0, 675, 139, 24],
    ],
    stops(ink, brown, edge),
    { n: 12, ...filigree }
  );
  m.roundel([0, 675, 134], 25, 13, brass, { n: 13, ...filigree });
  m.roundel([0, 675, 145], 20, 4, 0xe9d6b8, { n: 12, ...fine, near: true });
  m.line(
    [
      [0, 670, 151],
      [-8, 689, 151],
    ],
    1.8,
    ink,
    { n: 3, near: true }
  );
  for (let i = -2; i <= 2; i++) {
    const a = (i * PI) / 5;
    m.line(
      [
        [14 * sin(a), 675 + 14 * cos(a), 151],
        [18 * sin(a), 675 + 18 * cos(a), 151],
      ],
      1,
      bronze,
      { n: 3, near: true }
    );
  }
}

function conductor(m) {
  m.use('Head');
  m.lathe(
    [
      [805, 47, 45, 0, 21],
      [824, 69, 60, 0, 16],
      [875, 78, 68, 0, 13],
      [919, 77, 72, 0, 7],
      [947, 52, 45, 0, 5],
    ],
    stops(black, 0x382c2c, dark, ink),
    { n: 14, cap: true }
  );
  m.roundel([0, 866, 56], 62, 42, coal, { n: 16, ...metal });
  m.roundel([0, 863, 91], 47, 14, black, { n: 14, ...metal });
  m.ring([0, 864, 102], 38, 7, edge, { n: 16, m: 5 });
  m.orb([0, 864, 104], [31, 31, 14], stops(0x9a3713, fire, gilt, fire), { n: 14, m: 6, glow: 1 });
  m.ring([0, 864, 117], 16, 1.9, gilt, { n: 10, ...light });
  m.orb([0, 864, 121], 9, pearl, { n: 7, m: 3, ...light });
  for (const s of sides) {
    m.line(mirror(s, [63, 912, 49], [72, 888, 47], [76, 859, 43], [65, 827, 44], [36, 815, 58]), 6.4, brass, {
      ...trim,
      n: 5,
    });
    m.orb([s * 73, 866, 15], [13, 31, 28], stops(umber, brass, bronze), { n: 8, m: 4, ...metal });
    for (let j = 0; j < 3; j++)
      m.line(mirror(s, [44, 852 + j * 14, 87], [60, 854 + j * 14, 66]), 3, bronze, trim);
  }
  // Crested peaked cap, broad visor with gilt piping, winged wheel badge.
  m.lathe(
    [
      [898, 76, 79],
      [907, 85, 81],
      [932, 83, 80],
      [942, 93, 85],
      [959, 112, 99],
      [973, 108, 98],
      [984, 84, 80],
      [997, 0, 0],
    ],
    (u, t, i, k) => [gold, 0x65232c, burgundy, black, 0x201d29, 0x373138, ink, dark][k],
    { n: 20, shape: ([x, y, z], a, t) => [x, y + cos(a) * (8 + t * 13) * (1 - ramp(0.71, 1, t)), z] }
  );
  m.tube(
    [
      [0, 905, 35, 74, 10],
      [0, 896, 94, 93, 7],
      [0, 899, 144, 60, 5],
      [0, 904, 163, 0],
    ],
    stops(ink, 0x231e26, 0x443931),
    { n: 14, power: 0.68, ...metal }
  );
  for (const s of sides) {
    m.line(mirror(s, [0, 918, 87], [43, 916, 81], [78, 907, 46], [83, 903, 8]), 4, edge, { ...trim });
    m.line(mirror(s, [0, 904, 162], [51, 901, 142], [84, 895, 119], [89, 899, 75]), 2.6, brass, trim);
    for (let j = 0; j < 3; j++)
      m.stripe(mirror(s, [10, 962 - j * 6, 100], [44 - j * 7, 966 - j * 6, 90]), 4, brass, trim);
  }
  m.roundel([0, 960, 80], 18, 19, burgundy, { n: 10, ...trim });
  m.ring([0, 960, 100], 17, 3, brass);
  for (let i = 0; i < 8; i++)
    m.line(
      [
        [0, 960, 100],
        [16 * cos((i * PI) / 4), 960 + 16 * sin((i * PI) / 4), 100],
      ],
      1.45,
      gold,
      { n: 3, ...trim }
    );
}

function mechanicalHand(m, s) {
  const a = side(s);
  m.use('UpperArm' + a);
  m.tube(
    mirror(
      s,
      [157, 740, 0, 62, 64],
      [181, 691, -2, 53, 56],
      [205, 648, 0, 52, 52],
      [215, 609, 0, 42, 45],
      [224, 583, 0, 27, 30]
    ),
    stops(ink, 0x4a3832, dark, blue, umber),
    { n: 12, ...metal, cap: true }
  );
  const uv = drape(
    m,
    24,
    [0, 0.09, 0.14, 0.49, 0.82, 0.873, 0.964, 1],
    (u, t) => {
      const a = u * TAU,
        r = 58 + t * 32;
      return [(152 + t * 39 + r * sin(a)) * s, 792 - 99 * t + 10 * cos(a * 4) * t, cos(a) * (76 + 14 * t)];
    },
    (u, t, i, k) =>
      k <= 1 || k >= 5
        ? brass
        : tint(stops(wine, burgundy, 0x8a2b2e, wine)(u, t), 0.93 + 0.11 * cos(u * TAU * 5)),
    { loop: true, flip: s > 0, metal: (u, t, i, k) => (k <= 1 || k >= 5 ? 0.8 : 0.33) }
  );
  for (let i = 0; i < 5; i++) cloudScroll(m, uv, i / 5, 0.09, 0.31, 0.48, 2.8);
  m.lathe(
    [
      [778, 65, 72, s * 153],
      [794, 59, 66, s * 153],
      [805, 42, 48, s * 153],
      [808, 0, 0, s * 153],
    ],
    stops(black, wine, bronze),
    { n: 11, ...metal }
  );
  m.use('LowerArm' + a);
  m.orb([s * 223, 582, 6], 39, stops(black, bronze, ink), { n: 9, m: 5, ...metal });
  m.roundel([s * 222, 583, 37], 24, 10, umber, { n: 9, ...trim });
  m.roundel([s * 222, 583, 46], 16, 5, brass, { n: 8, ...trim });
  m.tube(
    mirror(
      s,
      [219, 571, 4, 28],
      [239, 543, 15, 45],
      [246, 520, 26, 57],
      [250, 480, 42, 53],
      [256, 436, 57, 42],
      [255, 414, 60, 34]
    ),
    stops(brown, brass, dark, ink, coal, edge),
    { n: 12, ...metal, cap: true }
  );
  for (let j = 0; j < 2; j++) {
    const [x, y, z, w] = j === 0 ? [243, 522, 26, 64] : [254, 440, 55, 50];
    m.tube(
      mirror(
        s,
        [x - 1, y + 11, z - 4, w - 5],
        [x, y + 9, z - 3, w],
        [x + 1, y - 10, z + 4, w],
        [x + 1, y - 13, z + 5, w - 3]
      ),
      cogColors,
      { n: 10, ...trim }
    );
    m.orb([x * s, y, z + w], 6, bronze, { n: 6, m: 3, ...filigree });
  }
  m.leaf(
    mirror(s, [244, 532, 91, 25, 7], [245, 510, 93, 20, 6], [252, 482, 101, 12, 4], [257, 440, 110, 7, 4]),
    stops(brass, edge, bronze, brass),
    { n: 3, ...trim }
  );
  m.line(mirror(s, [291, 529, 19], [297, 490, 38], [293, 448, 58]), 13, edge, { n: 6, ...trim });
  m.use('Hand' + a);
  m.tube(
    mirror(s, [254, 428, 63, 29, 31], [257, 392, 73, 38, 28], [258, 346, 79, 32, 23]),
    stops(black, blue, coal),
    { n: 9, power: 0.58, cap: true, ...metal }
  );
  m.leaf(
    mirror(s, [255, 414, 100, 22, 6], [257, 366, 108, 27, 7], [258, 351, 107, 18, 6]),
    stops(umber, brass, edge),
    { n: 3, ...trim }
  );
  for (let j = 0; j < 4; j++) {
    const x = 231 + 17 * j,
      y = 344 + 4 * abs(j - 1),
      z = 77 - 6 * abs(j - 1);
    const finger = mirror(
      s,
      [x, y + 13, z, 10],
      [x + 5, y - 19, z + 3, 10],
      [x, y - 41, z + 12, 9],
      [x - 9, y - 55, z + 19, 8],
      [x - 14, y - 65, z + 22, 4]
    );
    m.tube(finger, stops(ink, 0x36323a, black, 0x32272a), { n: 6, power: 0.77, cap: true, ...metal });
    for (let i = 1; i <= 2; i++) m.orb(finger[i].slice(0, 3), 10, edge, { n: 5, m: 3, ...filigree });
  }
  m.tube(
    mirror(s, [234, 393, 72, 14], [213, 371, 87, 13], [206, 350, 101, 12], [208, 326, 110, 8]),
    stops(umber, brass, ink, coal),
    { n: 7, cap: true, ...metal }
  );
}

function boilerLeg(m, s) {
  const a = side(s),
    l = s * 91;
  m.use('UpperLeg' + a);
  m.tube(
    mirror(
      s,
      [73, 442, -3, 65, 67],
      [82, 366, -5, 84, 83],
      [89, 277, 11, 87, 82],
      [90, 237, 11, 79, 77],
      [90, 199, 1, 49, 51],
      [93, 179, -5, 41, 39]
    ),
    stops(ink, 0x393133, 0x382f32, 0x211b24, 0x403634),
    {
      n: 11,
      power: 0.75,
      bind: bone('UpperLeg' + a, 'LowerLeg' + a, 273, 185),
      shade: (u, t) => 0.89 + 0.16 * cos(5 * u * TAU + t),
    }
  );
  m.use('LowerLeg' + a);
  m.lathe(
    [
      [60, 40, 38, l],
      [89, 45, 43, l],
      [158, 46, 46, l],
      [163, 58, 57, l],
      [189, 58, 58, l],
      [196, 42, 41, l],
    ],
    stops(dark, blue, ink, edge, brass, umber),
    { n: 10, ...metal, power: 0.71, cap: true }
  );
  m.line(
    [
      [l, 84, 47],
      [l, 151, 47],
    ],
    4.1,
    edge,
    { n: 4, ...filigree }
  );
  m.use('Foot' + a);
  m.lathe(
    [
      [0, 59, 88, l, 26],
      [12, 64, 92, l, 26],
      [36, 63, 90, l, 26],
      [42, 57, 83, l, 26],
    ],
    stops(0x101019, 0x2b2830, 0x211d26),
    { n: 12, cap: true, power: 0.45 }
  );
  m.lathe(
    [
      [34, 56, 87, l, 23],
      [42, 62, 90, l, 22],
      [65, 57, 86, l, 17],
      [82, 52, 66, l, 6],
      [102, 39, 43, l, -4],
    ],
    stops(umber, brass, edge, coal, black),
    { n: 12, cap: true, power: 0.53, ...metal }
  );
  m.leaf(
    [
      [l, 100, 39, 16, 5],
      [l, 89, 75, 25, 6],
      [l, 58, 113, 34, 5],
      [l, 39, 118, 32, 5],
    ],
    stops(umber, edge, brass, bronze),
    { n: 3, ...trim }
  );
  const fit = (p) => ['Hips', (p.z > 0 ? 'Panel' : 'Tail') + a, clamp((568 - p.y) / 154)];
  const skirt = drape(
    m,
    16,
    [0, 0.19, 0.57, 0.789, 0.815, 0.833, 0.912, 0.935, 1],
    (u, t) => {
      const b = (0.32 - 0.08 * t + u * (PI - 0.32 - 0.08 * t)) * s;
      const w = 116 + 89 * t;
      return [w * sin(b), 588 - t * (305 + 12 * cos(3 * b)), cos(b) * (w * 0.77)];
    },
    (u, t, i, k) =>
      k === 4 || k >= 7 || i === 0 || i === 16 ? edge : tint(blue, 0.8 + 0.25 * cos(u * TAU * 6)),
    { flip: s > 0, bind: fit }
  );
  for (let j = 0; j < 4; j++) cloudScroll(m, skirt, (j + 0.5) / 4, 0.118, 0.582, 0.2, 3.3, { bind: fit });
  m.use('Panel' + a);
  sash(
    m,
    mirror(s, [65, 550, 123, 27, 4], [79, 418, 136, 28, 6], [90, 360, 149, 26, 5], [83, 339, 153, 0, 0]),
    stops(wine, 0x91252d, burgundy),
    gold,
    { n: 3, edge: 3 }
  );
  m.use('Hips');
  const bag = mirror(
    s,
    [116, 574, 15, 38, 73],
    [137, 547, 18, 43, 74],
    [147, 484, 16, 41, 78],
    [149, 463, 16, 36, 71]
  );
  m.tube(bag, stops(umber, ink, coal, edge), { n: 9, cap: true, power: 0.52 });
  diamond(m, [s * 146, 516, 99], 13, 16, 5, brass, trim);
}

export function automaton(m) {
  humanoid(m, {
    hip: [0, 445, 0],
    waist: [0, 566, 0],
    neck: [0, 797, 0],
    head: [0, 845, 5],
    arm: [
      [153, 739, 4],
      [223, 582, 6],
      [255, 424, 64],
    ],
    leg: [
      [73, 442, -3],
      [90, 237, 11],
      [91, 70, 0],
    ],
    coat: [
      [75, 566, 78],
      [75, 566, -78],
    ],
  });
  m.use('Hips');
  m.lathe(
    [
      [371, 116, 73],
      [434, 139, 98],
      [531, 133, 101],
      [554, 135, 102],
      [585, 135, 99],
      [628, 146, 101],
    ],
    stops(black, coal, ink, edge, black),
    { n: 16, cap: true }
  );
  for (const s of sides) {
    boilerLeg(m, s);
    mechanicalHand(m, s);
  }
  m.use('Hips');
  sash(
    m,
    [
      [0, 533, 122, 43, 6],
      [0, 382, 147, 41, 6],
      [0, 288, 171, 45, 5],
      [0, 251, 174, 0, 0],
    ],
    stops(black, burgundy, 0x8b2c2b),
    gold,
    { n: 4, edge: 4 }
  );
  diamond(m, [0, 299, 168], 17, 27, 5, brass, trim);
  diamond(m, [0, 299, 173], 10, 15, 3, wine, fine);
  clockwork(m);
  conductor(m);
}

const porcelain = 0xf7e2b8,
  bisque = 0xc59765,
  vermilion = 0xc53620;

// Separate planes for the temples, muzzle, cheek paint and flared ears. The
// central ridge continues uninterrupted from the brow to the point of the jaw.
function wolfMask(m) {
  m.use('Head');
  m.lathe(
    [
      [819, 24, 23, 0, 23],
      [844, 36, 41, 0, 23],
      [875, 47, 54, 0, 12],
      [917, 51, 54, 0, 5],
      [942, 44, 38, 0, 3],
      [957, 0, 0],
    ],
    stops(0x12101a, brown, 0x2c2021, ink),
    { n: 14, power: 0.74 }
  );
  windHair(m, [0, 908, -8], 0.94, true);
  m.use('Pony');
  m.orb([0, 943, -83], [31, 31, 29], stops(0x231822, burgundy, silk), { n: 9, m: 5 });
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10,
      s = sin(a),
      f = cos(a);
    const end = (i % 3) * 9;
    const lock = [
      [s * 17, 933 + 12 * f, -76, 9, 6],
      [19 * s + 12, 965 + f * 18, -109, 17, 8],
      [s * 31 + 22, 952 + 29 * f, -145, 16, 8],
      [s * 37 + 17, 921 + 41 * f, -171, 12, 5],
      [s * 49 + 27, 900 + 46 * f + end, -200 - end, 0, 0],
    ];
    m.leaf(lock, stops(black, 0x362d33, 0x1a1721, 0x232133), { n: 3, out: [s, f, -0.1] });
    if (i % 2 === 0)
      m.line(
        lock.slice(1).map(([x, y, z, w]) => [x + s * w * 0.5, y + w * 0.5 * f, z]),
        (t) => 2 * (1 - t),
        0x63433a,
        { n: 3, near: true }
      );
  }
  m.use('Head');
  m.tube(
    [
      [0, 827, 58, 0, 0],
      [0, 848, 62, 26, 15],
      [0, 876, 61, 43, 17],
      [0, 900, 50, 52, 21],
      [0, 928, 43, 44, 22],
      [0, 955, 39, 0, 0],
    ],
    stops(ink, bisque, 0x533a2e, bisque, porcelain),
    { n: 12, power: 0.7 }
  );
  m.leaf(
    [
      [0, 828, 64, 0, 0],
      [0, 849, 81, 17, 8],
      [0, 865, 96, 13, 9],
      [0, 896, 80, 11, 10],
      [0, 925, 68, 16, 8],
      [0, 960, 50, 0, 0],
    ],
    stops(bisque, porcelain, 0xffe7c9, porcelain, bisque),
    { n: 4, ridge: 1.12 }
  );
  for (const s of sides) {
    // Inner vermilion ear and inset charcoal flank, under a fine gilt seam.
    const outer = mirror(
      s,
      [37, 897, 46, 7, 4],
      [46, 913, 41, 19, 8],
      [53, 938, 30, 14, 9],
      [58, 966, 23, 8, 5],
      [63, 992, 15, 0, 0]
    );
    m.leaf(outer, stops(bisque, porcelain, gold, porcelain), { n: 4, axis: [1, 0, 0] });
    m.leaf(
      outer.map(([x, y, z, w, d]) => [x, y, z - 2, w, d]),
      stops(umber, bisque, porcelain),
      { out: [0, 0, -1], n: 3, axis: [1, 0, 0] }
    );
    m.leaf(
      mirror(s, [36, 909, 48, 0, 0], [48, 923, 48, 11, 5], [54, 942, 39, 8, 4], [61, 979, 26, 0, 0]),
      stops(ink, vermilion, 0x581825, wine),
      { n: 3 }
    );
    m.line(mirror(s, [41, 908, 52], [53, 925, 50], [60, 947, 38], [63, 986, 20]), 2.1, brass, trim);
    const out = [s * 0.4, 0, 0.92];
    const cheek = mirror(
      s,
      [8, 847, 86, 0, 0],
      [24, 862, 77, 12, 4],
      [40, 879, 64, 17, 8],
      [51, 901, 49, 8, 4],
      [59, 924, 43, 0, 0]
    );
    m.leaf(cheek, stops(bisque, porcelain, 0xffecd0, bisque), { out, n: 4 });
    m.leaf(
      mirror(s, [15, 853, 87, 0, 0], [34, 868, 78, 5, 3], [45, 876, 65, 6, 3], [54, 899, 51, 0, 0]),
      vermilion,
      { out, n: 3, ...fine }
    );
    m.leaf(mirror(s, [9, 859, 90, 0, 0], [25, 871, 84, 4, 2], [41, 886, 73, 0, 0]), 0x651c20, {
      out,
      n: 2,
      ...fine,
    });
    const slash = mirror(s, [6, 878, 86, 0, 0], [18, 883, 84, 7, 3], [33, 891, 78, 8, 3], [54, 907, 55, 0, 0]);
    m.leaf(slash, 0x1b1420, { out, n: 3 });
    m.leaf(
      slash.map(([x, y, z, w, d]) => [x, y, z + 4, w * 0.38, d]),
      stops(0xff8029, 0xff4720, 0xffb336),
      { n: 3, ...light, out }
    );
    m.leaf(
      mirror(s, [6, 889, 88, 0, 0], [21, 901, 82, 8, 6], [37, 910, 71, 11, 4], [56, 921, 49, 0, 0]),
      stops(black, ink, 0x33222b),
      { out, n: 4 }
    );
    m.line(mirror(s, [7, 890, 91], [21, 905, 89], [36, 915, 78], [48, 923, 59], [45, 937, 51]), 2.12, brass, {
      n: 4,
      ...trim,
    });
    m.leaf(
      mirror(s, [10, 899, 82, 0, 0], [24, 918, 73, 8, 4], [36, 933, 61, 9, 3], [40, 953, 46, 0, 0]),
      stops(brass, porcelain, pearl),
      { out, n: 3 }
    );
    m.line(mirror(s, [7, 874, 91], [23, 878, 85], [39, 886, 78], [51, 899, 64]), 1.7, 0x570e18, { n: 3 });
    m.line(mirror(s, [1, 844, 90], [10, 848, 91], [20, 844, 83], [37, 866, 76]), 1.9, black, { n: 3 });
    diamond(m, [s * 49, 870, 56], 5, 13, 3, gold, trim);
    cabochon(m, [s * 52, 881, 47], 5.6, crimson, edge);
    const tie = mirror(
      1,
      [0, 946, -86, 7, 2],
      [53, 949, -95, 8, 4],
      [104, 937 + s * 13, -112, 10, 5],
      [141, 922 + s * 12, -174, 8, 4],
      [177, 904 + s * 18, -203, 7, 2],
      [201, 882 + s * 23, -193, 0, 0]
    );
    sash(m, billow(tie, 15), stops(wine, crimson, 0xc12820, burgundy), null, {
      n: 4,
      bind: 'Ribbon' + side(s),
    });
  }
  diamond(m, [0, 917, 81], 8, 23, 4, gold, trim);
  diamond(m, [0, 917, 86], 4, 13, 2, vermilion, fine);
  m.leaf(
    [
      [0, 850, 98, 0, 0],
      [0, 858, 105, 10, 4],
      [0, 862, 103, 9, 2],
    ],
    black,
    { n: 3 }
  );
}

function rivalUniform(m) {
  m.use('Hips');
  m.lathe(
    [
      [455, 69, 49],
      [495, 84, 62],
      [563, 84, 66],
      [614, 81, 58],
    ],
    stops(black, ink, coal, dark),
    { n: 14 }
  );
  const fit = bone('Hips', 'Torso', 600, 666);
  m.lathe(
    [
      [558, 84, 63],
      [626, 79, 54],
      [668, 92, 60],
      [731, 109, 65],
      [780, 128, 69],
      [807, 82, 54],
      [838, 37, 38],
    ],
    stops(ink, black, 0x2a2230, 0x211b25, black),
    { n: 18, power: 0.79, bind: fit, shade: (u, t) => 0.91 + 0.12 * cos(7 * u * TAU + t * 8) }
  );
  m.line(
    [
      [0, 627, 62],
      [0, 720, 71],
      [0, 791, 74],
    ],
    2.2,
    brass,
    { ...filigree, bind: fit }
  );
  for (let i = 0; i < 3; i++) {
    const y = 672 + i * 43,
      z = i * 4 + 66;
    m.line(
      [
        [-15, y, z],
        [0, y, z + 4],
        [15, y, z],
      ],
      2.6,
      edge,
      { ...filigree, bind: fit }
    );
    diamond(m, [0, y, z + 4], 4, 7, 2, gold, { ...trim, bind: fit });
  }
  m.use('Torso');
  for (const f of sides) {
    const out = [0, 0, f];
    for (const s of sides) {
      if (f < 0 || s === 1) {
        piping(m, [s * 102, 783, 54 * f], [-s * 66, 614, 50 * f], 25, [edge, 2], brown, {
          via: [
            [s * 53, 743, 69 * f],
            [0, 692, 74 * f],
            [-s * 49, 636, 61 * f],
          ],
          out,
          bind: fit,
        });
        for (let j = 0; j < 4; j++)
          m.orb([s * (72 - 17 * j), 763 - 17 * j, (66 + j * 3) * f], 2.2, gold, { n: 5, m: 2, ...filigree });
      }
      m.line(mirror(s, [65, 782, 68 * f], [43, 751, 81 * f], [14, 757, 83 * f]), 1.6, gold, filigree);
      cabochon(m, [s * 55, 768, 72 * f], 11, bronze, brass, { back: f < 0 });
    }
  }
  // Embossed sun motif between the shoulder blades.
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    const r = i % 2 ? 49 : 62;
    m.leaf(
      [
        [22 * cos(a), 713 + 22 * sin(a), -86, 6, 3],
        [34 * cos(a), 713 + 34 * sin(a), -87, 5, 2],
        [r * cos(a), 713 + r * sin(a), -79, 0, 0],
      ],
      stops(umber, brass, gold),
      { out: [0, 0, -1], ...trim, n: 2 }
    );
  }
  m.ring([0, 713, -86], 29, 5, brass);
  cabochon(m, [0, 713, -85], 20, 0x754630, brass, { back: true });
  for (const s of sides) {
    const a = side(s);
    // The coat is split into four weighted pieces. No flap crosses the knees.
    for (const f of sides) {
      const joint = (f > 0 ? 'Panel' : 'Tail') + a,
        bind = bone('Hips', joint, 607, 489);
      const cloth = drape(
        m,
        12,
        [0, 0.17, 0.44, 0.62, 0.72, 0.763, 0.786, 0.939, 0.956, 1],
        (u, t) => {
          const b = 0.014 + 0.251 * t + u * (1.56 - 0.215 * t);
          const width = 88 + 61 * t ** 0.62 + 11 * t ** 3,
            wave = 1 + sin(u * 13 + t * 1.5) * 0.054;
          const drop = (f > 0 ? 305 : 359) + 33 * sin(u * PI * 1.5);
          return [
            s * width * sin(b) * wave,
            617 - drop * t,
            cos(b) * (74 + 58 * t) * f * wave - t * t * 31 + 14 * t,
          ];
        },
        (u, t, i, k) =>
          k >= 8 || !i || i === 12
            ? edge
            : k === 5
              ? bronze
              : k >= 6
                ? coal
                : tint(stops(wine, 0x931c2b, 0x532032)(u, t), 0.89 + 0.21 * cos(u * 5 * PI)),
        { flip: s * f > 0, bind, metal: (u, t, i, k) => (k === 8 || !i ? 0.66 : 0.03) }
      );
      for (let j = 0; j < 2; j++) cloudScroll(m, cloth, 0.32 + j * 0.47, 0.22, 0.655, 0.193, 2.8, { bind });
      m.line(
        [
          [0.06, 0.79],
          [0.06, 0.91],
          [0.27, 0.91],
          [0.27, 0.834],
          [0.155, 0.834],
          [0.155, 0.875],
        ].map(([u, t]) => cloth(u, t, 2.6)),
        2.5,
        brass,
        { ...filigree, n: 3, bind }
      );
    }
    for (let i = 0; i < 2; i++) {
      const r = 123 + i * 13;
      m.lathe(
        [
          [568 - i * 34, r, 81],
          [577 - i * 34, r, 79],
          [610 - i * 34, r - 13, 71],
        ],
        stops(bronze, coal, black),
        {
          n: 5,
          angle: 0,
          bind: bone('Hips', 'UpperLeg' + a, 610, 531),
          shape: ([x, y, z], b, t) => [
            s * r * sin(0.72 + b * 0.29) * (1 - 0.085 * t),
            y + 14 * sin(b * 0.55),
            104 * cos(0.72 + b * 0.29),
          ],
          loop: false,
        }
      );
    }
  }
  m.use('Hips');
  m.lathe(
    [
      [585, 111, 87],
      [598, 113, 87],
      [625, 98, 82],
      [631, 88, 72],
    ],
    stops(umber, brown, 0x51362a, edge),
    { n: 18 }
  );
  m.line(
    [
      [-19, 597, 92],
      [-19, 620, 92],
      [19, 620, 92],
      [19, 597, 92],
      [-19, 597, 92],
    ],
    3.1,
    gold,
    { n: 4, ...trim }
  );
  m.line(
    [
      [0, 608, 92],
      [21, 608, 92],
    ],
    2,
    gold,
    trim
  );
  m.stripe(
    [
      [-90, 561, -79],
      [-46, 572, -94],
      [38, 590, -89],
      [102, 610, -43],
    ],
    19,
    brown,
    { out: [0, 0, -1] }
  );
}

function mantle(m, s) {
  const a = side(s);
  m.use('UpperArm' + a);
  const bind = bone('UpperArm' + a, 'LowerArm' + a, 668, 596);
  m.tube(
    mirror(
      s,
      [109, 771, 2, 45, 48],
      [135, 708, -4, 41, 39],
      [155, 639, 0, 35, 36],
      [163, 609, 2, 43, 43],
      [164, 585, 12, 30, 37],
      [174, 548, 22, 36, 32],
      [180, 498, 38, 23, 22]
    ),
    stops(black, burgundy, wine, crimson, burgundy, brown),
    { n: 10, power: 0.79, bind, shade: (u, t) => 0.83 + 0.19 * sin(u * 6 * PI - 7 * t) }
  );
  m.use('LowerArm' + a);
  m.tube(
    mirror(
      s,
      [170, 570, 16, 32, 34],
      [174, 554, 20, 36, 38],
      [179, 518, 32, 28, 27],
      [183, 482, 42, 21, 21],
      [185, 472, 47, 25, 27]
    ),
    stops(umber, 0x3c2830, dark, 0x342931, brown),
    { n: 10, cap: true }
  );
  m.leaf(
    mirror(s, [171, 584, 48, 1, 1], [173, 552, 56, 21, 6], [178, 528, 61, 18, 6], [182, 485, 66, 9, 3]),
    stops(umber, edge, brown, black),
    { n: 3, ...trim }
  );
  m.lathe(
    [
      [467, 26, 24, s * 184, 46],
      [473, 25, 26, s * 184, 46],
      [481, 25, 28, s * 184, 46],
    ],
    stops(edge, brown, bronze),
    { n: 9, ...fine }
  );
  diamond(m, [s * 184, 474, 75], 7, 8, 2, gold, trim);
  m.use('Hand' + a);
  fingers(m, s, [184 * s, 472, 46], 21, 0x2b2127, { reach: 1.11, curl: 0.85 });
  if (s < 0) {
    const armour = (p) => ['Torso', 'UpperArmR', ramp(81, 138, abs(p.x))];
    for (let j = 0; j < 4; j++) {
      const uv = drape(
        m,
        14,
        [0, 0.3, 0.82, 0.889, 0.918, 1],
        (u, t) => {
          const a = (u - 0.5) * PI * 1.39,
            r = 52 + t * 25;
          return [
            -91 - j * 14 - r * cos(a) * (t * 0.76 + 0.33),
            805 - j * 32 - t * 43 - 10 * abs(sin(2 * a)) + 5 * sin(5 * u),
            r * sin(a),
          ];
        },
        (u, t, i, k) =>
          k >= 4
            ? edge
            : k === 0
              ? brown
              : tint(j === 3 || j === 0 ? burgundy : coal, 0.8 + 0.18 * sin(u * PI * 8)),
        { flip: true, metal: 0.56, bind: armour }
      );
      cloudScroll(m, uv, 0.8, 0.124, 0.08, 0.746, 2.3, { bind: armour });
    }
    cabochon(m, [-106, 766, 78], 16, edge, gold, { bind: armour });
  }
}

export function rival(m) {
  const leg = [
    [50, 516, 0],
    [65, 288, 23],
    [75, 55, -9],
  ];
  humanoid(m, {
    hip: [0, 514, 0],
    waist: [0, 624, 0],
    neck: [0, 807, 0],
    head: [0, 848, 15],
    arm: [
      [111, 768, 0],
      [158, 625, -1],
      [184, 472, 46],
    ],
    leg,
    coat: [
      [61, 605, 49],
      [61, 605, -49],
    ],
  });
  m.bone('Pony', 'Head', [0, 941, -67])
    .bone('Cape', 'Torso', [91, 768, -25])
    .bone('CapeEnd', 'Cape', [175, 635, -110]);
  for (const s of sides) {
    m.bone('Ribbon' + side(s), 'Head', [0, 946, -86]);
    boots(m, s, { leg, cloth: 0x332e36, shade: 0x181723, formal: true });
    mantle(m, s);
  }
  rivalUniform(m);
  m.use('Torso');
  // The cape falls from the unarmoured shoulder with a ragged gilt skyline.
  const bind = (p) => ['Cape', 'CapeEnd', ramp(700, 556, p.y)];
  drape(
    m,
    32,
    [0, 0.18, 0.38, 0.59, 0.74, 0.834, 0.859, 0.909, 1],
    (u, t) => {
      const a = (u - 0.51) * PI * 1.16,
        wave = cos(10 * PI * u + 2 * t) * 7;
      const x = 58 + t * 112 + cos(a) * (55 + 68 * t + wave);
      const y =
        808 -
        (171 + 126 * cos(a * 0.81)) * t +
        19 * sin(u * 18 + 1.4) * t * t +
        14 * sin(64 * u) * t ** 6 -
        23 * abs(sin(a));
      const z = sin(a) * (78 + 83 * t + wave) - 84 * t * t;
      return [x, y, z];
    },
    (u, t, i, k) =>
      k === 6
        ? 0xa26b39
        : k === 8
          ? bronze
          : tint(stops(0x2e2730, black, ink, 0x32242e)(u, t), 0.86 + 0.22 * cos(PI * 10 * u + t * 2)),
    { flip: false, bind }
  );
  m.use('Torso');
  m.leaf(
    [
      [64, 794, 55, 26, 8],
      [109, 781, 54, 23, 8],
      [131, 753, 55, 11, 5],
      [150, 712, 55, 0, 0],
    ],
    stops(0x322631, black, ink),
    { n: 3 }
  );
  m.line(
    [
      [56, 783, 83],
      [78, 767, 87],
      [104, 743, 91],
    ],
    2.2,
    edge,
    { n: 3, ...trim }
  );
  for (const f of sides)
    for (const s of sides) {
      for (let i = 0; i < 3; i++)
        m.orb([s * (35 + i * 17), 610, (84 - 6 * i) * f], 3.5, brass, {
          n: 5,
          m: 3,
          ...filigree,
          bind: 'Hips',
        });
    }
  scarf(m, 810, 88, 77, 0x892031);
  for (const s of sides)
    m.line(mirror(s, [0, 777, 85], [39, 787 + s * 6, 78], [72, 803, 57], [86, 828, 31]), 3.5, 0xb84a35, {
      n: 4,
    });
  wolfMask(m);
}
