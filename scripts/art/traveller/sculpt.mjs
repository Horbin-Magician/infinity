/**
 * Eclipse / 旅人 | original rigged silhouette study, 2026-12.
 * Local authored mesh based on the turnaround. No image planes, web calls or generator output.
 * Run with Node and three@0.177 installed. All construction coordinates follow the model sheet
 * (right, down from crown, towards the viewer) and are converted to metres at export.
 */
import * as THREE from 'three';
import { V, v, clamp, floor, scale, game, sides, side } from './coordinates.mjs';

const X = V(1, 0, 0),
  Y = V(0, 1, 0),
  Z = V(0, 0, 1);
const PI = Math.PI,
  TAU = PI * 2,
  { cos, sin, abs, pow, sqrt } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const sgnpow = (n, p) => Math.sign(n) * Math.pow(Math.abs(n), p);
const mix = (a, b, t) => v(a).lerp(v(b), t);
const ccache = new Map();
function paint(c) {
  if (c?.isColor) return c.clone();
  if (!ccache.has(c)) ccache.set(c, new THREE.Color(c));
  return ccache.get(c).clone();
}
function tint(c, k) {
  return paint(c).multiplyScalar(k);
}
const blend = (a, b, t) => paint(a).lerp(paint(b), t);
const ink = 0x151f21,
  deep = 0x172827,
  jade = 0x29433f,
  mid = 0x39564e,
  sage = 0x70887a,
  cloth = 0x304a46,
  skin = 0xf0c7a2,
  skinD = 0xba805e,
  skinL = 0xffdeb9,
  red = 0xd83420,
  brightRed = 0xf3532d,
  redD = 0x841d18,
  gold = 0xdba354,
  goldL = 0xffdf89,
  goldD = 0x855027,
  metal = 0x503724,
  brown = 0x64402f,
  tan = 0x945f3f,
  hide = 0x392c28,
  soot = 0x231f20,
  pants = 0x383335,
  sole = 0x211f21,
  pitch = 0x121518;
