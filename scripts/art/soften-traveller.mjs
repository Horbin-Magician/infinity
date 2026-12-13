/**
 * Smooth the split colour and normal seams of the original Traveller study.
 * Run offline during the animation bake. Meshes share neither indices nor
 * buffer views. Keep the exact triangle order, skin, and shadow draw ranges.
 */
import { MathUtils, Triangle, Vector3 } from 'three';
import { floor, scale } from './traveller/coordinates.mjs';

const types = { 5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array };

// Separate paint at deliberate changes of material. The colour variation on
// the continuous cloth and hair, on the other hand, should cross the diagonals.
function paintGroup([r, g, b], head, large) {
  if (head) return r > g * 1.25 ? 'complexion' : 'hair';
  if (r > g * 6 && r > b * 5) return 'silk';
  if (g > r * 1.1) return 'jade';
  if (r > 6200 && g > b * 2.4) return 'brass';
  return large ? 'leather' : 'trim';
}

// Restore the painted shadow on one side of the nose after smoothing the
// cheeks. Coordinates are in the sculpt's bind pose, in metres.
function glazeFace({ x, y, z }, color) {
  if (z < .065 || y < 1.575) return;
  const wash = (cx, cy, w, h) => Math.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2));
  const side = wash(.006, 1.632, .005, .02);
  const bridge = wash(-.004, 1.632, .004, .016);
  const tip = wash(0, 1.62, .009, .004);
  const cheek = wash(Math.sign(x) * .034, 1.638, .017, .012);
  color.multiplyScalar(1 - .28 * side - .29 * tip + .12 * bridge);
  color.y *= 1 - .13 * cheek;
  color.z *= 1 - .09 * cheek;
}

// Relax the outline of the articulated cloth and paint the hollow under
// each raised fold. Move every copy of a point together, including cap seams.
function drape(vertices, indices, joints) {
  const points = new Map();
  const corners = vertices.map(v => {
    const key = [v.p.toArray(), v.skin, v.mix].join('/');
    if (!points.has(key)) points.set(key, { p: v.p.clone(), neighbors: new Set() });
    return points.get(key);
  });
  for (let i = 0; i < indices.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = corners[indices[i + k]], b = corners[indices[i + (k + 1) % 3]];
      a.neighbors.add(b.p);
      b.neighbors.add(a.p);
    }
  }
  for (const v of vertices) {
    const { p, neighbors } = corners[v.id];
    const limb = [...v.skin].some(i => /^(Upper|Lower)Arm/.test(joints[i]));
    const sleeve = limb && v.group === 'jade' && p.y > 1.14;
    const leg = [...v.skin].some(i => /^(Upper|Lower)Leg/.test(joints[i]));
    if (!v.shell || !(sleeve || (leg && p.y > .324))) continue;
    const center = new Vector3();
    for (const q of neighbors) center.add(q);
    const delta = center.divideScalar(neighbors.size).sub(p);
    const crease = MathUtils.smoothstep(delta.dot(v.normal), -.006, .005);
    const taper = MathUtils.smoothstep(p.y, sleeve ? 1.14 : .324, sleeve ? 1.175 : .42);
    corners[v.id].offset = delta.multiplyScalar((sleeve ? .56 : .15) * taper).clampLength(0, sleeve ? .006 : .002);
    v.color.multiplyScalar(1 + (.15 - .46 * crease) * taper);
  }
  // A coarser ring can form very shallow triangles. Back off locally at
  // affected shared corners, then re-check their neighbours on the next pass.
  for (let pass = 0; ; pass++) {
    for (const v of vertices) {
      const { p, offset } = corners[v.id];
      if (offset) v.p.copy(p).add(offset);
    }
    const unsafe = new Set();
    for (let i = 0; i < indices.length; i += 3) {
      const ids = indices.subarray(i, i + 3);
      if (!ids.some(id => corners[id].offset)) continue;
      const normal = items => new Triangle(...Array.from(ids, id => items[id].p)).getNormal(new Vector3());
      if (normal(corners).dot(normal(vertices)) > 0) continue;
      if (pass === 8) throw new Error(`Inverted fold at triangle ${i / 3}`);
      for (const id of ids) if (corners[id].offset) unsafe.add(corners[id].offset);
    }
    if (!unsafe.size) break;
    for (const offset of unsafe) offset.multiplyScalar(.5);
  }
}

