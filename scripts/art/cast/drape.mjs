import { CatmullRomCurve3 } from 'three';
import { V, clamp, lerp, tint, TAU, sin, cos, abs, PI, gold, gilt, trim, stops } from './forms.mjs';

// Evaluate the same two triangles used by the GPU. Fine embroidery can hug a
// low-poly pleated surface without floating above the troughs or cutting in.
export function drape(m, n, rows, surface, c, o = {}) {
  const index = m.grid(
    n,
    rows.length - 1,
    (u, t, i, k) => surface(u, rows[k]),
    (u, t, i, k, p) => c(u, rows[k], i, k, p),
    o
  );
  const get = (i, k) => m.vertices[index[k][i % index[k].length]].p;
  function at(u, t, offset = 0) {
    u = (o.loop ? u - Math.floor(u) : clamp(u)) * n;
    const i = Math.min(n - 1, Math.floor(u)),
      s = u - i;
    let k = 0;
    while (k < rows.length - 2 && rows[k + 1] < t) k++;
    const v = clamp((t - rows[k]) / (rows[k + 1] - rows[k]));
    const a = get(i, k),
      b = get(i + 1, k),
      d = get(i, k + 1),
      e = get(i + 1, k + 1);
    const p = V(a).lerp(e, Math.min(s, v));
    if (s > v) p.addScaledVector(V(b).sub(a), s - v);
    else p.addScaledVector(V(d).sub(a), v - s);
    if (offset) {
      const normal = V(b).sub(a).cross(V(d).sub(a)).normalize();
      if (o.flip) normal.negate();
      p.addScaledVector(normal, offset);
    }
    return p.toArray();
  }
  return at;
}

export function billow(rows, n = 28) {
  const curve = new CatmullRomCurve3(rows.map((row) => V(row.slice(0, 3))));
  return curve.getPoints(n).map((p, i) => {
    const x = (i * (rows.length - 1)) / n,
      k = Math.min(rows.length - 2, Math.floor(x));
    return [...p.toArray(), ...[3, 4].map((j) => lerp(rows[k][j], rows[k + 1][j], x - k))];
  });
}

const cloud = [
  [-1, 0.92],
  [-0.73, 0.9],
  [-0.48, 0.79],
  [-0.12, 0.79],
  [0.1, 0.72],
  [0.24, 0.53],
  [0.48, 0.53],
  [0.65, 0.68],
  [0.52, 0.77],
  [0.36, 0.7],
];
const fire = [
  [0.04, 0.77],
  [-0.16, 0.68],
  [-0.22, 0.48],
  [-0.05, 0.32],
  [0, 0.14],
  [-0.13, 0.02],
];
export function cloudScroll(m, at, u, du, v, dv, width, o = {}) {
  function curl(path, scale) {
    const pts = path.map(([x, y]) => at(u + du * x, v + dv * y, 2.8));
    // Raised tape, with the sweep axis taken from the dress surface.
    const normals = path.map(([x, y], i) =>
      V(at(u + du * x, v + dv * y, 4))
        .sub(V(pts[i]))
        .normalize()
    );
    m.grid(
      1,
      pts.length - 1,
      (a, t, i, k) => {
        const d = V(pts[Math.min(k + 1, pts.length - 1)])
          .sub(V(pts[Math.max(0, k - 1)]))
          .normalize();
        const axis = V(normals[k]).cross(d).normalize();
        return V(pts[k]).addScaledVector(axis, (0.5 - a) * width * scale * (0.82 + 1.85 * sin(t * PI)));
      },
      stops(0xc77d3d, gilt, gold),
      { ...trim, near: true, ...o }
    );
  }
  curl(cloud, 1);
  curl(fire, 0.76);
}