// Keep all vertex, joint and material buffers local to one build.
export function sculpt({ lite = false } = {}) {
  const sections = new Map(),
    bones = [],
    bid = new Map(),
    EPS = 0.00001;
  let part,
    bind,
    casts = true;
  function section(name = 'InkTraveller', joint = 'Torso') {
    if (!sections.has(name))
      sections.set(name, { pos: [], norm: [], col: [], jnt: [], wt: [], idx: [], fine: [], lut: new Map() });
    part = sections.get(name);
    bind = joint;
    casts = true;
  }
  function bone(name, par, loc) {
    if (bid.has(name)) throw Error('Duplicate ' + name);
    const id = bones.length;
    bid.set(name, id);
    bones.push({ name, parent: par == null ? null : bid.get(par), p: v(loc) });
    if (par && !bid.has(par)) throw Error(par);
  }
  bone('Root', null, [0, floor, 0]);
  bone('Hips', 'Root', [0, 593, -5]);
  bone('Abdomen', 'Hips', [0, 509, 0]);
  bone('Torso', 'Abdomen', [0, 385, 0]);
  bone('Neck', 'Torso', [0, 226, 0]);
  bone('Head', 'Neck', [0, 159, 8]);
  for (const s of sides) {
    const a = side(s);
    bone('UpperArm' + a, 'Torso', [s * 145, 276, 0]);
    bone('LowerArm' + a, 'UpperArm' + a, [s * 210, 443, 4]);
    bone('Hand' + a, 'LowerArm' + a, [s * 272, 640, 16]);
    bone('Knuckle' + a, 'Hand' + a, [s * 289, 705, 20]);
    bone('Fingertips' + a, 'Knuckle' + a, [s * 295, 738, 22]);
    bone('Thumb' + a, 'Hand' + a, [s * 270, 665, 41]);
    bone('UpperLeg' + a, 'Hips', [s * 65, 601, -3]);
    bone('LowerLeg' + a, 'UpperLeg' + a, [s * 90, 966, 14]);
    bone('Foot' + a, 'LowerLeg' + a, [s * 110, 1324, -4]);
    bone('CoatFront' + a, 'Hips', [s * 69, 592, 57]);
    bone('CoatBack' + a, 'Hips', [s * 69, 592, -70]);
  }
  bone('scarf_anchor', 'Torso', [0, 215, -58]);
  bone('pack_anchor', 'Torso', [0, 353, -84]);
  bone('main_god_watch', 'LowerArm.L', [288, 611, 16]);
  for (const s of sides) {
    const a = side(s);
    bone('Wind1' + a, 'scarf_anchor', [0, 207, -63]);
    bone('Wind2' + a, 'Wind1' + a, [114, 213 + s * 18, -188]);
    bone('Wind3' + a, 'Wind2' + a, [280, 216 + s * 44, -251]);
  }
  section();
  const w2 = (j, k, t) => (t <= 0 ? j : t >= 1 ? k : { [j]: 1 - t, [k]: t });
  function weights(p) {
    let w = typeof bind === 'function' ? bind(p) : bind;
    if (typeof w === 'string') w = { [w]: 1 };
    const ar = Object.entries(w)
      .filter(([, n]) => n > EPS)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const z = ar.reduce((sum, [, n]) => sum + n, 0);
    if (!z) throw Error('Empty skin');
    const j = [],
      f = [];
    for (const [id, n] of ar) {
      if (!bid.has(id)) throw Error('Unknown bone ' + id);
      j.push(bid.get(id));
      f.push(n / z);
    }
    while (j.length < 4) {
      j.push(0);
      f.push(0);
    }
    return [j, f];
  }
  function push(p, n, c) {
    const [j, f] = weights(p);
    const pos = game(p).toArray();
    const normal = [n.x, -n.y, n.z];
    const col = paint(c)
      .toArray()
      .map((x) => Math.round(clamp(x) * 65535));
    const key = pos
      .concat(normal, col, j, f)
      .map((x) => x.toFixed(6))
      .join('/');
    if (part.lut.has(key)) return part.lut.get(key);
    const id = part.pos.length / 3;
    part.pos.push(...pos);
    part.norm.push(...normal);
    part.col.push(...col);
    part.jnt.push(...j);
    part.wt.push(...f);
    part.lut.set(key, id);
    return id;
  }
  function tri(a, b, c, color, out = Z, ns = null, smooth = 0) {
    a = v(a);
    b = v(b);
    c = v(c);
    let n = v(c).sub(a).cross(v(b).sub(a));
    if (n.lengthSq() < 1e-9) return;
    n.normalize();
    let flip = n.dot(out) < 0;
    if (flip) n.negate();
    const px = [a, b, c],
      cc = Array.isArray(color) ? color : [color, color, color];
    const ids = px.map((p, i) => push(p, smooth && ns ? mix(n, ns[i], smooth).normalize() : n, cc[i]));
    const outIdx = casts ? part.idx : part.fine;
    if (flip) outIdx.push(ids[0], ids[2], ids[1]);
    else outIdx.push(...ids);
  }
  function quad(a, b, c, d, col, out = Z, ns = null, smooth = 0) {
    const colors = Array.isArray(col) ? col : [col, col, col, col];
    for (const idx of [
      [0, 1, 2],
      [0, 2, 3],
    ])
      tri(
        ...idx.map((i) => [a, b, c, d][i]),
        idx.map((i) => colors[i]),
        out,
        ns && idx.map((i) => ns[i]),
        smooth
      );
  }
  function disk(ctr, u, vv, rx, ry, c, n = 14, normal = Z) {
    ctr = v(ctr);
    const p = (t) =>
      v(ctr)
        .addScaledVector(u, cos(t) * rx)
        .addScaledVector(vv, sin(t) * ry);
    for (let i = 0; i < n; i++)
      tri(ctr, p((i * TAU) / n), p(((i + 1) * TAU) / n), typeof c === 'function' ? c(i) : c, normal);
  }
  // Sweep an ellipse or superellipse through a hand-placed list of rings.
  // A fixed direction gives horizontal rings even when their centers are offset.
  function tube(rows, n, mat, opt = {}) {
    const { power = 1, twist = 0, ref = Z, axis, warp, cap = true, smooth = 0.32, mod = 0 } = opt;
    const N = rows.length;
    const rings = [];
    if (lite) n = { 4: 3, 5: 4, 6: 4, 7: 5, 8: 6, 10: 8, 11: 8, 12: 8, 14: 10, 16: 10, 18: 12, 20: 14 }[n] || n;
    for (let i = 0; i < N; i++) {
      const row = rows[i],
        o = V(...row.slice(0, 3)),
        d = axis
          ? v(axis)
          : V(...rows[Math.min(i + 1, N - 1)].slice(0, 3))
              .sub(V(...rows[Math.max(i - 1, 0)].slice(0, 3)))
              .normalize();
      const w = v(d)
          .cross(abs(v(d).dot(ref)) > 0.96 ? X : ref)
          .normalize(),
        h = v(w).cross(d).normalize();
      const cols = [];
      for (let j = 0; j < n; j++) {
        const a = (j * TAU) / n + (row[5] || 0) + twist;
        const r1 = sgnpow(sin(a), power),
          r2 = sgnpow(cos(a), power),
          p = v(o)
            .addScaledVector(w, row[3] * r1)
            .addScaledVector(h, row[4] * r2);
        if (warp) warp(p, a, i, j, o);
        const norm = v(w)
          .multiplyScalar(sgnpow(sin(a), 2 - power) / Math.max(0.1, row[3]))
          .addScaledVector(h, sgnpow(cos(a), 2 - power) / Math.max(0.1, row[4]))
          .normalize();
        cols.push({ p, norm });
      }
      rings.push({ o, cols, d });
    }
    for (let i = 0; i < N - 1; i++)
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n,
          a = rings[i].cols[j],
          b = rings[i].cols[k],
          c = rings[i + 1].cols[k],
          d = rings[i + 1].cols[j];
        const out = v(a.norm).add(b.norm).add(c.norm).add(d.norm).normalize();
        const base =
          typeof mat === 'function' ? mat(i, j, ((j + 0.5) * TAU) / n, out) : Array.isArray(mat) ? mat[i] : mat;
        const col = mod
          ? tint(base, 1 + mod * (0.55 * out.z - 0.5 * out.x - 0.38 * out.y + 0.3 * sin(j * 7.3 + i * 1.8)))
          : base;
        const cut = opt.chisel?.(i, j, ((j + 0.5) * TAU) / n, out) || 0;
        if (cut) {
          tri(a.p, b.p, c.p, tint(col, 1 + cut), out, [a.norm, b.norm, c.norm], smooth);
          tri(a.p, c.p, d.p, tint(col, 1 - cut), out, [a.norm, c.norm, d.norm], smooth);
        } else quad(a.p, b.p, c.p, d.p, col, out, [a.norm, b.norm, c.norm, d.norm], smooth);
      }
    for (const idx of cap === true ? [0, N - 1] : cap || []) {
      const { o, cols, d } = rings[idx],
        out = v(d).multiplyScalar(idx ? 1 : -1);
      const col =
        typeof mat === 'function'
          ? mat(idx ? N - 2 : 0, 0, 0, out)
          : Array.isArray(mat)
            ? mat[idx ? N - 2 : 0]
            : mat;
      for (let j = 0; j < n; j++) tri(o, cols[j].p, cols[(j + 1) % n].p, col, out);
    }
    return rings;
  }
  function horizontal(rows, n, c, opt = {}) {
    return tube(rows, n, c, { axis: Y, ...opt });
  }
  function bead(center, r, c, n = 10, m = 6, opt = {}) {
    if (lite) m = Math.max(3, m - 1);
    const o = v(center),
      arr = [];
    for (let i = 0; i <= m; i++) {
      const a = (i * PI) / m;
      arr.push([o.x, o.y - r[1] * cos(a), o.z, r[0] * sin(a), r[2] * sin(a)]);
    }
    horizontal(arr, n, c, { smooth: 0.75, cap: false, ...opt });
  }
  function line(points, c, r = 1.3, n = 5, opt = {}) {
    tube(
      points.map((p) => [...v(p).toArray(), r, r]),
      n,
      c,
      { cap: false, smooth: 0.55, ...opt }
    );
  }
  function strip(points, width, c, ref = Z) {
    const rails = points.map((p, i) => {
      let q = v(points[Math.min(i + 1, points.length - 1)])
        .sub(v(points[Math.max(i - 1, 0)]))
        .cross(ref)
        .normalize();
      let w = typeof width === 'number' ? width : width[i];
      return [v(p).addScaledVector(q, w), v(p).addScaledVector(q, -w)];
    });
    for (let i = 0; i < rails.length - 1; i++)
      quad(...rails[i], rails[i + 1][1], rails[i + 1][0], Array.isArray(c) ? c[i] : c, ref);
  }
  function box(x, y, z, rx, ry, rz, c, bev = 3, powr = 0.31) {
    const b = Math.min(bev, rx * 0.8, ry * 0.8, rz * 0.8);
    horizontal(
      [
        [x, y - ry, z, rx - b, rz - b],
        [x, y - ry + b, z, rx, rz],
        [x, y + ry - b, z, rx, rz],
        [x, y + ry, z, rx - b, rz - b],
      ],
      8,
      [tint(c, 1.33), c, tint(c, 0.67)],
      { twist: PI / 8, power: powr, smooth: 0 }
    );
  }
  function coin(center, normal, r, gem = false, n = 16, rays = 0) {
    if (lite) {
      n = 10;
      rays = 0;
    }
    const o = v(center),
      d = v(normal).normalize(),
      w = Y.clone().cross(d).normalize(),
      h = v(d).cross(w);
    const pt = (u, yy, depth) =>
      v(o)
        .addScaledVector(w, u * r)
        .addScaledVector(h, yy * r)
        .addScaledVector(d, depth * r);
    const ring = (rad, dep, a) => pt(rad * sin(a), rad * cos(a), dep);
    disk(pt(0, 0, -0.24), w, h, 0.98 * r, 0.98 * r, metal, n, v(d).negate());
    const rows = [
      [0.98, -0.24],
      [1, 0],
      [0.91, 0.105],
      [0.72, 0.11],
      [0.65, 0.07],
      [0.59, 0.16],
      [0.52, 0.195],
    ];
    for (let j = 0; j < n; j++) {
      const a = (TAU * j) / n,
        b = (TAU * (j + 1)) / n,
        brite = 0.85 - 0.42 * cos(a + 0.3);
      for (let i = 0; i < rows.length - 1; i++) {
        const [a1, d1] = rows[i],
          [a2, d2] = rows[i + 1];
        quad(
          ring(a1, d1, a),
          ring(a1, d1, b),
          ring(a2, d2, b),
          ring(a2, d2, a),
          tint([metal, goldL, gold, goldD, goldL, metal][i], brite),
          i === 0
            ? v(w)
                .multiplyScalar(sin(a + 0.15))
                .addScaledVector(h, cos(a + 0.15))
            : d
        );
      }
      const col = gem ? (cos(a) > 0.05 ? 0xf88b19 : 0xb6490f) : pitch;
      tri(
        pt(0, 0, 0.26),
        ring(0.52, 0.195, a),
        ring(0.52, 0.195, b),
        gem ? [0xf77916, col, col] : [0x302b29, pitch, pitch],
        d
      );
    }
    for (let j = 0; j < rays; j++) {
      const a = (TAU * j) / rays;
      tri(ring(0.91, 0.115, a - 0.046), ring(0.91, 0.115, a + 0.048), ring(0.724, 0.115, a + 0.146), metal, d);
    }
    if (gem) disk(pt(-0.26, -0.3, 0.25), w, h, 0.13 * r, 0.07 * r, 0xffefbb, 7, d);
  }

  // Sculpted planes and raised inkwork around the eyes, independent of camera.
  function head() {
    bind = 'Head';
    // height, half width, central plane, transition to ear, occiput, nose
    const r = [
      [32, 17, 25, -6, -30, 0],
      [43, 43, 46, -4, -48, 0],
      [65, 56, 63, -3, -57, 0],
      [84, 55, 69, 1, -59, 0],
      [100, 53, 71, 4, -59, 2],
      [111, 52, 68, 5, -55, 7],
      [121, 51, 69, 6, -52, 10],
      [133, 48, 70, 9, -42, 17],
      [139, 46, 71, 12, -38, 7],
      [143, 45, 71, 14, -34, 0],
      [150, 43, 73, 15, -25, 0],
      [155, 42, 71, 17, -16, 0],
      [161, 37, 70, 23, -5, 0],
      [174, 22, 72, 40, 22, 0],
      [180, 12, 69, 50, 36, 0],
      [181, 8, 64, 54, 41, 0],
    ];
    function row(y) {
      let i = 0;
      while (i < r.length - 2 && y > r[i + 1][0]) i++;
      const a = r[i],
        b = r[i + 1],
        t = clamp((y - a[0]) / (b[0] - a[0]));
      return a.map((q, j) => lerp(q, b[j], t));
    }
    function face(x, y, dep = 0) {
      const [, w, f, e, , nose] = row(y);
      const z =
        f -
        (f - e) * (1 - sqrt(Math.max(0, 1 - pow(clamp(abs(x) / w), 2.54)))) +
        nose * pow(clamp(1 - abs(x) / 12), 1.55);
      return V(x, y, z + dep);
    }
    const cuts = [
      -1, -0.94, -0.83, -0.68, -0.51, -0.34, -0.21, -0.11, 0, 0.11, 0.21, 0.34, 0.51, 0.68, 0.83, 0.94, 1,
    ];
    const loops = r.map(([y, w, f, e, b, k]) => {
      const a = cuts.map((u) => face(u * w, y));
      for (let j = 1; j < 10; j++) a.push(V(w * cos((PI * j) / 10), y, e + (b - e) * sin((PI * j) / 10)));
      return a;
    });
    for (let i = 0; i < r.length - 1; i++) {
      const n = loops[i].length;
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n,
          front = j < 16;
        const norm = front
          ? V((0.38 * (j - 7.5)) / 8, 0, 1)
          : V(cos(((j - 15.5) * PI) / 10), 0, -sin(((j - 15.5) * PI) / 10));
        const base = front
          ? abs(j - 7.5) > 6
            ? 0xdca584
            : j === 7 && i > 4 && i < 8
              ? 0xd69b76
              : i === 14
                ? skinD
                : skin
          : skinD;
        const ns = [j, k, k, j].map((t, index) => {
          const row = i + (index > 1 ? 1 : 0);
          return front ? V(0.57 * cuts[t], Math.max(0, row - 12) * 0.1, 1).normalize() : norm;
        });
        quad(loops[i][j], loops[i][k], loops[i + 1][k], loops[i + 1][j], base, norm, ns, front ? 0.9 : 0.6);
      }
    }
    const under = loops.at(-1);
    for (let i = 0; i < under.length; i++) tri([0, 181, 54], under[i], under[(i + 1) % under.length], skinD, Y);
    for (const s of sides) {
      casts = false;
      const pt = (x, y, d = 0.9) => face(x * s, y, d);
      function panel(list, c, d = 1) {
        let mid = list.reduce((p, [x, y]) => p.add(V(x, y, 0)), V()).multiplyScalar(1 / list.length);
        for (let j = 0; j < list.length; j++)
          tri(pt(mid.x, mid.y, d), pt(...list[j], d), pt(...list[(j + 1) % list.length], d), c);
      }
      // brow, eyelid, whites, clipped amber iris, glint
      panel(
        [
          [7, 106],
          [13, 99],
          [34, 90],
          [43, 95],
          [34, 95],
          [20, 101],
        ],
        pitch,
        2
      );
      const eyeStart = part.pos.length / 3;
      panel(
        [
          [11, 112],
          [15, 107],
          [39, 104],
          [43, 102],
          [38, 110],
          [33, 115],
          [19, 115],
          [13, 114],
        ],
        0x281c1d,
        1.5
      );
      panel(
        [
          [13, 113],
          [17, 109],
          [37, 106.8],
          [34, 111],
          [32, 113.3],
          [22, 114.3],
          [15, 113.4],
        ],
        0xfff3d6,
        2.4
      );
      panel(
        [
          [18, 108],
          [28.4, 106.8],
          [28, 110],
          [25.7, 113.5],
          [22, 114.2],
          [19, 112.6],
        ],
        0x462816,
        3
      );
      panel(
        [
          [18.9, 109.6],
          [27.5, 108],
          [26.9, 111],
          [24.7, 113],
          [22, 113.2],
          [19.7, 112],
        ],
        0xca7f25,
        3.5
      );
      panel(
        [
          [21, 108],
          [26, 107.7],
          [25, 110.7],
          [23, 111.3],
          [21.3, 110],
        ],
        0x231416,
        3.9
      );
      panel(
        [
          [20.1, 109],
          [21.9, 108.6],
          [21.7, 110.2],
          [20.2, 110.8],
        ],
        0xfff7db,
        4.4
      );
      const lidStart = part.pos.length / 3;
      panel(
        [
          [11.2, 111.8],
          [14.2, 106.6],
          [34, 103.8],
          [43.2, 102],
          [38, 106.1],
          [17, 109.3],
        ],
        0x140f11,
        4.15
      );
      // Only these raised shapes close. Don't deform the brows, cheek
      // or the lock of hair that overlaps the inner corner.
      if (!lite) (part.eyes ??= []).push([eyeStart, lidStart, part.pos.length / 3]);
      panel(
        [
          [45.1, 118],
          [38, 137],
          [42, 124],
        ],
        0xca906a,
        0.96
      );
      panel(
        [
          [2, 139],
          [4, 137.2],
          [7.3, 137.8],
          [4.4, 138.7],
        ],
        0x512c20,
        1.4
      );
      panel(
        [
          [0, 150.3],
          [4, 149.3],
          [15, 152.5],
          [3, 151],
          [0, 151.35],
        ],
        0x3d2322,
        1.52
      );
      panel(
        [
          [0, 155.6],
          [7, 155.5],
          [4, 157.5],
          [0, 157.9],
        ],
        0xc58d6b,
        1.2
      );
      bead([51 * s, 123, 5], [9, 17, 12], skin, 8, 5, { smooth: 0.48 });
      bead([56.4 * s, 122, 10], [4.6, 11, 7.2], skinD, 7, 4, { smooth: 0.28 });
      line(
        [
          [58 * s, 127, 10],
          [58 * s, 120, 13],
          [57 * s, 116, 12],
        ],
        skin,
        1.7,
        4
      );
    }
    // Chunky, curved hair locks with an ink underside and a broken jade highlight.
    casts = true;
    const hair = 0x1a1e20,
      light = 0x333b3d,
      dark = 0x101316;
    horizontal(
      [
        [0, 19, -7, 15, 26],
        [0, 27, -9, 49, 56],
        [0, 49, -8, 66, 73],
        [0, 76, -7, 68, 76],
        [0, 103, -6, 63, 71],
        [0, 127, -13, 55, 56],
        [0, 149, -25, 42, 36],
        [0, 167, -31, 27, 17],
      ],
      18,
      (i, j, a) => (cos(a) > 0.51 && i >= 3 ? dark : hair),
      {
        warp(p, a, i) {
          const t = clamp((cos(a) - 0.3) * 1.5);
          if (i > 2) {
            p.y -= t * (i - 2) * 9;
            p.z -= t * (i - 2) * 8;
          }
        },
        mod: 0.36,
        smooth: 0.2,
      }
    );
    function lock(rows, ref = Z, k = 1) {
      const tintmap = [0x404848, 0x2d3435, dark, 0x0f1214, 0x262a2c, hair];
      casts = false;
      if (!lite && rows.length >= 5) {
        const cr = new THREE.CatmullRomCurve3(
            rows.map((q) => V(...q.slice(0, 3))),
            false,
            'catmullrom',
            0.6
          ),
          N = rows.length - 1;
        rows = Array.from({ length: N * 2 + 1 }, (_, j) => {
          const i = Math.floor(j / 2),
            h = rows[i],
            t = rows[Math.min(N, i + 1)];
          return [...cr.getPoint(j / (N * 2)).toArray(), lerp(h[3], t[3], j % 2 * .5), lerp(h[4], t[4], j % 2 * .5)];
        });
      }
      tube(rows, 6, (i, j) => tint(tintmap[j], k * (i === 0 ? 0.6 : i === 2 ? 1.19 : i > 4 ? 0.59 : 0.82)), {
        ref,
        cap: false,
        smooth: 0.38,
        mod: 0.15,
      });
    }
    // Crown, windswept forelock, exposed temples.
    if (!lite) {
      // Narrow split ends bridge the broad painted locks. Keep the
      // forehead readable from the front and the temple in profile.
      lock([[2, 38, 66, 5, 4], [-16, 52, 84, 4, 3], [-22, 72, 83, 2, 2],
        [-18, 88, 82, .15, .2]], Z, 1.55);
      lock([[38, 55, 61, 5, 5], [50, 69, 56, 5, 4], [55, 87, 45, 3, 2],
        [65, 96, 35, .15, .2]], Z, 1.35);
      lock([[-34, 48, 59, 5, 4], [-58, 57, 56, 3, 3], [-74, 56, 54, 2, 2],
        [-87, 47, 44, .1, .1]], Z, 1.35);
    }
    lock(
      [
        [20, 53, 34, 16, 14],
        [3, 27, 45, 21, 18],
        [-29, 25, 42, 16, 12],
        [-58, 34, 34, 9, 8],
        [-84, 48, 25, 0.1, 0.1],
      ],
      Z,
      1.12
    );
    lock([
      [20, 50, 47, 18, 16],
      [6, 39, 58, 23, 16],
      [-24, 47, 65, 18, 12],
      [-57, 65, 54, 16, 9],
      [-89, 65, 38, 8, 5],
      [-105, 42, 26, 0.1, 0.1],
    ]);
    lock(
      [
        [21, 41, 60, 11, 10],
        [-4, 49, 73, 19, 16],
        [-17, 65, 77, 12, 11],
        [-13, 86, 79, 7, 6],
        [-5, 99, 82, 4, 3],
        [4, 111, 84, 0.1, 0.1],
      ],
      Z,
      1.17
    );
    lock([
      [7, 47, 66, 12, 8],
      [-13, 53, 71, 16, 11],
      [-31, 73, 67, 13, 8],
      [-47, 92, 48, 9, 9],
      [-48, 121, 36, 0.1, 0.1],
    ]);
    lock([
      [-17, 55, 59, 12, 10],
      [-42, 63, 59, 19, 12],
      [-58, 79, 43, 14, 12],
      [-82, 83, 26, 9, 7],
      [-125, 93, 6, 0.1, 0.1],
    ]);
    lock(
      [
        [-26, 71, 52, 10, 8],
        [-47, 81, 46, 14, 12],
        [-56, 101, 31, 9, 7],
        [-55, 114, 29, 4, 4],
        [-48, 129, 22, 0.1, 0.1],
      ],
      Z,
      0.75
    );
    lock([
      [14, 57, 61, 11, 11],
      [28, 45, 55, 17, 15],
      [45, 55, 51, 19, 12],
      [60, 73, 43, 11, 9],
      [80, 75, 16, 7, 6],
      [93, 68, -3, 0.1, 0.1],
    ]);
    lock(
      [
        [20, 61, 64, 6, 9],
        [36, 63, 64, 12, 11],
        [48, 77, 51, 14, 11],
        [54, 97, 37, 9, 7],
        [48, 118, 31, 0.1, 0.1],
      ],
      Z,
      0.9
    );
    lock([
      [22, 55, 26, 15, 13],
      [37, 37, 23, 13, 12],
      [39, 27, 6, 10, 9],
      [35, 13, -7, 6, 6],
      [17, 2, -22, 0.1, 0.1],
    ]);
    lock(
      [
        [17, 46, 14, 14, 9],
        [4, 23, 6, 19, 14],
        [-15, 11, 2, 12, 8],
        [-43, 12, -3, 6, 5],
        [-76, 28, -6, 0.1, 0.1],
      ],
      Z,
      1.4
    );
    for (const s of sides) {
      const ref = V(s, 0, 0.1).normalize();
      const m = s < 0 ? 1 : 0;
      lock(
        [
          [s * 26, 41, 20, 10, 14],
          [s * 54, 44, 5, 21, 16],
          [s * (68 + 6 * m), 54, -30, 17, 13],
          [s * (72 + 9 * m), 62, -64, 8, 8],
          [s * (76 + 20 * m), 40, -98, 0.1, 0.1],
        ],
        ref,
        1.14
      );
      lock(
        [
          [s * 46, 60, 22, 14, 13],
          [s * 57, 66, 0, 18, 18],
          [s * 64, 84, -34, 19, 14],
          [s * (71 + m * 12), 89, -77, 10, 9],
          [s * (87 + m * 10), 77, -105, 0.1, 0.1],
        ],
        ref,
        0.94
      );
      lock(
        [
          [s * 50, 73, 12, 10, 9],
          [s * 60, 92, -17, 21, 15],
          [s * 62, 111, -50, 14, 10],
          [s * (74 + 6 * m), 112, -74, 9, 7],
          [s * (85 + 7 * m), 95, -94, 0.1, 0.1],
        ],
        ref,
        0.85
      );
      lock(
        [
          [s * 55, 85, 6, 8, 8],
          [s * 67, 85, -5, 12, 8],
          [s * (78 + m * 14), 91, -35, 8, 7],
          [s * (90 + 15 * m), 94, -53, 5, 4],
          [s * (103 + 6 * m), 82, -73, 0.1, 0.1],
        ],
        ref,
        0.85
      );
      lock(
        [
          [s * 45, 97, -20, 11, 12],
          [s * 54, 113, -36, 13, 10],
          [s * 59, 126, -47, 11, 10],
          [s * 62, 140, -51, 0.1, 0.1],
        ],
        ref
      );
    }
    for (let j = -3; j <= 3; j++) {
      if (lite && j % 2 !== 0) continue;
      const x = j * 15,
        y = 29 + abs(j) * 4,
        dep = -76 + abs(j) * 6;
      lock(
        [
          [x * 0.6, y, -27, 13, 9],
          [x * 0.92, y + 15, dep + 15, 18, 15],
          [x - 2, y + 39, dep, 17, 12],
          [x - 10, y + 61, dep - 7, 12, 10],
          [x - 33, y + 81, dep - 1, 0.1, 0.1],
        ],
        V(0, 0, -1),
        1 + 0.15 * sin(j)
      );
      lock(
        [
          [x, 74, dep + 13, 11, 12],
          [x + 5, 100, dep, 14, 15],
          [x * 0.97, 124, dep + 11, 15, 12],
          [x * 0.87 - 4, 157 - abs(j) * 4, dep + 16, 0.1, 0.1],
        ],
        V(0, 0, -1),
        0.88
      );
    }
    casts = true;
    bind = (p) => w2('Head', 'Neck', (p.y - 154) / 51);
    horizontal(
      [
        [0, 133, 1, 30, 34],
        [0, 168, 1, 34, 33],
        [0, 210, 2, 43, 44],
        [0, 234, 2, 44, 43],
      ],
      12,
      skinD
    );
  }
  head();
  // Open a sliver of neck between the jaw and the collar.
  for (let i = 0; i < part.pos.length / 3; i++) {
    if (part.jnt[4 * i] === bid.get('Head')) part.pos[3 * i + 1] += 5.4 * scale;
  }

  // Mandarin collar, folded scarf, cross-front coat and saddle leather belt.
  function body() {
    bind = (p) =>
      p.y > 468 ? w2('Abdomen', 'Hips', (p.y - 468) / 68) : w2('Torso', 'Abdomen', (p.y - 377) / 91);
    const bodyRows = [
      [0, 209, 0, 65, 61],
      [0, 229, 0, 124, 78],
      [0, 255, 0, 174, 91],
      [0, 278, 0, 169, 100],
      [0, 324, 0, 144, 103],
      [0, 385, 0, 114, 90],
      [0, 423, -2, 97, 80],
      [0, 446, -3, 104, 81],
      [0, 469, 0, 93, 80],
      [0, 482, 0, 98, 82],
      [0, 501, 0, 90, 78],
      [0, 542, -2, 105, 85],
      [0, 586, -1, 113, 84],
      [0, 633, -1, 104, 81],
    ];
    function chest(x, y) {
      let i = 0;
      while (i < bodyRows.length - 2 && bodyRows[i + 1][1] < y) i++;
      const a = bodyRows[i],
        b = bodyRows[i + 1],
        t = clamp((y - a[1]) / (b[1] - a[1]));
      const r = lerp(a[3], b[3], t),
        d = lerp(a[4], b[4], t),
        z = lerp(a[2], b[2], t);
      return z + d * pow(clamp(1 - pow(abs(x) / r, 2.6)), 1 / 2.6);
    }
    const warped = (p, a, i, j) => {
      if (i === 2 || i === 3) p.y -= abs(sin(a)) ** 4 * 3;
      if (i >= 5 && i <= 9) p.y += sin(3 * a + i) * 5;
    };
    horizontal(
      bodyRows,
      20,
      (i, j, a) => {
        const l = [mid, sage, 0x476257, 0x39544b, cloth, jade, mid, deep, jade, deep, deep, ink, soot][i];
        return tint(l, 1 + 0.15 * cos(7 * a + i) - 0.31 * abs(sin(a)));
      },
      {
        power: 0.76,
        smooth: 0.48,
        warp: warped,
        mod: 0.27,
        chisel: (i, j, a) => (i >= 1 && i < 9 ? 0.25 * sin(j * 0.83 - i * 1.9) : 0),
      }
    );
    casts = false;
    for (const s of sides) {
      const seam = [
        [s * 67, 224, 52],
        [s * 110, 238, 62],
        [s * 150, 251, 56],
        [s * 172, 255, 29],
        [s * 172, 255, -24],
        [s * 149, 246, -61],
        [s * 101, 233, -68],
      ];
      strip(seam, 2.6, 0x6b8372, V(s * 0.38, -0.9, 0).normalize());
      strip(
        [
          [s * 52, 232, -76],
          [s * 98, 252, -82],
          [s * 149, 275, -77],
          [s * 152, 305, -63],
        ],
        2,
        0x22322e,
        V(0, 0, -1)
      );
      tri([s * 68, 352, 93], [s * 90, 319, 89], [s * 77, 344, 91], 0x496659);
      tri([s * 64, 404, 75], [s * 89, 377, 72], [s * 71, 399, 72], 0x1c302e);
    }
    const arc = [
      [51, 228],
      [47, 250],
      [13, 274],
      [-5, 296],
      [-24, 319],
      [-33, 346],
      [-40, 378],
      [-44, 402],
      [-46, 424],
      [-46, 447],
      [-49, 470],
      [-49, 498],
    ];
    const border = arc.map(([x, y], i) => [x, y, i === 0 ? 65 : chest(x, y) + 3]);
    strip(border, 6.2, ink);
    strip(
      border.map(([x, y, z]) => [x, y, z + 1.3]),
      3.9,
      gold
    );
    strip(
      border.map(([x, y, z]) => [x - 1.3, y, z + 2.1]),
      1.2,
      goldL
    );
    function frog(x, y, k) {
      const z = chest(x, y) + 3;
      for (const s of sides) {
        const cx = x + s * 25 * k,
          cz = chest(cx, y) + 3;
        const p = (dx, dy, d) => [cx + s * dx * k, y + dy * k, cz + d];
        if (lite) {
          bead(p(1, 0, 2), [6.5 * k, 7.1 * k, 4.7], gold, 6, 3);
          continue;
        }
        line(
          [
            p(-4, -2, 0),
            p(-5, -8, 0),
            p(1, -10, 2),
            p(5, -5, 2),
            p(10, -5, 1),
            p(12, 0, 1),
            p(10, 5, 2),
            p(5, 5, 2),
            p(2, 9, 2),
            p(-5, 8, 2),
            p(-5, 3, 1),
          ],
          gold,
          2.1 * k,
          4
        );
        bead(p(1, 0.4, 3), [4.2 * k, 3.7 * k, 3.2], goldL, 6, 3);
      }
      line(
        [
          [x - 26 * k, y, chest(x - 26 * k, y) + 5],
          [x, y, z + 7],
          [x + 26 * k, y, chest(x + 26 * k, y) + 5],
        ],
        gold,
        3.3 * k,
        7,
        { cap: true }
      );
      tube(
        [
          [x - 3.7 * k, y, z + 7, 6 * k, 6 * k],
          [x + 3.7 * k, y, z + 7, 6 * k, 6 * k],
        ],
        7,
        goldL
      );
    }
    frog(-10, 303, 1);
    frog(-38, 372, 0.96);
    frog(-46, 434, 0.9);
    frog(-49, 481, 0.68);
    // Gold-thread eclipse over a mountain ridge, following the coat panels.
    // The breast badge repeats the negative space of the sky in the hub.
    if (!lite) {
      const silk = (x, y, h = 4) => [x, y, chest(x, y) + h];
      const sun = (a, r) => silk(52 + r * cos(a), 322 + r * sin(a), 4.8);
      for (let i = 0; i < 19; i++) {
        const a = -.05 * PI - i * PI / 16, b = a - PI / 16;
        quad(sun(a, 21), sun(a, 19), sun(b, 19), sun(b, 21), gold);
        if (i % 2) tri(sun(a - .07, 24), sun(a + .07, 24), sun(a, i === 9 ? 32 : 27), gold);
      }
      const ridge = [[14, 337], [32, 326], [39, 330], [56, 310], [72, 327], [84, 324]];
      for (let i = 1; i < ridge.length; i++) {
        const [x, y] = ridge[i - 1], [u, w] = ridge[i];
        tri(silk(x, y), silk(u, w), silk(48, 344), i % 2 ? sage : 0x47695b);
      }
      strip(ridge.map(([x, y]) => silk(x, y, 6)), [.1, 1, 1, 1.8, 1, .1], goldL);
      for (let i = 0; i < 3; i++) {
        const x = 28 + i * 9, y = 342 + i * 5;
        strip([silk(x, y, 7), silk(53, y - 2, 7), silk(81 - i * 8, y - 4, 7)], [.2, 1.25, .2], gold);
      }
    }
    bind = 'Torso';
    horizontal(
      [
        [0, 169, 1, 41, 37],
        [0, 168, 1, 55, 50],
        [0, 173, 1, 56, 51],
        [0, 203, 1, 56, 55],
        [0, 227, 1, 65, 60],
      ],
      16,
      [ink, gold, deep, ink],
      {
        cap: [0],
        warp(p, a, i) {
          p.y += cos(a) * (i < 3 ? 13 : 6);
        },
      }
    );
    for (const s of sides)
      strip(
        [
          [3 * s, 181, 53],
          [4 * s, 195, 56],
          [6 * s, 212, 59],
        ],
        2,
        gold
      );
    casts = true;
    horizontal(
      [
        [0, 178, -6, 67, 62],
        [0, 185, 0, 78, 68],
        [0, 203, 0, 85, 74],
        [0, 216, 2, 104, 86],
        [0, 234, 2, 121, 91],
        [0, 244, 3, 103, 94],
        [0, 252, 0, 76, 93],
      ],
      20,
      (i, j, a) => tint([redD, red, redD, brightRed, red, redD][i], 1 + 0.23 * sin(a * 4 + 0.3 * i)),
      {
        power: 0.83,
        warp(p, a, i) {
          p.y += sin(a) * [9, -4, -10, -17, -7, 3, 2][i] + cos(a) * (i < 3 ? 16 : 11) + sin(a * 3 + 1.2) * 3;
          p.z += 3 * sin(i * 2 + a * 4);
        },
        mod: 0.32,
        smooth: 0.23,
      }
    );
    casts = false;
    // The diagonal folds run into the main scarf volume on both ends.
    horizontal(
      [
        [0, 198, -3, 76, 64],
        [0, 207, 0, 89, 78],
        [0, 217, 2, 96, 87],
        [0, 226, 3, 102, 90],
        [0, 235, 2, 98, 84],
      ],
      20,
      [redD, 0xd53b1d, 0xf8562b, 0xb8231d],
      {
        cap: false,
        power: 0.85,
        mod: 0.27,
        warp(p, a, i) {
          p.y += 12 * cos(a) - 14 * sin(a) + 4 * cos(a * 2);
          p.z += cos(a * 3) * 4;
        },
      }
    );
    for (let i = 0; i < 3; i++)
      bead(
        [-72 + i * 10, 233 + (i === 1 ? 0 : 1), 86],
        [11, 17 - i * 1.2, 17 + i * 2],
        i === 1 ? brightRed : red,
        7,
        4,
        { power: 0.83, smooth: 0.17, mod: 0.32 }
      );
    tube(
      [
        [-64, 241, 91, 9, 5],
        [-89, 258, 99, 14, 6],
        [-107, 285, 105, 14, 4],
        [-99, 313, 106, 0.3, 0.1],
      ],
      5,
      red,
      { mod: 0.5, smooth: 0.08 }
    );
    tube(
      [
        [-62, 240, 93, 8, 6],
        [-71, 261, 105, 10, 4],
        [-77, 286, 113, 13, 4],
        [-68, 306, 114, 0.3, 0.2],
      ],
      5,
      brightRed,
      { mod: 0.38, smooth: 0.12 }
    );
    bind = 'Hips';
    horizontal(
      [
        [0, 490, -1, 98, 85],
        [0, 494, -1, 103, 88],
        [0, 499, -1, 103, 88],
        [0, 529, -1, 111, 94],
        [0, 535, -1, 111, 93],
        [0, 537, -1, 109, 92],
      ],
      20,
      [tan, metal, brown, hide, soot],
      { power: 0.72, smooth: 0.24, mod: 0.15 }
    );
    coin([0, 514, 95], Z, 32, false, 18, 12);
    for (const s of sides) {
      const x = s * 103;
      box(x, 549, 55, 29, 42, 23, brown, 6);
      box(x, 547, 74, 26, 37, 8, 0x52352a, 3);
      box(x, 524, 73, 30, 21, 12, 0x744936, 5);
      if (!lite) {
        strip(
          [
            [x - 25, 536, 85],
            [x, 543, 88],
            [x + 25, 536, 85],
          ],
          1.65,
          0x301e19
        );
        strip(
          [
            [x - 25, 534, 86],
            [x, 541, 89],
            [x + 25, 534, 86],
          ],
          0.85,
          0xa97549
        );
        tri([x + 12, 556, 82], [x + 23, 548, 81], [x + 18, 570, 82], 0x6b4633);
      }
      bead([x, 532, 87], [5, 5, 2.3], gold, 7, 3);
      strip(
        [
          [x, 579, 82],
          [x, 560, 84],
          [x, 546, 85],
        ],
        [2, 1.7, 0.4],
        0x382822
      );
    }
  }
  body();

  // Geometric embroidery. The pattern runs in garment space, never on a billboard.
  function meander(fn, nrm, N, dy, thickness = 1) {
    function band(u0, u1, l, r, d, c) {
      quad(fn(u0, l, d), fn(u1, l, d), fn(u1, r, d), fn(u0, r, d), c, nrm((u0 + u1) / 2));
    }
    for (let j = 0; j < N; j++) {
      const a = j / N,
        b = (j + 1) / N;
      band(a, b, -dy, 0, 1.5, gold);
      band(a, b, -dy * 0.84, -dy * 0.16, 2.25, deep);
      const pieces = lite
        ? [
            [0, 0.71, 0.25, 0.44],
            [0.68, 0.82, 0.25, 0.72],
          ]
        : [
            [0, 0.81, 0.27, 0.41],
            [0.69, 0.81, 0.41, 0.7],
            [0.29, 0.69, 0.56, 0.7],
            [0.15, 0.27, 0.41, 0.81],
            [0.81, 1, 0.27, 0.41],
          ];
      for (const [u, w, y, z] of pieces)
        band((j + u) / N, (j + w) / N, -dy * (1 - y), -dy * (1 - z), 2.92, 0xf0bc65);
    }
  }
  function panels(s) {
    const a = side(s),
      N = lite ? 16 : 24;
    function place(u, t, dy = 0, dep = 0) {
      const h = 1006 - 53 * pow(Math.max(0, sin(PI * u)), 1.55) + 5 * sin(u * TAU * 3);
      const k = clamp(t + dy / (h - 528)),
        theta = 0.012 + 0.28 * k + (PI - 0.027 - 0.406 * k) * u;
      const ridges = sin(u * TAU * 4 + 0.5 * k) * (0.75 + 2.9 * k) + 1.1 * cos(u * TAU * 2.1 + 0.2);
      const rise = dy;
      return V(
        s * ((109 + 135 * k + dep * 0.45 + ridges + 16 * sin(PI * pow(k, 0.64))) * sin(theta)),
        lerp(528, h, t) + rise,
        (90 + 64 * k + dep * 0.45 + ridges + 9 * sin(PI * pow(k, 0.61))) * cos(theta) - k * 10 - 3
      );
    }
    const norm = (u) => V(s * sin(u * PI), 0, cos(u * PI));
    bind = (p) => {
      const k = clamp((p.y - 533) / 123),
        b = clamp(0.5 + (p.z + 3) / 92);
      return { Hips: 1 - k, ['CoatFront' + a]: k * b, ['CoatBack' + a]: k * (1 - b) };
    };
    const mat = [0x152624, 0x253e39, jade, 0x263f3c, 0x253b38, 0x253935, 0x212f30, 0x162728];
    const rows = lite ? [0, 0.1, 0.3, 0.59, 0.81, 1] : [0, 0.065, 0.27, 0.46, 0.62, 0.75, 0.87, 0.934, 1];
    for (let j = 0; j < N; j++) {
      const u = j / N,
        z = (j + 1) / N,
        n = norm((u + z) / 2);
      for (let i = 0; i < rows.length - 1; i++) {
        casts = true;
        const t = rows[i],
          r = rows[i + 1],
          p = place(u, t),
          q = place(z, t),
          w = place(z, r),
          h = place(u, r);
        const f = tint(
          mat[i],
          0.98 + 0.24 * cos(u * TAU * 4) - 0.14 * sin(PI * u) + 0.08 * cos(i * 0.9 + j * 1.2)
        );
        const fold = i < 5 ? 0.17 * cos(u * TAU * 4 + 0.85 * i) : 0.05;
        tri(p, q, w, tint(f, 1 - fold), n, [norm(u), norm(z), norm(z)], 0.39);
        tri(p, w, h, tint(f, 1 + fold), n, [norm(u), norm(z), norm(u)], 0.39);
        casts = false;
        quad(p, q, w, h, 0x192626, v(n).negate());
      }
      const rim = (q, y, d) => place(q, 1, y, d);
      quad(rim(u, -41, 2), rim(z, -41, 2), rim(z, -37, 2), rim(u, -37, 2), gold, n);
      quad(rim(u, -8, 1), rim(z, -8, 1), rim(z, -5, 1), rim(u, -5, 1), goldD, n);
    }
    const rim = (u, y, d) => place(0.008 + u * 0.984, 1, y - 11, d + 6);
    meander(rim, norm, 16, 24);
    for (const f of [0, 1]) {
      const z = f === 0 ? 0.016 : 0.988;
      for (let i = 0; i < rows.length - 1; i++) {
        const t = rows[i],
          r = rows[i + 1],
          pt = (u, t) => place(u, t, 0, 4);
        quad(pt(f, t), pt(z, t), pt(z, r), pt(f, r), i % 3 === 0 ? goldL : gold, norm(f));
      }
    }
    // Broad tonal masses, broken mist strokes, and a narrow gilt ridgeline.
    const ridge = lite
      ? [-128, -142, -200, -161, -145, -113, -135, -167, -123, -131, -142, -167, -121, -154, -184, -138, -128]
      : [
          -120, -135, -172, -204, -185, -155, -161, -131, -112, -124, -137, -164, -181, -152, -140, -119, -115,
          -118, -137, -157, -184, -166, -143, -133, -121,
        ];
    const pt = (k, y, d) => place(0.016 + 0.968 * (k / N), 1, y, d + 3);
    const light = 0x526b59,
      shadow = 0x233b35;
    for (let j = 0; j < N; j++) {
      const m = norm((j + 0.5) / N),
        y = ridge[j],
        w = ridge[j + 1],
        x = j + 1;
      const f = -62 - abs(sin(j * 0.46)) * 31,
        g = -62 - abs(sin((j + 1) * 0.46)) * 31;
      const crest = (j + 1) % 5 >= 3;
      quad(
        pt(j, y, 4.5),
        pt(x, w, 4.5),
        pt(x, g, 4),
        pt(j, f, 4),
        [crest ? 0x30493e : 0x365246, shadow, 0x55705c, light],
        m
      );
      tri(pt(j, y + 10, 6), pt(x, w + 25, 6), pt(j - 0.35, f - 3, 6), crest ? 0x536d58 : 0x314d40, m);
      if (j !== 7 && j !== 13 && j !== 16)
        quad(
          pt(j, y - 1, 7),
          pt(x, w - 1, 7),
          pt(x, w + 1 + (j % 3), 7),
          pt(j, y + 2, 7),
          j % 5 === 0 ? goldL : gold,
          m
        );
      if (j % 3 === 0)
        tri(
          pt(j, Math.max(y - 9, -155), 6),
          pt(j + 1, Math.max(w - 28, -172), 7),
          pt(j + 0.35, y + 15, 6),
          0x627963,
          m
        );
    }
    for (let j = 0; j < (lite ? 5 : 8); j++) {
      const b = 0.6 + 2.86 * j,
        t = -75 - 23 * sin(j * 1.85);
      const m = norm((b + 1.2) / N);
      tri(pt(b, t, 8.6), pt(b + 2.4, t - 26, 9.5), pt(b + 1.7, t - 5, 9.2), 0x91a187, m);
      tri(
        pt(b + 1.05, t - 6, 9.4),
        pt(b + 2.69, t - 14, 9.1),
        pt(b + 2.08, t + 1, 9.1),
        j % 2 ? 0x6f866f : 0x92a08a,
        m
      );
      if (j % 3 === 0) tri(pt(b, t + 4, 11), pt(b + 2.7, t - 9, 11), pt(b + 1.9, t - 1, 11), gold, m);
    }
  }
  sides.forEach(panels);

  // A single folded shoulder capelet on the watch side. A short chain of
  // weighted cross sections follows the upper arm as it lifts and reaches.
  if (!lite) {
    casts = false;
    bind = p => w2('Torso', 'UpperArm.L', clamp((p.x - 119) / 74) * clamp((p.y - 235) / 57));
    const mantle = [
      [88, 234, 76], [130, 247, 79], [167, 264, 78], [198, 279, 55],
      [208, 281, 26], [212, 278, -15], [203, 271, -54], [170, 259, -77],
      [130, 243, -85], [95, 232, -96],
    ];
    const point = (i, t, lift = 0) => {
      const [x, y, z] = mantle[i];
      const peak = sin(PI * i / (mantle.length - 1));
      return V(x + t * (11 + 5 * peak) + lift * peak,
        y - (1 - t) * (11 + 17 * peak) + t * (23 + 31 * peak) - lift,
        z * (.75 + .29 * t) + Math.sign(z) * lift);
    };
    const bands = [0, .61, .65, .87, .93, 1];
    for (let i = 1; i < mantle.length; i++) {
      const n = V(.6, -.55, cos(PI * (i - .5) / 9));
      // Close the shoulder top under the pack strap, also seen from
      // above in play. The centre is pinned to the torso.
      tri([116, 219, -2], point(i - 1, 0), point(i, 0), 0x293f3d, V(.35, -1, 0));
      for (let j = 1; j < bands.length; j++) {
        const a = bands[j - 1], b = bands[j];
        quad(point(i - 1, a), point(i, a), point(i, b), point(i - 1, b),
          [null, 0x223738, 0x997240, 0x192a30, gold, ink][j], n);
      }
      tri(point(i - 1, .28, 1), point(i - 1, .55, 1), point(i, .55, 1), 0x4d6358, n);
    }
  }

  // Articulated sleeves, brass timepiece, sculpted palms and separated fingers.
  function arm(s) {
    casts = true;
    const a = side(s),
      up = 'UpperArm' + a,
      lo = 'LowerArm' + a,
      hand = 'Hand' + a;
    bind = (p) => (p.y < 301 ? w2('Torso', up, (p.y - 246) / 54 + 0.12) : w2(up, lo, (p.y - 391) / 101));
    const raw = [
      [141, 260, 0, 30, 45],
      [151, 275, 0, 45, 65],
      [158, 299, 2, 47, 62],
      [168, 339, 0, 44, 55],
      [180, 361, 0, 46, 56],
      [194, 386, 1, 53, 60],
      [199, 400, 3, 51, 56],
      [205, 422, 5, 46, 55],
      [210, 436, 6, 48, 57],
      [216, 457, 7, 54, 62],
      [220, 471, 8, 50, 58],
      [227, 492, 11, 44, 48],
      [233, 514, 12, 47, 50],
      [240, 529, 13, 39, 40],
      [246, 542, 12, 35, 36],
      [248, 554, 12, 34, 36],
    ];
    const rr = raw.map(([x, y, z, w, d], i) => [x * s, y, z, w, d, (i === 2 ? 0.06 : 0.09 * sin(i * 1.2)) * s]);
    const D = V(s * 0.34, 1, 0.045).normalize();
    const R = v(D).cross(Z).normalize(),
      H = v(R).cross(D).normalize();
    const cols = [
      0x597765,
      0x445e51,
      cloth,
      jade,
      0x344f46,
      0x4e705f,
      0x273f39,
      jade,
      mid,
      0x3f6556,
      jade,
      0x284239,
      0x425f52,
      jade,
      deep,
    ];
    // A few sharp diagonal pleats break across the sleeve. The upper silhouette
    // starts with a continuous shoulder instead of repeated horizontal rings.
    const skew = [-3, -8, 2, 9, -2, -12, -13, 0, 8, 10, 9, -4, -11, -5, 0, 0];
    tube(
      rr,
      12,
      (i, j, a, n) => {
        const o = abs(n.z),
          edge = i === 5 || i === 9 || i === 12;
        const fac =
          edge && o > 0.5 ? 1.02 + 0.31 * sin(a * 3) : 0.92 + 0.16 * cos(3 * a + i * 1.6) + 0.08 * cos(a);
        return tint(cols[i], fac);
      },
      {
        axis: D,
        power: 0.91,
        warp(p, a, i, j) {
          const s1 = sin(a) * s;
          p.y += s1 * skew[i] + (i > 2 && i < 14 ? sin(a * 2 + i * 0.65) * 5 : 0);
          if (i === 5 || i === 9 || i === 12) {
            p.x += s * 3 * Math.max(s1, 0);
            p.z += cos(2 * a + 1) * 7;
          }
          if (i === 1) {
            p.y -= Math.max(s1, 0) * 5;
            p.x -= s * 3;
          }
          if (i === 2 && abs(cos(a)) > 0.58) p.z += 5 * cos(a);
        },
        mod: 0.26,
        smooth: 0.46,
        chisel: (i, j, a) => (i < 2 ? 0.15 * sin(a * 2) : 0.32 * sin(a * 2 + 0.63 * i)),
      }
    );
    bind = lo;
    const o = V(248 * s, 550, 14);
    function at(d, x = 0, z = 0) {
      return v(o).addScaledVector(D, d).addScaledVector(R, x).addScaledVector(H, z);
    }
    const profile = (items, cols, n = 12) =>
      tube(
        items.map(([d, w, h = w]) => [...at(d).toArray(), w, h]),
        n,
        cols,
        { axis: D, smooth: 0.28, mod: 0.22 }
      );
    profile(
      [
        [15, 34],
        [23, 32],
        [38, 30],
        [78, 25],
        [99, 25],
      ],
      [soot, hide, 0x49362b, hide]
    );
    profile(
      [
        [-18, 38],
        [-15, 42],
        [-11, 42],
        [18, 41],
        [23, 40],
        [28, 36],
      ],
      [deep, gold, ink, goldD, soot]
    );
    casts = false;
    const norm = (u) =>
      v(R)
        .multiplyScalar(sin(u * TAU))
        .addScaledVector(H, cos(u * TAU));
    meander((u, y, d) => at(17 + y).addScaledVector(norm(u), 42 + d), norm, 10, 27);
    if (s > 0) {
      profile(
        [
          [52, 27],
          [55, 31],
          [59, 31],
          [76, 30],
          [79, 27],
        ],
        [metal, goldL, gold, goldD],
        10
      );
      const dir = norm(0.162);
      coin(at(65).addScaledVector(dir, 30), dir, 24, true, 16);
    } else {
      profile(
        [
          [62, 27],
          [64, 30],
          [76, 30],
          [78, 27],
        ],
        [tan, brown, metal],
        10
      );
    }
    casts = true;
    bind = (p) => w2(lo, hand, (p.y - 626) / 35);
    horizontal(
      [
        [s * 272, 628, 17, 22, 27],
        [s * 275, 648, 19, 24, 28],
        [s * 284, 676, 20, 27, 36],
        [s * 288, 701, 21, 24, 37],
        [s * 289, 713, 21, 21, 33],
      ],
      10,
      [soot, hide, 0x41342e, 0x382c26],
      {
        power: 0.82,
        mod: 0.16,
        warp(p, a, i) {
          p.x -= s * cos(a) * (i > 1 ? 8 : 0);
        },
      }
    );
    bind = (p) =>
      p.y < 717
        ? w2(hand, 'Knuckle' + a, (p.y - 695) / 21)
        : w2('Knuckle' + a, 'Fingertips' + a, (p.y - 719) / 29);
    for (let j = 0; j < 4; j++) {
      const z = 45 - 16.6 * j,
        x = s * (289 - 0.38 * (z - 21)),
        h = [65, 74, 67, 54][j];
      tube(
        [
          [x, 695, z, 10.6, 9],
          [x + s * 4, 719, z + 2, 9.4, 7.9],
          [x + s * 7, 710 + h * 0.55, z + 4, 8.8, 7.3],
          [x + s * 4, 702 + h * 0.92, z + 5, 7.7, 7.0],
          [x + s * 1, 704 + h, z + 5, 4.9, 5.3],
        ],
        6,
        [0x45362d, hide, 0x352c28, soot],
        { smooth: 0.42, mod: 0.3 }
      );
    }
    bind = (p) => w2(hand, 'Thumb' + a, (p.y - 664) / 23);
    tube(
      [
        [s * 266, 664, 34, 13.4, 14],
        [s * 257, 688, 49, 12.2, 12.1],
        [s * 251, 709, 53, 10, 9.5],
        [s * 251, 723, 57, 7.9, 6.9],
      ],
      7,
      [brown, hide, 0x49352c],
      { mod: 0.2 }
    );
  }
  function leg(s) {
    casts = true;
    const a = side(s),
      up = 'UpperLeg' + a,
      lo = 'LowerLeg' + a,
      foot = 'Foot' + a;
    bind = (p) => (p.y < 739 ? w2('Hips', up, (p.y - 546) / 112) : w2(up, lo, (p.y - 893) / 152));
    const rr = [
      [56, 558, -4, 49, 59],
      [57, 622, -4, 55, 68],
      [62, 700, -5, 58, 69],
      [74, 827, 2, 60, 68],
      [84, 901, 7, 64, 73],
      [90, 943, 12, 57, 65],
      [92, 966, 12, 62, 68],
      [95, 988, 9, 65, 71],
      [96, 1018, 6, 62, 67],
      [96, 1046, -2, 71, 75],
      [97, 1071, -6, 65, 68],
      [102, 1107, -7, 52, 58],
      [101, 1123, -6, 60, 62],
      [106, 1155, -6, 46, 46],
      [108, 1188, -7, 42, 43],
    ];
    horizontal(
      rr.map(([x, y, z, w, d], i) => [x * s, y, z, w, d, 0.23 * sin(i * 1.9)]),
      11,
      (i, j, a) =>
        tint(pants, 0.76 + 0.25 * sin(j + i) - 0.18 * cos(a * 4 + i * 2) + (i === 8 || i === 12 ? 0.27 : 0)),
      {
        mod: 0.26,
        smooth: 0.29,
        warp(p, a, i) {
          if (i > 4 && i < 13) p.y += sin(2 * a + i * 2) * 11;
        },
      }
    );
    bind = lo;
    const x = s * 110;
    horizontal(
      [
        [x, 1175, -7, 48, 50],
        [x, 1181, -7, 52, 53],
        [x, 1201, -7, 51, 52],
        [x, 1206, -7, 45, 48],
        [x, 1222, -7, 43, 45],
        [x, 1280, -6, 38, 41],
        [x, 1328, -6, 39, 42],
        [x, 1348, -6, 43, 48],
      ],
      11,
      [tan, 0x503c32, soot, hide, 0x352a26, hide, hide],
      { mod: 0.17 }
    );
    casts = false;
    for (let j = 0; j < 3; j++)
      horizontal(
        [
          [x, 1213 + 31 * j, -6, 46 - j * 2, 49 - j * 2],
          [x, 1216 + 31 * j, -6, 47 - j * 2, 50 - j * 2],
          [x, 1238 + 31 * j, -6, 46 - j * 2, 48 - j * 2],
          [x, 1240 + 31 * j, -6, 43 - j * 2, 47 - j * 2],
        ],
        10,
        [0x80523a, j === 1 ? 0x61402e : 0x51382b, 0x281f1e],
        {
          warp(p, a) {
            p.y += sin(a) * (j % 2 ? 1 : -1) * 24 * s;
          },
          cap: false,
          smooth: 0.3,
          mod: 0.2,
        }
      );
    casts = true;
    bind = (p) => w2(lo, foot, (p.y - 1296) / 50);
    horizontal(
      [
        [x, 1292, -5, 38, 41],
        [x, 1325, -3, 40, 46],
        [x, 1344, 7, 43, 61],
        [x, 1356, 23, 47, 80],
        [x + s * 2, 1372, 35, 49, 96],
        [x + s * 2, 1388, 36, 50, 98],
        [x + s * 2, 1396, 36, 50, 98],
      ],
      14,
      [hide, 0x41312a, 0x4a382e, 0x392c27, 0x453931, soot],
      {
        power: 0.7,
        mod: 0.24,
        smooth: 0.49,
        warp(p, a, i) {
          p.y += i === 3 ? cos(a) * 8 : 0;
        },
      }
    );
    bind = foot;
    horizontal(
      [
        [x, 1392, 35, 51, 98],
        [x, 1398, 36, 53, 101],
        [x, 1414, 36, 54, 101],
        [x, 1423, 36, 53, 100],
      ],
      14,
      [0x765338, 0x302621, sole],
      { power: 0.63, mod: 0.19, smooth: 0.2 }
    );
    for (let i = -1; i <= 1; i++)
      quad(
        [x + i * 26 - 2, 1410, 137.2 - abs(i) * 3],
        [x + i * 26 + 1, 1410, 137.2 - abs(i) * 3],
        [x + i * 26 + 4, 1423, 136.5 - abs(i) * 3],
        [x + i * 26 - 5, 1423, 136.5 - abs(i) * 3],
        pitch
      );
    strip(
      [
        [x, 1296, 38],
        [x, 1334, 51],
        [x, 1358, 93],
        [x, 1361, 105],
      ],
      [12, 12, 11, 8],
      brown
    );
  }
  sides.forEach((s) => {
    arm(s);
    leg(s);
  });

  // A removable backpack and two independent scarf trails.
  function pack() {
    section('JadePack', 'pack_anchor');
    const bkw = V(0, 0, -1);
    // Main bag and rolled over flap
    horizontal(
      [
        [0, 214, -144, 62, 46],
        [0, 223, -150, 110, 64],
        [0, 250, -154, 126, 73],
        [0, 295, -158, 127, 69],
        [0, 351, -161, 120, 83],
        [0, 380, -154, 127, 77],
        [0, 435, -151, 121, 74],
        [0, 469, -153, 125, 73],
        [0, 495, -151, 108, 58],
      ],
      12,
      [deep, jade, mid, 0x1f322d, jade, 0x2d4339, deep, brown],
      {
        power: 0.42,
        smooth: 0.28,
        mod: 0.26,
        warp(p, a, i) {
          if (i === 4 || i === 6) p.y += 7 * sin(4 * a + 1);
        },
      }
    );
    horizontal(
      [
        [0, 452, -151, 125, 73],
        [0, 459, -151, 128, 76],
        [0, 486, -151, 121, 69],
        [0, 494, -151, 108, 61],
      ],
      12,
      [tan, brown, hide],
      { power: 0.41, smooth: 0.23, mod: 0.17 }
    );
    horizontal(
      [
        [0, 217, -157, 83, 54],
        [0, 222, -159, 121, 69],
        [0, 242, -168, 131, 73],
        [0, 267, -175, 132, 75],
        [0, 307, -183, 130, 75],
        [0, 322, -179, 125, 74],
        [0, 329, -176, 116, 71],
      ],
      12,
      [brown, 0x506956, mid, 0x324737, brown, hide],
      {
        power: 0.41,
        smooth: 0.28,
        mod: 0.3,
        chisel: (i, j) => 0.23 * cos(i * 0.78 + j * 3),
        warp(p, a, i) {
          p.y += i >= 4 ? cos(a) * -10 : 0;
        },
      }
    );
    box(0, 405, -228, 109, 51, 27, 0x304537, 8);
    box(0, 368, -231, 111, 19, 29, mid, 7);
    line(
      [
        [-101, 373, -248],
        [-90, 383, -258],
        [0, 385, -264],
        [90, 383, -258],
        [101, 373, -249],
      ],
      brown,
      3.1,
      5
    );
    casts = false;
    // Gilt ridges on the outer pocket
    const ridge = [436, 427, 420, 406, 411, 431, 425, 423, 405, 394, 409, 407, 420, 430, 436];
    const at = (j, y, d) => V(-88 + 12.5 * j, y, -d);
    for (let i = 0; i < 14; i++) {
      const y = ridge[i],
        u = ridge[i + 1];
      quad(
        at(i, y, 256),
        at(i + 1, u, 256),
        at(i + 1, 443, 256),
        at(i, 443, 256),
        [jade, mid, 0x687763, 0x5e7664],
        bkw
      );
      tri(at(i, y + 6, 257), at(i + 1, u + 12, 257), at(i, 441, 257), i % 3 ? mid : 0x607861, bkw);
      quad(at(i, y - 1, 258), at(i + 1, u - 2, 258), at(i + 1, u, 258), at(i, y, 258), gold, bkw);
    }
    for (const s of sides) {
      tri([s * 88, 438, -259], [s * 17, 422, -259], [s * 62, 438, -259], 0x9bae8c, bkw);
      tri([s * 74, 443, -259], [s * 6, 427, -259], [s * 35, 440, -259], sage, bkw);
      // field pockets
      casts = true;
      const x = s * 132;
      box(x, 397, -157, 21, 50, 45, brown, 7);
      box(x + 5 * s, 371, -157, 22, 21, 44, 0x704631, 5);
      casts = false;
      bead([x + 28 * s, 381, -157], [4, 7, 7], gold, 8, 4);
      const strap = [
        [s * 67, 231, -116],
        [s * 67, 212, -153],
        [s * 67, 216, -204],
        [s * 67, 241, -240],
        [s * 67, 266, -252],
        [s * 67, 321, -257],
        [s * 67, 340, -251],
        [s * 67, 362, -263],
        [s * 67, 384, -263],
        [s * 67, 403, -260],
        [s * 67, 436, -260],
        [s * 67, 445, -259],
      ];
      tube(
        strap.map((p, i) => [...p, 6, i === strap.length - 1 ? 0.3 : 12]),
        8,
        (i, j) => (j === 0 || j === 3 || j === 4 || j === 7 ? brown : 0x6d4029),
        { ref: X, smooth: 0.16, power: 0.39 }
      );
      box(s * 67, 271, -255, 15, 15, 5, brown, 3);
      for (const j of sides)
        line(
          [
            [s * 67 - 9, 271 + j * 9, -261],
            [s * 67 + 9, 271 - j * 9, -261],
          ],
          goldL,
          1.2,
          4
        );
      const buckle = [
        [s * 67 - 12, 344, -273],
        [s * 67 - 14, 347, -274],
        [s * 67 - 14, 370, -274],
        [s * 67 - 11, 373, -273],
        [s * 67 + 11, 373, -273],
        [s * 67 + 14, 370, -274],
        [s * 67 + 14, 347, -274],
        [s * 67 + 11, 344, -273],
        [s * 67 - 12, 344, -273],
      ];
      if (lite) {
        box(s * 67, 358, -269, 16, 16, 4, gold, 2);
        box(s * 67, 358, -273, 11, 11, 3, brown, 1);
      } else line(buckle, gold, 3.2, 6, { ref: Z });
      line(
        [
          [s * 67, 344, -274],
          [s * 67, 356, -276],
        ],
        goldL,
        2.6,
        6,
        { cap: true }
      );
      for (const y of [336, 394, 410]) disk([s * 67, y, y >= 390 ? -267 : -265], X, Y, 2.6, 2.6, soot, 7, bkw);
      bead([s * 42, 373, -263], [5, 5, 3], gold, 7, 4);
      // shoulder harness follows the chest instead of crossing through the neck
      const band = [
        [83 * s, 281, -134],
        [103 * s, 241, -95],
        [110 * s, 225, -45],
        [115 * s, 222, 5],
        [116 * s, 241, 63],
        [107 * s, 272, 96],
        [101 * s, 306, 100],
        [99 * s, 351, 91],
        [102 * s, 388, 71],
        [105 * s, 412, 37],
        [111 * s, 436, -27],
        [119 * s, 430, -115],
      ];
      tube(
        band.map((p) => [...p, 6, 12]),
        8,
        (i, j) => (j === 1 || j === 2 || j === 5 || j === 6 ? brown : 0x533222),
        { ref: X, power: 0.46, smooth: 0.12, mod: 0.24 }
      );
      box(104 * s, 309, 100, 13, 12, 5, tan, 2);
      strip(
        [
          [104 * s, 303, 106],
          [104 * s, 315, 106],
        ],
        9,
        0x422d23
      );
      bead([104 * s, 309, 106], [3.2, 3.2, 2], gold, 6, 3);
    }
    coin([0, 311, -262], bkw, 31, false, 18, 12);
    // The red cloth tag hangs on the viewer's left when inspecting the rear.
    bead([76, 254, -258], [12, 13, 10], red, 7, 4, { smooth: 0.15 });
    tube(
      [
        [76, 258, -263, 7, 3],
        [88, 278, -269, 10, 4],
        [110, 299, -270, 12, 4],
        [119, 319, -267, 0.2, 0.2],
      ],
      5,
      red,
      { mod: 0.34 }
    );
    tube(
      [
        [76, 258, -263, 6, 4],
        [80, 278, -267, 10, 5],
        [83, 306, -264, 9, 3],
        [95, 319, -267, 0.2, 0.2],
      ],
      5,
      brightRed,
      { mod: 0.2 }
    );
    tube(
      [
        [-59, 218, -161, 11, 7],
        [-48, 203, -157, 10, 7],
        [-24, 195, -155, 10, 7],
        [24, 195, -155, 10, 7],
        [48, 203, -157, 10, 7],
        [59, 218, -161, 11, 7],
      ],
      7,
      hide,
      { mod: 0.36 }
    );
  }
  function wind(s) {
    const a = side(s);
    section('CinnabarStream', (p) =>
      p.x < 197
        ? w2('Wind1' + a, 'Wind2' + a, (p.x - 66) / 103)
        : w2('Wind2' + a, 'Wind3' + a, (p.x - 214) / 144)
    );
    const pts =
      s === -1
        ? [
            [0, 211, -66, 23],
            [40, 194, -127, 29],
            [115, 185, -203, 30],
            [178, 184, -231, 33],
            [245, 164, -246, 29],
            [305, 142, -260, 34],
            [372, 116, -273, 32],
            [427, 109, -284, 22],
            [479, 116, -294, 18],
            [543, 90, -313, 3],
          ]
        : [
            [4, 207, -69, 15],
            [53, 189, -137, 16],
            [120, 205, -190, 15],
            [176, 214, -223, 17],
            [238, 233, -247, 19],
            [292, 237, -265, 13],
            [353, 225, -280, 16],
            [410, 204, -288, 16],
            [467, 220, -308, 12],
            [529, 231, -324, 0.6],
          ];
    const rows = pts.map(([x, y, z, r], i) =>
      [-1, -0.43, 0.16, 0.78, 1].map((u, j) => {
        const extra =
          i === pts.length - 1
            ? [9, -49, -5, -57, -25][j]
            : i === pts.length - 2
              ? [1, -20, 6, -24, -10][j]
              : sin(j + 1.5 * i) * 8;
        return V(
          x + extra,
          y + r * u + sin(i * 0.78 + j) * r * 0.15 + (i === pts.length - 1 ? [0, 12, 17, 20, 22][j] : 0),
          z + sin(i + j * 1.16) * r * 0.46
        );
      })
    );
    // Subdivide along the flow only. Preserve the frayed ends and the two
    // opposing normals at each sample, including on the narrowest strip.
    const rails = rows[0].map((_, j) => new THREE.CatmullRomCurve3(rows.map(row => row[j])));
    const grid = lite ? rows : Array.from({ length: 2 * rows.length - 1 }, (_, i) =>
      rails.map(rail => rail.getPoint(i / (2 * rows.length - 2))));
    for (let i = 0; i < grid.length - 1; i++)
      for (let j = 0; j < 4; j++) {
        const color = tint([brightRed, red, 0xc82e1a, redD][j], 1 + 0.24 * cos(i * (lite ? 1.3 : .65)) + 0.16 * s);
        for (const n of [Z, V(0, 0, -1)])
          quad(
            grid[i][j],
            grid[i][j + 1],
            grid[i + 1][j + 1],
            grid[i + 1][j],
            n.z > 0 ? color : tint(color, 0.87),
            n
          );
      }
  }
  pack();
  sides.forEach(wind);

  return { bones, bid, sections };
}