function smoothMesh(mesh, read, write, joints, addBlink) {
  const { attributes, indices } = mesh.primitives[0];
  const { POSITION, NORMAL, COLOR_0, JOINTS_0, WEIGHTS_0 } = attributes;
  const points = read(POSITION), normals = read(NORMAL), colors = read(COLOR_0);
  const bones = read(JOINTS_0), weights = read(WEIGHTS_0), faces = read(indices);
  const count = points.length / 3;
  const ribbon = mesh.name === 'CinnabarStream';
  const vec = (array, i) => new Vector3().fromArray(array, 3 * i);
  const rgba = (array, i) => array.subarray(4 * i, 4 * i + 4);
  const angles = new Float64Array(count);
  const shell = new Uint8Array(count);
  // Weight by corner angle, so the diagonal chosen for a quad does not
  // create a highlight, even on a long, narrow cuff or ribbon.
  for (let f = 0; f < faces.length; f += 3) {
    const p = [0, 1, 2].map(k => vec(points, faces[f + k]));
    for (let k = 0; k < 3; k++) {
      const i = faces[f + k];
      const u = p[(k + 1) % 3].clone().sub(p[k]);
      const v = p[(k + 2) % 3].clone().sub(p[k]);
      angles[i] += u.angleTo(v);
      if (f < mesh.extras.shadowIndexCount) shell[i] = 1;
    }
  }

  const seams = new Map(), vertices = [], remap = new faces.constructor(count);
  for (let i = 0; i < count; i++) {
    const p = vec(points, i), n = vec(normals, i);
    const skin = rgba(bones, i), mix = rgba(weights, i), paint = rgba(colors, i);
    const group = paintGroup(paint, ['Head', 'Neck'].includes(joints[skin[0]]), shell[i]);
    // A back-facing lining may have the exact same positions and weights.
    // Reject dissimilar normals. Preserve sharp bevels and the separate
    // painted lines on the watch, clasp, piping and mountain embroidery.
    const detail = group === 'brass' || group === 'trim' || (!shell[i] && group === 'jade');
    // Each folded ribbon was authored twice, with normals oriented toward
    // +Z or -Z. Keep each side continuous even across its most acute fold.
    const key = [p.x, p.y, p.z, skin, mix, ribbon ? Math.sign(n.z) : group, detail ? paint : ''].join('/');
    let bunch = seams.get(key);
    if (!bunch) seams.set(key, bunch = []);
    let shared = ribbon ? bunch[0] : bunch.find(v => n.dot(v.axis) > (detail ? .62 : .16));
    if (!shared) {
      shared = { id: vertices.length, p, skin, mix, axis: n.clone(), normal: new Vector3(),
        group, shell: shell[i],
        color: new Vector3(), weight: 0 };
      bunch.push(shared);
      vertices.push(shared);
    }
    const w = angles[i] || 1;
    shared.normal.addScaledVector(n, w);
    shared.color.addScaledVector(new Vector3().fromArray(paint), w);
    shared.weight += w;
    remap[i] = shared.id;
  }

  const index = faces.map(i => remap[i]);
  for (const v of vertices) {
    v.normal.normalize();
    if (ribbon) {
      v.normal.z += Math.sign(v.axis.z) * .36;
      v.normal.normalize();
    }
    v.color.divideScalar(v.weight);
    if (v.group === 'complexion' && v.shell) glazeFace(v.p, v.color);
  }
  if (mesh.name === 'InkTraveller') drape(vertices, index, joints);

  const pos = [], normal = [], color = [], skin = [], blend = [];
  for (const v of vertices) {
    pos.push(...v.p.toArray());
    normal.push(...v.normal.toArray());
    color.push(...v.color.toArray().map(x => Math.min(65535, Math.round(x))), 65535);
    skin.push(...v.skin);
    blend.push(...v.mix);
  }
  write(POSITION, pos, 3);
  write(NORMAL, normal, 3);
  write(COLOR_0, color, 4);
  write(JOINTS_0, skin, 4);
  write(WEIGHTS_0, blend, 4);
  write(indices, index, 1);
  if (mesh.extras.eyePanels) {
    const offsets = new Map();
    for (const [start, lid, end] of mesh.extras.eyePanels) {
      for (let i = start; i < end; i++) {
        const { id, p } = vertices[remap[i]];
        const u = MathUtils.clamp((Math.abs(p.x) / scale - 11) / 32, 0, 1);
        const y = (floor + 5.4 - (113 - 6 * u + 3 * Math.sin(Math.PI * u))) * scale;
        // Flatten the iris behind the ink line while keeping the upper
        // eyelid thick enough to read when both eyes are completely shut.
        const dy = (y - p.y) * (i < lid ? .985 : .61);
        offsets.set(id, [0, dy, i < lid ? -.004 : .001]);
      }
    }
    delete mesh.extras.eyePanels;
    addBlink(mesh, vertices.length, offsets);
  }
  console.log(mesh.name, count, '→', vertices.length, 'vertices');
}

