import {
  sin,
  cos,
  TAU,
  PI,
  side,
  sides,
  lerp,
  ramp,
  add,
  between,
  tint,
  mix,
  stops,
  gold,
  gilt,
  bronze,
  trim,
  light,
  V,
} from './forms.mjs';

export const silk = 0xc92026,
  wine = 0x6a101c,
  blood = 0x98151d,
  coral = 0xfb4c32;
export const jade = 0x76ffce,
  mint = 0xcdf8d2,
  green = 0x215e58;
export const fine = { fine: true };
export const bone = (a, b, lo, hi) => (p) => [a, b, ramp(lo, hi, p.y)];
export const mirror = (s, ...pts) => pts.map(([x, ...rest]) => [s * x, ...rest]);
export const circle = (n) => Array.from({ length: n }, (_, i) => (i * TAU) / n);

export function humanoid(m, { hip, waist, neck, head, arm, leg = null, coat }) {
  m.bone('Hips', 'Root', hip)
    .bone('Torso', 'Hips', waist)
    .bone('Neck', 'Torso', neck)
    .bone('Head', 'Neck', head);
  for (const s of sides) {
    const a = side(s),
      [shoulder, elbow, hand] = mirror(s, ...arm);
    m.bone('UpperArm' + a, 'Torso', shoulder)
      .bone('LowerArm' + a, 'UpperArm' + a, elbow)
      .bone('Hand' + a, 'LowerArm' + a, hand);
    if (leg) {
      const [thigh, knee, foot] = mirror(s, ...leg);
      m.bone('UpperLeg' + a, 'Hips', thigh)
        .bone('LowerLeg' + a, 'UpperLeg' + a, knee)
        .bone('Foot' + a, 'LowerLeg' + a, foot);
    }
    if (coat) {
      const [front, back] = mirror(s, ...coat);
      m.bone('Panel' + a, 'Hips', front).bone('Tail' + a, 'Hips', back);
    }
  }
}

export function cabochon(m, p, r, gem, edge = gold, o = {}) {
  const f = o.back ? -1 : 1;
  m.roundel(p, r, r * 0.47, edge, { n: 10, near: r <= 13, ...trim, ...o });
  m.orb(
    add(p, [0, 0, r * 0.46 * f]),
    [r * 0.73, r * 0.8, r * 0.41],
    stops(tint(gem, 0.42), gem, mix(gem, 0xffe4ad, 0.38)),
    { n: 8, m: 4, ...fine, ...o }
  );
  m.orb(add(p, [-r * 0.2, r * 0.3, r * 0.82 * f]), r * 0.15, 0xffedd0, { n: 5, m: 2, ...light, ...o });
}

// Raised lozenge mounting for a knotted cord or inset jewel.
export function diamond(m, [x, y, z], w, h, d, c, o = {}) {
  const sign = o.back ? -1 : 1;
  m.leaf(
    [
      [x, y - h, z, 0, 0],
      [x, y, z, w, d],
      [x, y + h, z, 0, 0],
    ],
    c,
    { n: 2, out: [0, 0, sign], ...o }
  );
}

export function tassel(m, p, length, r, c = silk, o = {}) {
  const [x, y, z] = p,
    top = length * 0.27;
  m.line([p, [x, y - top, z]], r * 0.22, bronze, { ...trim, ...o });
  m.orb([x, y - top * 0.55, z], r * 0.72, gold, { n: 6, m: 3, ...trim, near: true, ...o });
  m.tube(
    [
      [x, y - top, z, r * 0.7],
      [x, y - top - 4, z, r * 0.83],
      [x, y - length + 4, z + r * 0.58, r * 1.16],
      [x, y - length, z + r * 0.6, r * 0.95],
    ],
    stops(tint(c, 0.52), c, tint(c, 0.69)),
    { n: 8, ...fine, cap: true, shade: (u) => 0.8 + 0.24 * cos(u * TAU * 4), ...o }
  );
  m.line(
    [
      [x, y - top, z],
      [x, y - top - 5, z],
    ],
    r * 0.94,
    gilt,
    { n: 7, ...trim, near: true, ...o }
  );
}

// Tiny bent seal strokes. Each mark shares its surface map with the paper below.
export function seal(m, point, c = blood, opts = {}) {
  const draw = (points, w) =>
    m.stripe(
      points.map(([u, v]) => point(u, v)),
      w,
      c,
      opts
    );
  const w = opts.width ?? 2.8;
  draw(
    [
      [-1, 1],
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ],
    w
  );
  for (const s of sides) {
    draw(
      [
        [s * 0.6, 0.1],
        [s * 0.6, 0.32],
        [s * 0.31, 0.32],
        [s * 0.32, 0.17],
        [s * 0.08, 0.17],
        [s * 0.08, 0.43],
        [s * 0.66, 0.43],
      ],
      w * 0.76
    );
    draw(
      [
        [s * 0.05, 0.57],
        [s * 0.65, 0.57],
        [s * 0.65, 0.9],
        [s * 0.07, 0.9],
        [s * 0.07, 0.73],
        [s * 0.34, 0.73],
      ],
      w * 0.76
    );
  }
}

