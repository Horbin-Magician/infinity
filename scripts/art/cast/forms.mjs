/**
 * Section tools for the three realms. Dimensions on the design board are in
 * per-mille of the character's scale. Y up, Z forward, X to anatomical left.
 * Every panel shares vertices inside its paint boundary, including its seam.
 */
import { Color, Vector3 } from 'three';

export const { PI, sin, cos, abs, sqrt, pow } = Math;
export const TAU = 2 * PI;
export const sides = [-1, 1];
export const side = (s) => (s > 0 ? 'L' : 'R');
export const V = (p) => (p.isVector3 ? p.clone() : new Vector3(...p));
export const add = (p, d) => V(p).add(V(d)).toArray();
export const between = (a, b, t) => V(a).lerp(V(b), t).toArray();
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (t) => Math.max(0, Math.min(1, t));
export const spow = (x, p = 1) => Math.sign(x) * abs(x) ** p;
export const ramp = (a, b, t) => {
  const f = clamp((t - a) / (b - a));
  return f * f * (3 - 2 * f);
};
export const tint = (c, k) => new Color(c).multiplyScalar(k);
export const mix = (a, b, t) => new Color(a).lerp(new Color(b), clamp(t));
export const stops =
  (...colors) =>
  (_, t) => {
    const v = clamp(t) * (colors.length - 1),
      i = Math.min(colors.length - 2, Math.floor(v));
    return mix(colors[i], colors[i + 1], v - i);
  };
export const gold = 0xe5ad5e,
  gilt = 0xffde8a,
  bronze = 0x855031,
  black = 0x141521,
  ink = 0x202132;
export const metal = { metal: 0.88 },
  trim = { fine: true, metal: 0.9 },
  light = { fine: true, glow: 1 };
// Opt in by complete ornament, never by the size of individual triangles.
// Faces, attachment cords, light sources and moving silhouettes stay intact.
export const filigree = { ...trim, near: true };
const sample = (value, ...args) => (typeof value === 'function' ? value(...args) : value);
const axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const tangent = (list, i) =>
  V(list[Math.min(i + 1, list.length - 1)])
    .sub(V(list[Math.max(i - 1, 0)]))
    .normalize();
function perpendicular(ax, ref) {
  let u = V(ref);
  if (abs(u.dot(ax)) > 0.97) u = V(axes.find((a) => abs(V(a).dot(ax)) < 0.85));
  return u.addScaledVector(ax, -u.dot(ax)).normalize();
}