export function softenTraveller(gltf, binary) {
  if (gltf.asset.extras?.softShading) return binary;
  const views = gltf.bufferViews.map(v => binary.subarray(v.byteOffset, v.byteOffset + v.byteLength));
  function read(i) {
    const a = gltf.accessors[i], view = views[a.bufferView];
    const Type = types[a.componentType];
    if (!Type || a.byteOffset || gltf.bufferViews[a.bufferView].byteStride)
      throw new Error('Expected a tightly packed traveller attribute');
    return new Type(view.buffer, view.byteOffset, view.length / Type.BYTES_PER_ELEMENT);
  }
  function write(i, values, stride) {
    const a = gltf.accessors[i];
    a.count = values.length / stride;
    views[a.bufferView] = Buffer.from(new types[a.componentType](values).buffer);
  }
  const joints = gltf.skins[0].joints.map(i => gltf.nodes[i].name);
  function addBlink(mesh, count, offsets) {
    const ids = [...offsets.keys()].sort((a, b) => a - b);
    const values = ids.flatMap(id => offsets.get(id));
    function view(array) {
      views.push(Buffer.from(array.buffer));
      return gltf.bufferViews.push({ buffer: 0, byteLength: array.byteLength }) - 1;
    }
    const bounds = axis => new Float32Array([0, ...ids.map(id => offsets.get(id)[axis])]);
    const position = gltf.accessors.push({
      type: 'VEC3', count, componentType: 5126,
      min: [0, 1, 2].map(axis => Math.min(...bounds(axis))),
      max: [0, 1, 2].map(axis => Math.max(...bounds(axis))),
      sparse: {
        count: ids.length,
        indices: { bufferView: view(new Uint16Array(ids)), componentType: 5123 },
        values: { bufferView: view(new Float32Array(values)) },
      },
    }) - 1;
    mesh.primitives[0].targets = [{ POSITION: position }];
    mesh.weights = [0];
    mesh.extras.targetNames = ['Blink'];
  }
  for (const mesh of gltf.meshes) smoothMesh(mesh, read, write, joints, addBlink);
  let offset = 0;
  const parts = [];
  views.forEach((view, i) => {
    const pad = Buffer.alloc((4 - view.length % 4) % 4);
    Object.assign(gltf.bufferViews[i], { byteOffset: offset, byteLength: view.length });
    parts.push(view, pad);
    offset += view.length + pad.length;
  });
  gltf.asset.extras = { ...gltf.asset.extras, softShading: true };
  return Buffer.concat(parts);
}
