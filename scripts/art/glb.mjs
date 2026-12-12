/** Shared little-endian glTF writer for the local, tightly packed character meshes. */
export function glbWriter(gltf) {
  const pieces = [];
  function bytes(b) {
    const rem = (4 - (b.length % 4)) % 4;
    if (rem) b = Buffer.concat([b, Buffer.alloc(rem)]);
    pieces.push(b);
    gltf.buffers[0].byteLength += b.length;
  }
  /** @param {Float32ArrayConstructor | Uint8ArrayConstructor | Uint16ArrayConstructor | Uint32ArrayConstructor} [Type] */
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
  function finish() {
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
  return { accessor, finish };
}
