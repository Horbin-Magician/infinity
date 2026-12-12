import {
  TAU,
  PI,
  abs,
  sin,
  cos,
  add,
  between,
  side,
  sides,
  clamp,
  tint,
  stops,
  mix,
  bronze,
  gold,
  ink,
  black,
  trim,
} from './forms.mjs';
import { bone, mirror, diamond, fine } from './ornament.mjs';
import { drape } from './drape.mjs';

const leather = 0x402c2b,
  coal = 0x171821,
  rim = 0x855639;
export function boots(m, s, { leg, cloth, shade, formal = false }) {
  const a = side(s),
    [thigh, knee, heel] = mirror(s, ...leg);
  const [x, , z] = heel;
  const bind = bone('UpperLeg' + a, 'LowerLeg' + a, knee[1] + 60, knee[1] - 40);
  const gaiter = formal ? 217 : 174;
  const t = between(thigh, knee, 0.58),
    ankle = between(knee, heel, 0.34);
  m.use('UpperLeg' + a);
  m.tube(
    [
      [...thigh, 43, 50],
      [...between(thigh, knee, 0.22), 45, 51],
      [...t, 47, 48],
      [...add(knee, [0, 29, 0]), 42, 48],
      [...knee, 44, 45],
      [...add(knee, [0, -32, -3]), 40, 45],
      [...ankle, formal ? 40 : 45, formal ? 43 : 48],
      [x, gaiter + 15, z, 37, 39],
      [x, gaiter - 9, z, 30],
    ],
    stops(shade, cloth, shade, cloth, shade),
    { n: 11, power: 0.86, bind, shade: (u, t) => 0.9 + 0.13 * sin(u * TAU * 5 + t * 13) }
  );
  for (let i = 0; i < 3; i++) {
    const [h, v, w] = add(knee, [0, -27 * i - 2, -2 * i]);
    m.lathe(
      [
        [v - 17, 40, 40, h, w],
        [v - 4, 46, 50, h, w],
        [v + 9, 39, 38, h, w],
      ],
      stops(shade, mix(cloth, 0x9a8375, 0.11), shade),
      {
        n: 10,
        ...fine,
        near: true,
        bind,
        shape: ([x, y, z], a) => [x, y + sin(a + 0.4 * i) * 11 * (i % 2 ? 1 : -1), z],
      }
    );
  }
  m.use('LowerLeg' + a);
  const dark = formal ? ink : leather,
    light = formal ? 0x514043 : 0x694a36;
  m.lathe(
    [
      [47, 28, 33, x, z],
      [79, 27, 30, x, z],
      [116, 29, 29, x, z - 3],
      [gaiter - 16, 39, 41, x, z - 5],
      [gaiter + 3, 40, 42, x, z - 5],
      [gaiter + 13, 36, 39, x, z - 5],
    ],
    stops(coal, dark, shade, light),
    { n: 10 }
  );
  // Crossed instep straps and a square metal keeper.
  for (let i = 0; i < (formal ? 4 : 3); i++) {
    const v = 79 + (i * (gaiter - 80)) / (formal ? 3 : 2),
      r = 30 + ((v - 74) / (gaiter - 70)) * 12;
    m.lathe(
      [
        [v - 6, r, r + 1, x, z - 3],
        [v + 5, r, r + 2, x, z - 3],
      ],
      i % 2 ? rim : light,
      { n: 10, ...fine, near: true, shape: ([x, y, z], a) => [x, y + sin(a) * (i % 2 ? 16 : -15), z] }
    );
  }
  diamond(m, [x, gaiter, z + 43], 11, 11, 3, formal ? gold : bronze, trim);
  m.use('Foot' + a);
  const foot = (y, w, d, forward = 0) => [y, w, d, x + s * forward * 0.09, z + forward];
  m.lathe(
    [foot(0, 30, 68, 23), foot(5, 34, 72, 23), foot(14, 34, 72, 23), foot(19, 31, 70, 23)],
    stops(0x151218, 0x221b20, light),
    { n: 12, cap: true, power: 0.62 }
  );
  m.lathe(
    [
      foot(15, 32, 69, 22),
      foot(30, 33, 68, 21),
      foot(39, 31, 65, 17),
      foot(48, 28, 50, 8),
      foot(63, 28, 35),
      foot(82, 28, 28, -3),
    ],
    stops(coal, dark, light, dark),
    { n: 12, power: 0.7, cap: true }
  );
  m.line(
    [
      [x - 25, 34, z + 67],
      [x - 13, 42, z + 69],
      [x + 4, 44, z + 71],
      [x + 23, 42, z + 68],
      [x + 32, 32, z + 66],
    ],
    formal ? 3 : 2,
    formal ? gold : rim,
    { ...trim, near: true }
  );
  if (formal) {
    m.leaf(
      [
        [x, gaiter + 18, z + 37, 0, 0],
        [x, gaiter + 3, z + 34, 31, 11],
        [x, 138, z + 28, 22, 12],
        [x, 91, z + 30, 0, 0],
      ],
      stops(gold, ink, 0x39404a, gold),
      { n: 4, ...fine }
    );
    diamond(m, [x, gaiter - 34, z + 44], 9, 19, 4, gold, trim);
  }
}

