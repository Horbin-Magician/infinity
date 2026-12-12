import * as THREE from 'three';
import { V, v, floor, game, delta } from './coordinates.mjs';
import { pose } from './locomotion.mjs';
import { sculpt } from './sculpt.mjs';

const { PI } = Math,
  TAU = PI * 2;

// All three primitives share the same bind pose. Keep coarse faces first
// so the game can draw just those faces during a directional shadow pass.
export function createStudy(options) {
  const { bones, bid, sections } = sculpt(options);
  const gltf = {
    asset: {
      version: '2.0',
      generator: 'Infinity | 手绘旅人 · local sculpt study',
      extras: { style: 'ink / cel', units: 'metre', source: 'authored geometry · no cloud output' },
    },
    scene: 0,
    scenes: [{ name: '旅人', nodes: [0] }],
    nodes: bones.map((b) => ({
      name: b.name,
      translation: delta(
        b.parent == null ? v(b.p).sub(V(0, floor, 0)) : v(b.p).sub(bones[b.parent].p)
      ).toArray(),
    })),
    meshes: [],
    skins: [],
    materials: [
      {
        name: '青黛 · 墨金',
        pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.89, baseColorFactor: [1, 1, 1, 1] },
      },
    ],
    accessors: [],
    bufferViews: [],
    buffers: [{ byteLength: 0 }],
    animations: [],
  };
  if (options?.lite) gltf.asset.extras.variant = 'lite';
  bones.forEach((b, i) => {
    if (b.parent !== null) (gltf.nodes[b.parent].children ??= []).push(i);
  });
  const pieces = [];
  function bytes(b) {
    const rem = (4 - (b.length % 4)) % 4;
    if (rem) b = Buffer.concat([b, Buffer.alloc(rem)]);
    pieces.push(b);
    gltf.buffers[0].byteLength += b.length;
  }
  function accessor(data, size, Type = Float32Array, minmax = false, normalized = false, target = 0) {
    if (data.some((x) => !Number.isFinite(x))) throw Error('Non-finite data');
    const typed = new Type(data),
      b = Buffer.from(typed.buffer),
      i = gltf.bufferViews.length;
    gltf.bufferViews.push({
      buffer: 0,
      byteOffset: gltf.buffers[0].byteLength,
      byteLength: b.length,
      ...(target ? { target } : {}),
    });
    bytes(b);
    const acc = {
      bufferView: i,
      componentType:
        Type === Float32Array ? 5126 : Type === Uint16Array ? 5123 : Type === Uint8Array ? 5121 : 5125,
      count: typed.length / size,
      type: { 1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4' }[size],
    };
    if (minmax) {
      acc.min = Array(size).fill(Infinity);
      acc.max = Array(size).fill(-Infinity);
      typed.forEach((x, j) => {
        const t = j % size;
        acc.min[t] = Math.min(x, acc.min[t]);
        acc.max[t] = Math.max(x, acc.max[t]);
      });
    }
    if (normalized) acc.normalized = true;
    return gltf.accessors.push(acc) - 1;
  }
  gltf.skins.push({
    name: 'TravellerRig',
    skeleton: 0,
    joints: bones.map((_, i) => i),
    inverseBindMatrices: accessor(
      bones.flatMap((b) => new THREE.Matrix4().makeTranslation(game(b.p).negate()).toArray()),
      16
    ),
  });
  for (const [id, g] of sections) {
    if (!g.idx.length) continue;
    const shadowIndexCount = g.idx.length;
    g.idx = g.idx.concat(g.fine);
    const colors = [];
    for (let i = 0; i < g.col.length; i += 3) colors.push(g.col[i], g.col[i + 1], g.col[i + 2], 65535);
    const packed = g.wt.map((n) => Math.round(n * 255));
    for (let k = 0; k < packed.length; k += 4) packed[k] = 255 - packed[k + 1] - packed[k + 2] - packed[k + 3];
    const attr = {
      POSITION: accessor(g.pos, 3, Float32Array, true, false, 34962),
      NORMAL: accessor(g.norm, 3, Float32Array, false, false, 34962),
      COLOR_0: accessor(colors, 4, Uint16Array, false, true, 34962),
      JOINTS_0: accessor(
        g.jnt.map((x, i) => (packed[i] ? x : 0)),
        4,
        Uint8Array,
        false,
        false,
        34962
      ),
      WEIGHTS_0: accessor(packed, 4, Uint8Array, false, true, 34962),
    };
    const idx = accessor(g.idx, 1, g.pos.length / 3 > 65535 ? Uint32Array : Uint16Array, false, false, 34963);
    const j =
      gltf.meshes.push({
        name: id,
        extras: { shadowIndexCount },
        primitives: [{ attributes: attr, indices: idx, material: 0 }],
      }) - 1;
    gltf.scenes[0].nodes.push(gltf.nodes.push({ name: id, mesh: j, skin: 0 }) - 1);
  }
  function clip(name, seconds, frames, pose) {
    const a = { name, samplers: [], channels: [] };
    const all = Array.from({ length: frames + 1 }, (_, i) => pose((i / frames) * TAU));
    const input = accessor(
      all.map((_, i) => (seconds * i) / frames),
      1,
      Float32Array,
      true
    );
    for (const key of Object.keys(all[0])) {
      const translation = key.endsWith('@'),
        joint = bid.get(key.replace('@', ''));
      if (joint == null) throw Error(key);
      const values = all.flatMap((step) =>
        translation
          ? delta(v(step[key])).add(v(gltf.nodes[joint].translation)).toArray()
          : new THREE.Quaternion()
              .setFromEuler(new THREE.Euler(...step[key].map((x) => (x * PI) / 180), 'YXZ'))
              .toArray()
      );
      const sampler =
        a.samplers.push({ input, output: accessor(values, translation ? 3 : 4), interpolation: 'LINEAR' }) - 1;
      a.channels.push({ sampler, target: { node: joint, path: translation ? 'translation' : 'rotation' } });
    }
    gltf.animations.push(a);
  }
  clip('Idle', 3.6, 24, (t) => pose(t, 0));
  clip('Walk', 1.12, 48, (t) => pose(t, 0.53));
  clip('Run', 0.76, 60, (t) => pose(t, 1));
  const json = Buffer.from(JSON.stringify(gltf)),
    pad = Buffer.alloc((4 - (json.length % 4)) % 4, 32),
    bin = Buffer.concat(pieces);
  const hdr = (...ns) => {
    let b = Buffer.alloc(ns.length * 4);
    ns.forEach((i, k) => b.writeUInt32LE(i, k * 4));
    return b;
  };
  const total = 28 + json.length + pad.length + bin.length;
  const glb = Buffer.concat([
    hdr(0x46546c67, 2, total, json.length + pad.length, 0x4e4f534a),
    json,
    pad,
    hdr(bin.length, 0x004e4942),
    bin,
  ]);
  return glb;
}
