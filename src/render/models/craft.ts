import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Broad planes with a narrow light-catching bevel, rather than inflated toy edges. */
export function bevelBox(w: number, h: number, d: number): THREE.BufferGeometry {
  return new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.14);
}

/** Authored cross-sections: [height, depth radius, width radius, forward offset]. */
export function contourHull(rings: Array<[number, number, number, number]>, segments = 16): THREE.BufferGeometry {
  const vertices: number[] = [], uvs: number[] = [], indices: number[] = [];
  rings.forEach(([y, rx, rz, cx], j) => {
    for (let i = 0; i <= segments; i++) {
      const a = i / segments * Math.PI * 2;
      vertices.push(cx + Math.cos(a) * rx, y, Math.sin(a) * rz);
      uvs.push(i / segments, j / (rings.length - 1));
      if (j && i) {
        const b = j * (segments + 1) + i, a0 = b - segments - 1;
        indices.push(a0 - 1, b - 1, b, a0 - 1, b, a0);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices); geo.computeVertexNormals();
  return geo;
}

/** Tailored cloth in XY: tapered shoulders, folds, swept depth, irregular hem. */
export function cloth(w: number, h: number, folds = 5, sweep = 0.12): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(w, h, 20, 12);
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5,
      v = 0.5 - p.getY(i) / h;
    p.setXYZ(
      i,
      (u - 0.5) * w * (0.72 + v * 0.28),
      p.getY(i) + Math.pow(v, 6) * h * (0.065 * Math.cos(u * Math.PI * 6) + 0.04 * u),
      Math.sin(u * Math.PI * folds * 2) * w * 0.055 * (0.3 + v) + sweep * v * v
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/** Wrapped, pleated garment; y=0 is the waist, y=-height the scalloped hem. */
export function skirt(
  top: number,
  bottom: number,
  height: number,
  folds = 10
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(top, bottom, height, folds * 4, 8, true);
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const v = 0.5 - p.getY(i) / height;
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const swell = 1 + Math.sin(a * folds) * (0.025 + v * 0.075);
    p.setXYZ(
      i,
      p.getX(i) * swell,
      p.getY(i) - height / 2 + Math.pow(v, 8) * Math.cos(a * folds) * height * 0.035,
      p.getZ(i) * swell
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/** Beveled polygon in XY; use for forged edges, crest plates and coat lapels. */
export function plate(points: Array<[number, number]>, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: depth * 0.2,
    bevelThickness: depth * 0.2,
    curveSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export function tube(
  parent: THREE.Object3D,
  points: Array<[number, number, number]>,
  radius: number,
  mat: THREE.Material
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 5, false), mat);
  parent.add(mesh);
  return mesh;
}

export function detail(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/** Merge only explicitly authored, static decoration groups, never rig pivots or named gameplay meshes. */
export function batchDetails(group: THREE.Group): void {
  const buckets = new Map<THREE.Material, THREE.Mesh[]>();
  for (const child of group.children) {
    if (
      !(child instanceof THREE.Mesh) ||
      Array.isArray(child.material) ||
      child.children.length ||
      child.name
    )
      continue;
    const list = buckets.get(child.material) ?? [];
    list.push(child);
    buckets.set(child.material, list);
  }
  for (const [material, meshes] of buckets) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map((mesh) => {
      mesh.updateMatrix();
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      g.applyMatrix4(mesh.matrix);
      g.clearGroups();
      return g;
    });
    const merged = mergeGeometries(geometries, false);
    geometries.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (const old of meshes) {
      group.remove(old);
      old.geometry.dispose();
    }
    group.add(mesh);
  }
}
