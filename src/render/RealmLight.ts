import * as THREE from 'three';
import type { GridNav } from '@/core/nav/GridNav';
import { createRng } from '@/core/math/vec2';

type Emitter = { x: number; z: number; dx: number; dz: number };

/** Two transparent batches. The first connects each practical light to its
 * footprint. The second carries flecks in the same air, in world space. */
export class RealmLight {
  readonly root = new THREE.Group();
  private readonly clock = new THREE.Uniform(0);

  constructor(nav: GridNav, theme: string, sites: Emitter[]) {
    const manor = theme === 'huaiyin_manor', rail = theme === 'zero_express';
    const defines = { [manor ? 'MANOR' : rail ? 'RAIL' : 'HIVE']: 1 };
    const random = createRng(5137);
    const positions: number[] = [], coords: number[] = [], indices: number[] = [];
    for (const { x, z, dx, dz } of sites) {
      const angle = rail ? .34 : manor ? -.16 : -.07;
      const vx = dx + angle * dz, vz = dz - angle * dx;
      // Clip the lower projection before it can cross a solid wall.
      const scale = Math.hypot(vx, vz);
      const distance = nav.raycastWall(x + dx * .13, z + dz * .13, vx / scale, vz / scale,
        rail ? 5.6 : manor ? 3.1 : 3.5).distance / scale;
      const seed = random();
      const breadth = rail ? .61 : manor ? .39 : .53;
      for (const floor of [0, 1]) {
        const base = positions.length / 3;
        for (const t of [0, 1]) {
          const w = breadth + t * (rail ? .42 : .84);
          const h = floor ? .068 : THREE.MathUtils.lerp(manor ? 1.94 : rail ? 2.21 : 2.03, .07, t);
          const length = .16 + distance * (floor ? .31 + .69 * t : .88 * t);
          for (const s of [-1, 1]) {
            positions.push(x + vx * length + s * w * dz, h, z + vz * length - s * w * dx);
            coords.push(s, t, seed, floor);
          }
        }
        indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('sheet', new THREE.Float32BufferAttribute(coords, 4));
    geometry.setIndex(indices);
    const shafts = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      defines, uniforms: { time: this.clock },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: /* glsl */ `
        attribute vec4 sheet;
        varying vec4 coord;
        varying vec3 p;
        void main() {
          coord = sheet;
          p = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 coord;
        varying vec3 p;
        uniform float time;
        void main() {
          float u = coord.x, t = coord.y, phase = coord.z * 27.;
          float edge = 1. - smoothstep(.32, 1., abs(u));
          float drift = sin(5. * t + phase + time * .82);
          float wash = .71 + .17 * drift + .12 * sin(18. * u - 4. * t + drift);
          float alpha;
          vec3 tint;
          #ifdef RAIL
            // Amber panes travel through alternating stretches of tunnel.
            float bar = smoothstep(.015, .078, abs(u));
            float frame = 1. - smoothstep(.62, .81, abs(u));
            float tunnel = smoothstep(-.55, .85, sin(p.x * .43 - time * 2.6));
            float post = smoothstep(.03, .21, abs(sin(p.x * .84 - time * 3.9)));
            float windowLight = (.26 + .74 * tunnel) * (.61 + .39 * post);
            alpha = mix(.15 * frame * (.4 + .6 * bar), .34 * bar * frame *
              smoothstep(.02, .18, t) * smoothstep(.015, .084, abs(t - .46)), coord.w) * windowLight;
            tint = vec3(1., .56, .18);
          #elif defined(MANOR)
            // A wash of lantern light with a broken reflection on the stone.
            float grain = .8 + .2 * sin(63. * t + 3. * drift + sin(u * 4.));
            float rib = .72 + .28 * abs(cos(7. * u + .42 * drift));
            alpha = mix(.133 * rib, .16 * grain, coord.w) * wash * edge;
            tint = mix(vec3(1., .22, .04), vec3(1., .067, .031), t);
          #else
            // Refracted streaks bend in opposite directions across the glass.
            float a = sin(8. * u - 3. * t + drift);
            float b = sin(6. * t + time + u * 4. + phase);
            float strand = pow(max(0., 1. - abs(a + .53 * b)), 4.);
            alpha = (.096 + .16 * strand) * wash * edge;
            tint = vec3(.06, .87, .62);
          #endif
          float fade = smoothstep(0., .11, t) * (1. - smoothstep(.19, 1., t));
          gl_FragColor = vec4(tint, fade * alpha);
          #include <colorspace_fragment>
        }`,
    }));
    shafts.name = 'lamp_shafts';
    shafts.renderOrder = 4;

