import { Euler, Quaternion, Matrix4 } from 'three';
import { V, PI } from './forms.mjs';

const identity = new Quaternion();
const rotation = (x, y = 0, z = 0) =>
  new Quaternion().setFromEuler(new Euler((x * PI) / 180, (y * PI) / 180, (z * PI) / 180, 'YXZ'));
const zero = V([0, 0, 0]),
  unit = V([1, 1, 1]);

// All modelling coordinates are in rest space. Solve the motions once here,
// then export ordinary glTF tracks so a crowd needs no runtime IK solver.
export class Pose {
  frame = new Map();
  constructor(model) {
    this.model = model;
  }
  joint(name) {
    const b = this.model.bones[this.model.ids.get(name)];
    if (!b) throw Error('Missing bone ' + name + ' on ' + this.model.spec.id);
    return b;
  }
  rest(name) {
    return V(this.joint(name).point);
  }
  put(name, path, value) {
    this.joint(name);
    const transform = this.frame.get(name) ?? {};
    transform[path] = value;
    this.frame.set(name, transform);
    return this;
  }
  turn(name, ...angles) {
    return this.put(name, 'rotation', rotation(...angles));
  }
  shift(name, ...delta) {
    return this.put(name, 'translation', V(delta));
  }
  scale(name, x, y = x, z = x) {
    return this.put(name, 'scale', V([x, y, z]));
  }
  world(name) {
    const { point, parent } = this.joint(name),
      f = this.frame.get(name);
    const q = f?.rotation ?? identity;
    if (parent == null) return { p: V(point).add(f?.translation ?? zero), q: q.clone() };
    const b = this.model.bones[parent],
      prev = this.world(b.name);
    const p = V(point)
      .sub(b.point)
      .add(f?.translation ?? zero)
      .applyQuaternion(prev.q)
      .add(prev.p);
    return { p, q: prev.q.multiply(q) };
  }
  orient(name, q) {
    const parent = this.joint(name).parent;
    const inv = parent === null ? new Quaternion() : this.world(this.model.bones[parent].name).q.invert();
    this.put(name, 'rotation', inv.multiply(q).normalize());
  }
  // Construct the intersection circle of the two bones. A pole vector picks
  // the point on that circle, keeping elbows out and knees facing forward.
  reach(names, target, pole, end) {
    const [a, b, c] = names,
      start = this.world(a).p;
    const u = this.rest(b).sub(this.rest(a)),
      v = this.rest(c).sub(this.rest(b));
    const axis = V(target).sub(start),
      ray = axis.clone().normalize();
    const l = u.length(),
      r = v.length();
    const length = Math.max(Math.abs(l - r) + 0.01, Math.min(l + r - 0.01, axis.length()));
    const along = (length * length + l * l - r * r) / (2 * length);
    const normal = V(pole)
      .addScaledVector(ray, -ray.dot(V(pole)))
      .normalize();
    const elbow = V(ray)
      .multiplyScalar(along)
      .addScaledVector(normal, Math.sqrt(Math.max(0, l * l - along * along)));
    const lower = V(ray).multiplyScalar(length).sub(elbow);
    const aim = (rest, goal) => new Quaternion().setFromUnitVectors(rest.normalize(), goal.normalize());
    this.orient(a, aim(u, elbow));
    this.orient(b, aim(v, lower));
    if (end) this.orient(c, rotation(...end));
  }
  // Inspect the deformed vertices, not just the hip pivot. The same weighted
  // minimum includes fingers, curled claws and the boiler when they topple.
  ground(clearance = 0) {
    const matrices = [];
    const planes = this.model.bones.map(({ name, parent, point }) => {
      const f = this.frame.get(name),
        v = V(point).add(f?.translation ?? zero);
      if (parent !== null) v.sub(this.model.bones[parent].point);
      const matrix = new Matrix4().compose(v, f?.rotation ?? identity, f?.scale ?? unit);
      if (parent !== null) matrix.premultiply(matrices[parent]);
      matrices.push(matrix);
      const e = matrix.elements;
      return [e[1], e[5], e[9], e[13] - e[1] * point.x - e[5] * point.y - e[9] * point.z];
    });
    let low = Infinity;
    for (const { p, j, w } of this.model.vertices) {
      let py = 0;
      for (let i = 0; i < 2; i++) {
        if (!w[i]) continue;
        const a = planes[j[i]];
        py += ((a[0] * p.x + a[1] * p.y + a[2] * p.z + a[3]) * w[i]) / 255;
      }
      if (py < low) low = py;
    }
    const v = this.frame.get('Root')?.translation ?? zero;
    this.shift('Root', v.x, v.y - low + clearance, v.z);
  }
}