export function rosette(m, [x, y, z], r, c, edge = gold, o = {}) {
  const f = o.back ? -1 : 1,
    d = { n: 2, ...trim, out: [0, 0, f], ...o };
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5;
    const petal = (dist, dep, w) => [
      x + sin(a) * r * dist,
      y + cos(a) * r * dist,
      z + dep * f * r,
      w * r,
      w * r * 0.42,
    ];
    m.leaf(
      [petal(0.1, 0.06, 0.13), petal(0.62, 0.06, 0.41), petal(1, 0.13, 0.26), petal(1.12, 0.18, 0)],
      edge,
      d
    );
    m.leaf(
      [petal(0.18, 0.19, 0.08), petal(0.59, 0.17, 0.29), petal(0.93, 0.26, 0.18), petal(1.01, 0.29, 0)],
      c,
      { ...d, metal: 0.1, near: true }
    );
  }
  m.orb([x, y, z + f * r * 0.29], r * 0.31, gilt, { n: 6, m: 3, ...trim, ...o });
}

// Two tiers of shaded, pleated fabric with a lining receding into the wrist.
// The mouth is an oblique oval in the XY plane viewed from the front.
export function sleeve(
  m,
  s,
  a,
  { shoulder, elbow, centre, rw, rh, hem, inner, thread, border, pattern, bind }
) {
  const [x, y, z] = centre;
  const part = 'LowerArm' + a,
    upper = 'UpperArm' + a;
  const rows = [0, 0.18, 0.37, 0.56, 0.78, 0.926, 0.939, 0.979, 1];
  const drapeV = (u, t, lining = 0) => {
    const angle = TAU * u,
      sa = sin(angle),
      ca = cos(angle);
    const pleat = 1 + (0.048 + 0.046 * t) * cos(8 * angle + sin(t * PI)) + 0.018 * sin(14 * angle);
    const r = 1 - lining * 0.154,
      bottom = 1 - ca;
    const px = x + rw * sa * r * pleat + s * (ca * 15 + bottom * 1.8);
    const py = y + rh * ca * r * pleat + sa * s * 12 - lining * 27;
    const pz = z + ca * 55 - abs(sa) * 9 + 5 * cos(8 * angle) + lining * 17;
    const link = (i, v) => lerp(lerp(shoulder[i], elbow[i], t), lerp(elbow[i], v, t), t);
    return [
      link(0, px) + sa * (38 * (1 - t) + 11 * sin(t * PI)) + (lining ? s * 6 * t : 0),
      link(1, py) + ca * 17 * (1 - t) - sin(t * PI) * bottom * (lining ? 26 : 49),
      link(2, pz) + ca * (42 * (1 - t) + 24 * sin(t * PI)) - sin(t * PI) * bottom * (lining ? 1 : 15),
    ];
  };
  // Local surface starts at the shoulder and opens towards +Z.
  const options = {
    loop: true,
    flip: true,
    bind: bind ?? ((p) => [upper, part, clamp((shoulder[1] - p.y + 30) / 140)]),
  };
  const uv = drape(
    m,
    32,
    rows,
    drapeV,
    (u, t) => {
      if (t > 0.977) return thread;
      if (t > 0.93) return border;
      return tint(hem(u, t), 0.92 + 0.19 * cos(8 * TAU * u + sin(t * PI)));
    },
    { ...options, metal: (u, t, i, k) => (k >= 7 ? 0.55 : 0) }
  );
  // Each of the two inner layers flares past the previous one.
  drape(
    m,
    32,
    [0.69, 0.86, 0.98, 1],
    (u, t) => drapeV(u, t, 1),
    (u, t) => (t > 0.99 ? inner : tint(inner, 0.72 + 0.27 * cos(8 * TAU * u))),
    { ...options, fine: true }
  );
  drape(
    m,
    32,
    [0.71, 0.9, 0.98, 1],
    (u, t) => drapeV(u, t, 2),
    (u, t) => (t > 0.97 ? inner : tint(inner, 0.51 + 0.25 * cos(8 * TAU * u))),
    { ...options, fine: true }
  );
  m.grid(
    32,
    1,
    (u, t) => V(drapeV(u, 1, 2)).lerp(V([x, y - 32, z - 22]), t),
    stops(tint(inner, 0.38), 0x170e17),
    { loop: true, flip: true, bind: options.bind, fine: true }
  );
  if (pattern) pattern(uv, options.bind);
}