    const motes: number[] = [], seeds: number[] = [];
    for (let z = 0; z < nav.height; z++) for (let x = 0; x < nav.width; x++) {
      if (!nav.isWalkable(x, z) || random() > .67) continue;
      motes.push((x + random()) * nav.tileSize, random(), (z + random()) * nav.tileSize);
      seeds.push(random(), random());
    }
    const dust = new THREE.BufferGeometry();
    dust.setAttribute('position', new THREE.Float32BufferAttribute(motes, 3));
    dust.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 2));
    const air = new THREE.Points(dust, new THREE.ShaderMaterial({
      defines, uniforms: { time: this.clock, height: new THREE.Uniform(900) },
      transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: /* glsl */ `
        attribute vec2 seed;
        varying vec3 particle;
        uniform float time;
        uniform float height;
        void main() {
          float t = fract(position.y + time * (.1 + .134 * seed.x));
          float turn = time * (1. + seed.y) + seed.x * 91.;
          float size;
          vec3 p = position;
          #ifdef MANOR
            p.y = 2.67 * (1. - t);
            p.x += .49 * sin(turn) + t * .85;
            p.z += .34 * cos(turn);
            size = .098 + seed.x * .16;
          #elif defined(RAIL)
            p.y = .27 + 2.1 * seed.y + .17 * cos(turn);
            p.x += (t - .5) * 4.;
            size = .053 + seed.x * .16;
          #else
            p.y = 2.55 * t;
            p.x += .22 * sin(turn) + .59 * t;
            size = .032 + seed.y * .047;
          #endif
          particle = vec3(turn, smoothstep(0., .21, t) * (1. - smoothstep(.72, 1., t)), seed.y);
          vec4 view = modelViewMatrix * vec4(p, 1.);
          gl_PointSize = clamp(size * .5 * height * projectionMatrix[1][1] / -view.z, 1., 36.);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 particle;
        void main() {
          vec2 uv = gl_PointCoord * 2. - 1.;
          float a = particle.x, alpha;
          vec3 paint;
          #ifdef MANOR
            vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * uv;
            q.y -= .31 * q.x * q.x;
            float fold = .16 + .21 * abs(sin(a * 1.23));
            alpha = 1. - smoothstep(.66, .88, length(vec2(q.x, q.y / fold)));
            paint = mix(vec3(.33,.017,.01), vec3(1.,.16,.035), smoothstep(-.1,.1,q.y));
            if (particle.z > .84) paint = vec3(1.,.64,.19);
          #elif defined(RAIL)
            alpha = 1. - smoothstep(.2, 1., length(vec2(uv.x, 5. * (uv.y + uv.x * .1))));
            paint = vec3(1.,.65,.25);
          #else
            float r = length(uv);
            alpha = .69 * (1. - smoothstep(.38, .98, r));
            paint = vec3(.41,1.,.86);
          #endif
          gl_FragColor = vec4(paint, alpha * particle.y * .81);
          #include <colorspace_fragment>
        }`,
    }));
    air.name = 'air_flecks';
    air.renderOrder = 5;
    air.onBeforeRender = renderer => { air.material.uniforms.height!.value = renderer.domElement.height; };
    this.root.add(shafts, air);
  }

  update(time: number, dark: boolean) {
    this.clock.value = time;
    this.root.visible = !dark;
  }
}
