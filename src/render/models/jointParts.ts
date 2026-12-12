import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Point = [number, number, number];

/** One vertex-painted mesh per moving joint. Dimensions are in actor space, facing +X. */
export class Pieces {
  private parts: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0): void {
    geo.translate(x, y, z);
    const p = geo.getAttribute('position'),
      dye = new THREE.Color(color);
    const colors = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
    for (let i = 0; i < p.count; i++) colors.setXYZ(i, dye.r, dye.g, dye.b);
    geo.setAttribute('color', colors);
    geo.clearGroups();
    this.parts.push(geo);
  }

  cord(points: Point[], radius: number, color: number): void {
    const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    this.add(new THREE.TubeGeometry(line, points.length * 2, radius, 5), color);
  }

  oval(color: number, x: number, y: number, z: number, a: number, b: number, c: number) {
    this.add(new THREE.SphereGeometry(1, 10, 7).scale(a, b, c), color, x, y, z);
  }

  mesh(name: string, material: THREE.Material): THREE.Mesh {
    const parts = this.parts.map((g) => (g.index ? g.toNonIndexed() : g));
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    for (const g of new Set([...this.parts, ...parts])) g.dispose();
    return mesh;
  }
}
