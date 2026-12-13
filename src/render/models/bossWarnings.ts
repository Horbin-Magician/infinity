import * as THREE from 'three';
import { BOSS_WARNING } from '@/core/systems/EnemyAISystem';
import type { EnemyEntity } from '@/core/types';

// Reuse two planes across the encounter. The endpoint and path share the
// same uniforms so the lock and release are always visible on the same frame.
const vertex = /* glsl */ `
  varying vec2 p;
  void main() {
    p = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;
const strokes = /* glsl */ `
  varying vec2 p;
  uniform float fraction;
  uniform float travel;
  uniform float distanceToEnd;
  uniform float locked;
  uniform int kind;
  float line(float d, float w) {
    float aa = max(.001, .65 * fwidth(d));
    return 1. - smoothstep(w - aa, w + aa, abs(d));
  }
  void finish(float ink, float gild) {
    vec3 cinnabar = kind == 1 ? vec3(.98, .042, .17) : vec3(1., .085, .023);
    vec3 tone = mix(cinnabar, vec3(1., .81, .34), clamp(gild, 0., 1.));
    gl_FragColor = vec4(tone, clamp(ink, 0., 1.) * (.77 + .23 * fraction));
    #include <colorspace_fragment>
  }
`;
const impact = /* glsl */ `
  void main() {
    float r = length(p);
    float a = atan(p.x, p.y);
    float edge = line(r - .86, .017);
    float pool = .19 * (1. - smoothstep(.69, .88, r));
    float dial = line(r - .925, .028) * step(abs(a), fraction * 3.141593);
    float mark, gild;
    if (kind == 1) {
      // The flower folds towards the point the bride will occupy.
      float petals = cos(a * 6.);
      float petal = .45 + .21 * petals + .1 * (1. - travel);
      mark = line(r - petal, .024) + .58 * line(r - petal * .67, .012);
      gild = smoothstep(.76, 1., petals);
    } else if (kind == 2) {
      // Split brackets close into a single ring once tracking stops.
      vec2 q = abs(p);
      float d = max(q.x, q.y);
      float crossHair = line(min(q.x, q.y), .027) * smoothstep(.18, .32, d) *
        (1. - smoothstep(.69, .78, d));
      float corners = line(d - .54, .035) * smoothstep(.18, .34, min(q.x, q.y));
      mark = crossHair + corners + line(r - .34, .034) * locked;
      edge *= mix(smoothstep(-.18, .14, cos(4. * a)), 1., locked);
      gild = .45 * locked + .5 * crossHair;
    } else {
      float tooth = smoothstep(.61, .81, cos(a * 8.));
      mark = line(r - .725, .043) * smoothstep(-.91, -.64, cos(a * 8.))
           + tooth * line(r - .56, .092);
      gild = tooth;
    }
    finish(edge + pool + mark + dial, max(gild, dial));
  }
`;
const path = /* glsl */ `
  void main() {
    float x = (p.x + 1.) * .5 * distanceToEnd;
    float y = abs(p.y);
    if (kind == 2) {
      float tick = smoothstep(.34, .44, fract(x * 2.2));
      float core = line(y, .18) * max(locked, tick);
      finish(core + line(y, .5) * .23, locked * .54 + core * .32);
    } else {
      float rim = line(y - .86, .036);
      float angle = fract((x + .33 * y) * 1.26 - travel * 1.7);
      float arrow = line(angle - .5, .062) * (1. - smoothstep(.48, .70, y));
      float wash = (1. - smoothstep(.74, .88, y)) * (.14 + .24 * fraction);
      finish(rim * .75 + arrow + wash, arrow * (.4 + fraction * .54));
    }
  }
`;

export class BossWarnings {
  private readonly uniforms = {
    fraction: new THREE.Uniform(0),
    travel: new THREE.Uniform(0),
    distanceToEnd: new THREE.Uniform(0),
    locked: new THREE.Uniform(0),
    kind: new THREE.Uniform(0),
  };

  private plane(name: string, fragment: string) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: vertex,
      fragmentShader: strokes + fragment,
      transparent: true, toneMapped: false, depthWrite: false,
    }));
    mesh.name = name;
    mesh.rotation.order = 'YXZ';
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    return mesh;
  }

  readonly target = this.plane('warning_target', impact);
  readonly path = this.plane('warning_path', path);

  constructor() {
    this.target.renderOrder = 10;
    this.path.renderOrder = 9;
  }

  update(enemy?: EnemyEntity, reduced = false) {
    const cue = enemy?.tell;
    this.target.visible = !!cue;
    this.path.visible = !!cue && cue.kind !== 'blink';
    if (!cue || !enemy) return;
    const aim = cue.kind === 'shot';
    const progress = THREE.MathUtils.clamp(1 - cue.remaining / cue.duration, 0, 1);
    const dx = cue.x - enemy.x, dz = cue.z - enemy.z, length = Math.hypot(dx, dz);
    const u = this.uniforms;
    u.kind.value = aim ? 2 : cue.kind === 'blink' ? 1 : 0;
    u.fraction.value = progress;
    u.travel.value = reduced ? .5 : progress;
    u.locked.value = aim && cue.remaining <= BOSS_WARNING.lock ? 1 : 0;
    u.distanceToEnd.value = length;
    this.target.position.set(cue.x, .16, cue.z);
    this.target.scale.setScalar((aim ? .69 : 1.1) + (1 - u.travel.value) * .36);
    this.path.position.set(enemy.x + dx / 2, .15, enemy.z + dz / 2);
    this.path.scale.set(length / 2, aim ? .115 : enemy.radius, 1);
    this.path.rotation.y = -Math.atan2(dz, dx);
  }
}