export class Model {
  bones = [];
  ids = new Map();
  vertices = [];
  coarse = [];
  fine = [];
  near = [];
  joint = 'Root';
  constructor(spec) {
    this.spec = spec;
    this.bone('Root', null, [0, 0, 0]);
  }
  bone(name, parent, point) {
    if (this.ids.has(name) || (parent && !this.ids.has(parent)))
      throw Error('Bad joint ' + name + ' ← ' + parent);
    this.ids.set(name, this.bones.length);
    this.bones.push({ name, parent: parent ? this.ids.get(parent) : null, point: V(point) });
    return this;
  }
  use(joint) {
    this.joint = joint;
    return this;
  }
  weights(p, bind) {
    const b = sample(bind ?? this.joint, p);
    const [a, c, t] = typeof b === 'string' ? [b, b, 0] : b;
    if (!this.ids.has(a) || !this.ids.has(c) || !Number.isFinite(t))
      throw Error('Missing binding ' + JSON.stringify(b));
    const k = Math.round(255 * clamp(t));
    return { j: [k === 255 ? 0 : this.ids.get(a), k === 0 ? 0 : this.ids.get(c), 0, 0], w: [255 - k, k, 0, 0] };
  }
  vertex(point, c, o, u, t, i, k) {
    const p = V(point),
      col = new Color(sample(c, u, t, i, k, p));
    if (o.shade) col.multiplyScalar(o.shade(u, t, i, k, p));
    const paint = [sample(o.glow ?? 0, u, t, i, k), sample(o.metal ?? 0, u, t, i, k), o.fine ? 1 : 0, 1];
    if (!p.toArray().every(Number.isFinite)) throw Error('Non-finite vertex on ' + this.spec.id);
    return this.vertices.push({ p, n: new Vector3(), col, paint, ...this.weights(p, o.bind) }) - 1;
  }
  triangle(a, b, c, o) {
    if (a === b || b === c || a === c) return;
    const points = [a, b, c].map((id) => this.vertices[id]);
    const [A, B, C] = points.map((v) => v.p);
    const n = V(B).sub(A).cross(V(C).sub(A));
    if (n.lengthSq() < 1e-14) return;
    n.normalize();
    const flip = o.out ? n.dot(V(sample(o.out, A, B, C))) < 0 : o.flip;
    if (flip) n.negate();
    for (let i = 0; i < 3; i++) {
      const v = points[i],
        e = V(points[(i + 1) % 3].p).sub(v.p),
        f = V(points[(i + 2) % 3].p).sub(v.p);
      v.n.addScaledVector(n, e.angleTo(f));
    }
    (o.near ? this.near : o.fine ? this.fine : this.coarse).push(a, flip ? c : b, flip ? b : c);
  }
  grid(n, m, fn, color, o = {}) {
    const cols = n + (o.loop ? 0 : 1),
      rows = [];
    for (let k = 0; k <= m; k++) {
      if (o.loopV && k === m) {
        rows.push(rows[0]);
        continue;
      }
      const row = [];
      for (let i = 0; i < cols; i++) {
        const p = V(fn(i / n, k / m, i, k));
        // A pole is one vertex and a fan instead of a ring of zero-area faces.
        const pole = i && p.distanceToSquared(this.vertices[row[0]].p) < 1e-12;
        row.push(pole ? row[0] : this.vertex(p, color, o, i / n, k / m, i, k));
      }
      rows.push(row);
    }
    for (let k = 0; k < m; k++)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % cols,
          a = rows[k][i],
          b = rows[k][j],
          c = rows[k + 1][j],
          d = rows[k + 1][i];
        this.triangle(a, b, c, o);
        this.triangle(a, c, d, o);
      }
    if (o.cap) {
      for (const k of [0, m]) {
        const row = rows[k];
        if (row[0] === row[1]) continue;
        const p = row.reduce((sum, id) => sum.add(this.vertices[id].p), new Vector3()).divideScalar(cols);
        const v = this.vertex(p, color, o, 0, k / m, 0, k);
        for (let i = 0; i < n; i++)
          this.triangle(v, row[i], row[(i + 1) % cols], { ...o, flip: k === 0 ? !o.flip : o.flip });
      }
    }
    return rows;
  }
  // Profile rows [height, half-width, half-depth, centre x, centre z].
  lathe(rows, c, o = {}) {
    const n = o.n ?? 12;
    return this.grid(
      n,
      rows.length - 1,
      (u, t, i, k) => {
        const [y, w, d = w, x = 0, z = 0] = rows[k],
          a = u * TAU + (o.angle ?? 0);
        const p = [x + w * spow(sin(a), o.power), y, z + d * spow(cos(a), o.power)];
        return o.shape?.(p, a, t, i, k) ?? p;
      },
      c,
      { loop: true, flip: rows.at(-1)[0] < rows[0][0], ...o }
    );
  }
  // Parallel transport the section frame around bends, even on a vertical path.
  // Rows [x, y, z, radius along reference, radius across reference].
  tube(rows, c, o = {}) {
    const points = rows.map((p) => V(p.slice(0, 3)));
    let u = V(o.ref ?? [1, 0, 0]);
    const bases = points.map((p, k) => {
      const ax = tangent(points, k);
      u = perpendicular(ax, u);
      return [u, V(u).cross(ax)];
    });
    return this.grid(
      o.n ?? 7,
      rows.length - 1,
      (s, t, i, k) => {
        const [x, y] = bases[k],
          r = rows[k][3],
          a = s * TAU + (o.angle ?? 0);
        return V(points[k])
          .addScaledVector(x, r * spow(sin(a), o.power))
          .addScaledVector(y, (rows[k][4] ?? r) * spow(cos(a), o.power));
      },
      c,
      { loop: true, ...o }
    );
  }
  orb([x, y, z], r, c, o = {}) {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r,
      m = o.m ?? 5;
    this.lathe(
      Array.from({ length: m + 1 }, (_, k) => {
        const a = PI * (k / m - 0.5);
        return [y + ry * spow(sin(a), o.round), rx * spow(cos(a), o.round), rz * spow(cos(a), o.round), x, z];
      }),
      c,
      { n: 8, ...o, cap: false }
    );
  }
  line(points, r, c, o = {}) {
    this.tube(
      points.map((p, i) => [...p, sample(r, i / (points.length - 1), i)]),
      c,
      { n: 4, fine: true, ...o }
    );
  }
  // A strip of paint or metal let into a panel, with variable width.
  stripe(points, w, c, o = {}) {
    const out = o.out ?? [0, 0, 1];
    this.grid(
      1,
      points.length - 1,
      (u, t, i, k) => {
        const p = V(points[k]),
          d = tangent(points, k);
        const axis = o.axis ? V(o.axis) : V(sample(out, p)).cross(d).normalize();
        return p.addScaledVector(axis, (u - 0.5) * sample(w, t, k));
      },
      c,
      { fine: true, out, ...o }
    );
  }
  facet(points, c, o = {}) {
    const idx = points.map((p, i) => this.vertex(p, c, o, i / points.length, i / points.length, i, 0));
    for (let i = 1; i + 1 < idx.length; i++) this.triangle(idx[0], idx[i], idx[i + 1], o);
  }
  // Profile perpendicular to +Z. Facing -Z mirrors only the section normal.
  roundel([x, y, z], r, depth, c, o = {}) {
    const [rx, ry] = Array.isArray(r) ? r : [r, r],
      f = o.back ? -1 : 1;
    this.tube(
      [
        [x, y, z, rx * 0.89, ry * 0.89],
        [x, y, z + depth * 0.25 * f, rx, ry],
        [x, y, z + depth * 0.8 * f, rx * 0.93, ry * 0.93],
        [x, y, z + depth * f, 0, 0],
      ],
      c,
      { n: 12, ...o }
    );
  }
  ring([x, y, z], r, w, c, o = {}) {
    const [rx, ry] = Array.isArray(r) ? r : [r, r];
    const n = o.n ?? 12,
      m = o.m ?? 4;
    this.grid(
      n,
      m,
      (u, t) => {
        const a = u * TAU,
          b = t * TAU;
        return [x + sin(a) * (rx + cos(b) * w), y + cos(a) * (ry + cos(b) * w), z + sin(b) * w];
      },
      c,
      { loop: true, loopV: true, fine: true, metal: 0.88, flip: true, ...o }
    );
  }
  // A tapered length of silk, hair or metal. Points give centre, half-width and relief.
  leaf(rows, c, o = {}) {
    const points = rows.map((a) => a.slice(0, 3));
    const axis = o.axis ? V(o.axis) : null,
      out = V(o.out ?? [0, 0, 1]);
    return this.grid(
      o.n ?? 4,
      rows.length - 1,
      (u, t, i, k) => {
        const span = axis ?? V(out).cross(tangent(points, k)).normalize(),
          s = u * 2 - 1;
        return V(points[k])
          .addScaledVector(span, rows[k][3] * s)
          .addScaledVector(out, (rows[k][4] ?? 0) * (1 - abs(s) ** (o.ridge ?? 1.55)));
      },
      c,
      { out, ...o }
    );
  }
}
