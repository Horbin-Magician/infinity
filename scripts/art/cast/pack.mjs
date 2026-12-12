import { Matrix4, Quaternion } from 'three';
import { glbWriter } from '../glb.mjs';
import { timing } from './motion.mjs';
import { V, clamp } from './forms.mjs';

// Use a common time table per clip. Constant channels take only two keys.
// Quaternions are kept on a continuous arc, including a full revolution of the key.
function animation(bones, rest, scale, clip, accessor) {
  const { name, duration, frames } = clip;
  const channels = [],
    samplers = [];
  const times = frames.map((_, i) => (i * duration) / (frames.length - 1));
  const time = accessor(times, 1, Float32Array, true);
  let hold;
  for (const [node, bone] of bones.entries()) {
    for (const path of ['translation', 'rotation', 'scale']) {
      const rotation = path === 'rotation';
      const initial = rotation ? new Quaternion() : path === 'scale' ? V([1, 1, 1]) : V([0, 0, 0]);
      const same = (a, b) => (rotation ? 1 - Math.abs(a.dot(b)) < 1e-11 : a.distanceToSquared(b) < 1e-12);
      const samples = frames.map((frame) => frame.get(bone.name)?.[path] ?? initial);
      if (samples.every((v) => same(v, initial))) continue;
      const constant = samples.every((v) => same(v, samples[0]));
      if (constant) hold ??= accessor([0, duration], 1, Float32Array, true);
      let last;
      const values = (constant ? [samples[0], samples[0]] : samples).flatMap((v) => {
        if (path === 'translation') return V(v).multiplyScalar(scale).add(rest[node]).toArray();
        const a = v.toArray();
        if (rotation) {
          if (last && last.dot(v) < 0) a.forEach((x, i) => (a[i] = -x));
          last = new Quaternion(...a);
        }
        return a;
      });
      const output = accessor(values, rotation ? 4 : 3);
      const sampler = samplers.push({ input: constant ? hold : time, output }) - 1;
      channels.push({ sampler, target: { node, path } });
    }
  }
  return { name, channels, samplers };
}

export function pack(model, clips) {
  const { bones, coarse, fine, near, spec } = model;
  const scale = spec.height / 1000;
  const rest = bones.map(({ point, parent }) => {
    const r = V(point);
    if (parent != null) r.sub(bones[parent].point);
    return r.multiplyScalar(scale);
  });
  const nodes = bones.map(({ name }, i) => ({ name, translation: rest[i].toArray() }));
  bones.forEach(({ parent }, i) => {
    if (parent !== null) (nodes[parent].children ??= []).push(i);
  });
  nodes.push({
    name: 'InkCast',
    mesh: 0,
    skin: 0,
    extras: { role: spec.id, boardHeight: spec.height, ...timing(spec.id) },
  });
  const doc = {
    asset: {
      version: '2.0',
      generator: 'Infinity | Painted cast',
      extras: { role: spec.id, softShading: true },
    },
    scene: 0,
    scenes: [{ nodes: [0, bones.length] }],
    nodes,
    materials: [
      {
        name: 'Pigment',
        doubleSided: true,
        pbrMetallicRoughness: { metallicFactor: 0.04, roughnessFactor: 0.82 },
      },
    ],
    accessors: [],
    bufferViews: [],
    buffers: [{ byteLength: 0 }],
  };
  const { accessor, finish } = glbWriter(doc);
  // Each pass reads a prefix of one index buffer. First-use order packs the
  // silhouette, then field details, then fine ornaments for close inspection.
  const map = new Map(),
    verts = [];
  const ids = coarse.concat(fine, near).map((i) => {
    if (!map.has(i)) map.set(i, verts.push(model.vertices[i]) - 1);
    return map.get(i);
  });
  if (!coarse.length || !fine.length || !near.length || verts.length >= 65536 || bones.length >= 256)
    throw Error('Cast mesh does not fit the single-skin layout');
  /** @param {Float32ArrayConstructor | Uint8ArrayConstructor | Uint16ArrayConstructor} [T] */
  const attr = (read, n = 3, T = Float32Array, norm = false, extent = false) =>
    accessor(verts.flatMap(read), n, T, extent, norm, 34962);
  const attributes = {
    POSITION: attr((v) => V(v.p).multiplyScalar(scale).toArray(), 3, Float32Array, false, true),
    NORMAL: attr((v) => {
      if (v.n.lengthSq() < 1e-12) throw Error('Degenerate normal at ' + v.p.toArray());
      return v.n.normalize().toArray();
    }),
    COLOR_0: attr(
      (v) => [...v.col.toArray(), 1].map((x) => Math.round(clamp(x) * 65535)),
      4,
      Uint16Array,
      true
    ),
    JOINTS_0: attr((v) => v.j, 4, Uint8Array),
    WEIGHTS_0: attr((v) => v.w, 4, Uint8Array, true),
    _INK: attr((v) => v.paint.map((x) => Math.round(clamp(x) * 255)), 4, Uint8Array, true),
  };
  const indices = accessor(ids, 1, Uint16Array, false, false, 34963);
  doc.meshes = [
    {
      name: 'InkCast',
      extras: { shadowIndexCount: coarse.length, fieldIndexCount: coarse.length + fine.length },
      primitives: [{ attributes, indices, material: 0 }],
    },
  ];
  const ibm = bones.flatMap((b) => new Matrix4().makeTranslation(V(b.point).multiplyScalar(-scale)).toArray());
  doc.skins = [{ skeleton: 0, joints: bones.map((_, i) => i), inverseBindMatrices: accessor(ibm, 16) }];
  if (clips.length) doc.animations = clips.map((clip) => animation(bones, rest, scale, clip, accessor));
  return finish();
}
