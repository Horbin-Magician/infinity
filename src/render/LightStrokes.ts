import * as THREE from 'three';

const TAU = 2 * Math.PI;

/**
 * Dynamic strips for a whole frame of light. Each pair is a section across
 * the brush. The centre catches light and the edges feather to transparent.
 * All coordinates use the simulation's X/Z convention, including signed arcs.
 */
export class LightStrokes {
  private readonly geometry = new THREE.BufferGeometry();
  private readonly position: THREE.BufferAttribute;
  private readonly color: THREE.BufferAttribute;
  private readonly indices: THREE.BufferAttribute;
  private readonly tint = new THREE.Color();
  private vertices = 0;
  private count = 0;
  readonly mesh: THREE.Mesh;

  constructor(depthTest = true, capacity = 12288) {
    this.position = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
    this.color = new THREE.BufferAttribute(new Float32Array(capacity * 4), 4);
    this.indices = new THREE.BufferAttribute(new Uint16Array(capacity * 3), 1);
    const side = new Float32Array(capacity);
    for (let i = 0; i < side.length; i++) side[i] = i % 2 ? 1 : -1;
    this.geometry.setAttribute('edge', new THREE.BufferAttribute(side, 1));
    this.geometry.setAttribute('position', this.position.setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('color', this.color.setUsage(THREE.DynamicDrawUsage));
    this.geometry.setIndex(this.indices.setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(this.geometry, new THREE.ShaderMaterial({
      depthWrite: false, depthTest, toneMapped: false,
      transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.AdditiveBlending, vertexColors: true,
      vertexShader: `
        attribute float edge;
        varying float vEdge;
        varying vec4 vPaint;
        void main() {
          vEdge = edge;
          vPaint = color;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying float vEdge;
        varying vec4 vPaint;
        void main() {
          float f = 1. - abs(vEdge);
          gl_FragColor = vec4(vPaint.rgb, vPaint.a * f * f);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.name = depthTest ? 'field_strokes' : 'audible_strokes';
    this.mesh.renderOrder = depthTest ? 17 : 18;
    this.mesh.frustumCulled = false;
    this.clear();
  }

  clear() {
    this.vertices = this.count = 0;
    this.geometry.setDrawRange(0, 0);
    this.mesh.visible = false;
  }

  flush() {
    if (!this.count) return;
    this.geometry.setDrawRange(0, this.count);
    this.mesh.visible = true;
    for (const attribute of [this.position, this.color, this.indices]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, attribute === this.indices ? this.count : this.vertices * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  private section(x: number, y: number, z: number, dx: number, dz: number, alpha: number, join: boolean) {
    if (this.vertices + 2 > this.position.count) return;
    const n = this.vertices, { r, g, b } = this.tint;
    this.position.setXYZ(n, x - dx, y, z - dz);
    this.position.setXYZ(n + 1, x + dx, y, z + dz);
    this.color.setXYZW(n, r, g, b, alpha);
    this.color.setXYZW(n + 1, r, g, b, alpha);
    if (join) {
      this.indices.setXYZ(this.count, n - 2, n - 1, n);
      this.indices.setXYZ(this.count + 3, n, n - 1, n + 1);
      this.count += 6;
    }
    this.vertices += 2;
  }

  // Tapered dash of pigment. Width is measured from the spine in metres.
  line(x: number, y: number, z: number, endX: number, endY: number, endZ: number,
       width: number, color: number, alpha: number, taper = .15) {
    const dx = endX - x, dz = endZ - z;
    const length = Math.hypot(dx, dz);
    const nx = length > .001 ? -dz * width / length : width;
    const nz = length > .001 ? dx * width / length : 0;
    this.tint.setHex(color);
    this.section(x, y, z, nx * taper, nz * taper, alpha * .45, false);
    this.section(x + dx * .68, y + (endY - y) * .68, z + dz * .68, nx, nz, alpha, true);
    this.section(endX, endY, endZ, nx * .16, nz * .16, alpha, true);
  }

  arc(x: number, y: number, z: number, radius: number, width: number, color: number, alpha: number,
      start = 0, span = TAU, brush = false, lift = 0) {
    const steps = Math.max(5, Math.ceil(Math.abs(span) * Math.min(18, 6 + radius * 2)));
    this.tint.setHex(color);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, a = start + u * span;
      const c = Math.cos(a), s = Math.sin(a);
      const weight = brush ? Math.sin(Math.PI * u) : 1;
      const press = brush ? (.74 + .19 * Math.sin(4 * u) + .07 * Math.cos(31 * u)) * weight : 1;
      const r = brush ? radius * (1 - .06 * (1 - u) ** 2) : radius;
      this.section(x + r * c, y + lift * u, z + r * s, width * c * press, width * s * press,
        alpha * Math.min(1, weight * 3), i > 0);
    }
  }

  glow(x: number, y: number, z: number, radius: number, color: number, alpha: number) {
    this.tint.setHex(color);
    for (let i = -4; i <= 4; i++) {
      const u = i / 4;
      this.section(x, y, z + radius * u, radius * Math.sqrt(1 - u * u), 0,
        alpha * (1 - Math.abs(u)) ** 1.65, i > -4);
    }
  }
}