// The four short fingers form a fan over a rounded palm. Offsetting each curl
// keeps the negative spaces visible in the angled field camera.
export function fingers(m, s, p, r, c, { nail = null, reach = 1, curl = 1, paper = false } = {}) {
  const sideSum = [1.05, 1.17, 1.06, 0.83];
  const q = (dx, dy, dz) => add(p, [dx * r * s, dy * r * reach, dz * r]);
  m.tube(
    [
      [...p, r * 0.61, r * 0.65],
      [...q(0.14, -0.74, 0.02), r * 0.99, r * 0.6],
      [...q(0.26, -1.42, 0.1), r, r * 0.45],
      [...q(0.27, -1.7, 0.07), r * 0.55, r * 0.26],
    ],
    stops(tint(c, 0.62), c, c),
    { n: 8, power: paper ? 0.6 : 0.85, cap: true }
  );
  for (let i = 0; i < 4; i++) {
    const a = (i - 1.5) * 0.47,
      l = sideSum[i],
      k = curl * (0.7 + 0.14 * i);
    const p1 = q(0.2 + a, -1.38, 0.08),
      p2 = q(0.38 + 1.32 * a, -1.35 - l, 0.35 + 0.12 * a),
      p3 = q(0.44 + 1.67 * a, -1.49 - l * 1.58, 0.35 + 0.42 * k),
      p4 = q(0.21 + 1.86 * a, -1.43 - l * 1.94, 0.19 + 1.04 * k);
    m.tube(
      [
        [...p1, r * 0.269],
        [...p2, r * 0.21],
        [...p3, r * 0.13],
        [...p4, 0],
      ],
      stops(tint(c, 0.56), c, nail ?? c),
      { n: paper ? 4 : 5, angle: 0.77 }
    );
    if (nail)
      m.tube(
        [
          [...p3, r * 0.118],
          [...p4, r * 0.077],
          [...add(p4, [s * r * 0.015, -r * 0.255, r * 0.2]), 0],
        ],
        nail,
        { n: 4, ...fine, near: true }
      );
  }
  m.tube(
    [
      [...q(-0.6, -0.52, 0.08), r * 0.39],
      [...q(-1.19, -1.2, 0.27), r * 0.3],
      [...q(-1.25, -1.94, 0.73), r * 0.186],
      [...q(-1, -2.21, 1.1), 0],
    ],
    stops(c, c, nail ?? c),
    { n: 5 }
  );
}

// Curved, lined fabric with a raised hem tracing BOTH edges. Width is half-span.
export function sash(m, rows, c, thread, opts = {}) {
  const o = { n: 5, ...opts },
    out = V(opts.out ?? [0, 0, 1]);
  const skin = m.leaf(rows, c, {
    ...o,
    shade: (u, t) => 0.75 + 0.22 * sin(u * PI) + 0.16 * cos(4 * u * PI + t * 4),
  });
  if (!thread) return;
  for (const i of [0, o.n]) {
    const edge = skin.map((row) => m.vertices[row[i]].p.clone().addScaledVector(out, 0.85).toArray());
    m.line(edge, (t) => lerp(opts.edge ?? 2, 0.42, t ** 4), thread, {
      n: 3,
      ...trim,
      near: (opts.edge ?? 2) <= 2,
      bind: opts.bind,
    });
  }
}

// Three interleaved folded collars. A bevel along the top of each fold
// catches the light independent of the coat fabric beneath it.
export function scarf(m, y, r, d, c = silk, z = 0) {
  m.lathe(
    [
      [y - 46, r * 0.73, d * 0.86, 0, z],
      [y - 7, r * 1.04, d * 1.07, 0, z],
      [y + 20, r, d, 0, z],
      [y + 33, r * 0.82, d * 0.81, 0, z],
      [y + 27, r * 0.58, d * 0.65, 0, z],
    ],
    stops(wine, c, blood),
    { n: 20, shape: ([x, h, w], a) => [x, h + sin(a * 2) * 6, w] }
  );
  for (let i = 0; i < 3; i++) {
    const rise = (a) => sin(a + i * 0.74) * (i % 2 ? 13 : -13) + cos(a * 2 + 2 * i) * 4 - cos(a) * 8;
    const ry = y - 28 + i * 19;
    m.lathe(
      [
        [ry - 10, r * 0.93, d * 0.94, 0, z],
        [ry - 3, r * 1.04, d * 1.09, 0, z],
        [ry + 9, r * 1.05, d * 1.08, 0, z],
        [ry + 14, r * 0.96, d, 0, z],
      ],
      stops(wine, c, mix(c, 0xff9b65, 0.15)),
      { n: 20, shape: ([x, h, w], a) => [x, h + rise(a), w], fine: i !== 1 }
    );
  }
}

export function piping(m, p, q, width, rims, cloth, o = {}) {
  const [a, b] = rims,
    edge = o.out ?? [0, 0, 1];
  const points = [p, ...(o.via ?? [between(p, q, 0.5)]), q];
  m.stripe(points, width, a, o);
  m.stripe(
    points.map((x) => V(x).addScaledVector(V(edge), 1.8).toArray()),
    width - 2 * b,
    cloth,
    o
  );
}