export function windHair(m, [x, y, z], k = 1, pony = false) {
  const q = (dx, dy, dz) => [x + k * dx, y + k * dy, z + k * dz];
  const hair = 0x1b1922,
    mid = 0x312933,
    edge = 0x66463d;
  m.orb(q(0, 23, -11), [65 * k, 55 * k, 64 * k], stops(black, mid, hair), { n: 16, m: 7 });
  for (let i = 0; i < 13; i++) {
    const a = (i * TAU) / 13,
      f = cos(a),
      sweep = sin(3.3 * i),
      u = sin(a);
    const root = q(u * 21, 60, f * 25 - 13),
      tip = q(u * (75 + 9 * sweep) + 7, 3 + 24 * sweep + f * 13, f * 66 - 12);
    const path = [
      [...root, 11 * k, 6 * k],
      [...q(u * 43 + 2, 71 + 3 * sweep, f * 40 - 7), 17 * k, 10 * k],
      [...q(u * 66, 55 + 6 * sweep, f * 65 - 5), 15 * k, 11 * k],
      [...q(u * 69 + 4, 28 + sweep * 12, f * 72), 9 * k, 7 * k],
      [...tip, 0, 0],
    ];
    const out = [u, 0.22, f];
    m.leaf(path, stops(hair, mid, i % 2 ? 0x251e26 : black, hair), { n: 3, out });
    m.stripe(
      path.slice(0, 4).map(([x, y, z], j) => [x + u * 9, y + (j < 2 ? 7 : 3), z + f * 9]),
      (t) => 3.5 * k * sin(t * PI),
      edge,
      { out, near: true }
    );
  }
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      const f = i * 0.38,
        len = (pony ? 42 : 26) + i * 8;
      m.leaf(
        [
          [...q(s * (21 + f * 12), 60, 42), 15 * k, 6 * k],
          [...q(s * (34 + 24 * f), 48, 56 - f * 11), 16 * k, 9 * k],
          [...q(s * (39 + 25 * f), 18, 53 - 7 * f), 10 * k, 6 * k],
          [...q(s * (43 + 17 * f), -len + 18, 49 - f * 5), 0, 0],
        ],
        stops(mid, black, hair),
        { n: 3 }
      );
    }
  }
}

export function lapels(m, s, c, edge, opening, bind) {
  const panels = drape(
    m,
    20,
    [0, 0.085, 0.32, 0.43, 0.61, 0.78, 0.94, 0.993, 1],
    (u, t) => {
      const angle = s * (PI * u + opening * (1 + 0.9 * t) * cos((u * PI) / 2)),
        shape = cos(angle * 7 + t * 2);
      const crease = 1 + shape * 0.06 + 0.049 * cos(12 * u * PI + t);
      const r = (79 + 92 * t + 39 * t * t) * (1 + (crease - 1) * clamp(t * 3));
      const debris = (37 * sin(19 * u + 1.55) + 17 * sin(45 * u + 1) + 30 * sin(127 * u + s)) * t ** 5;
      return [
        r * sin(angle),
        653 - (520 - 136 * abs(cos(angle / 2)) ** 4) * t + debris + 6 * sin(u * 12 + t * 3),
        cos(angle) * (0.83 * r + 9) - t * t * 41,
      ];
    },
    (u, t, i, k) => (k > 6 || !i ? edge : tint(c(u, t), 0.89 + 0.21 * cos(u * TAU * 6 + t * 0.8))),
    { flip: s > 0, bind }
  );
  return panels;
}
