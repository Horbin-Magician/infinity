import * as THREE from 'three';

const projection = /* glsl */ `
  varying vec2 point;
  void main() {
    point = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

// Polar strokes are analytic, with antialiased edges at both field and
// portrait distances. The local +X axis is the combat facing vector.
const dial = /* glsl */ `
  varying vec2 point;
  uniform float phase;
  uniform float strength;
  const float TAU = 6.283185307;
  float stroke(float d, float width) {
    float aa = max(.001, .64 * fwidth(d));
    return 1. - smoothstep(width - aa, width + aa, abs(d));
  }
  void main() {
    float r = length(point);
    float a = atan(point.y, point.x);
    float strokeAlpha;
    vec3 paint;
    #ifdef WINDUP
      float spoke = cos(4. * a);
      float focus = smoothstep(.78, 1., spoke);
      float trim = stroke(r - .92, .017 + .012 * strength);
      float rim = stroke(r - .85, .025) * smoothstep(-.62, -.42, spoke);
      float barb = stroke(r - .80 + focus * .18, .049) * focus;
      float haze = .29 * smoothstep(.54, .88, r) * (1. - smoothstep(.89, .98, r));
      strokeAlpha = (trim + rim + barb + haze) * (.66 + .34 * strength);
      paint = mix(vec3(1., .055, .016), vec3(1., .68, .24), max(barb, strength * strength * rim));
    #elif defined(GUARD)
      float mask = smoothstep(.13, .59, cos(a));
      float edge = stroke(r - .92, .022) + stroke(r - .84, .011);
      float brace = stroke(r - .87 + abs(a) * .27, .038) * (1. - smoothstep(.2, .31, abs(a)));
      strokeAlpha = mask * (.6 * edge + brace + .28 * stroke(r - .84, .09)) * (.63 + strength * .37);
      paint = mix(vec3(.08, .74, .73), vec3(1., .82, .36), strength);
    #else
      float orbit = a + phase * .68;
      float marker = smoothstep(.85, .99, cos(orbit * 8.));
      float broken = smoothstep(-.91, -.73, cos(orbit * 8.));
      float track = stroke(r - .84, .013) + stroke(r - .77, .009) * broken;
      float teeth = smoothstep(.66, .94, cos(32. * orbit)) * stroke(r - .89, .035 + .035 * marker);
      float peak = abs(fract(orbit / TAU * 8. + .5) - .5);
      float rays = stroke(r - .72 + peak * .65, .023) * marker;
      strokeAlpha = (.69 * track + teeth + rays + .12 * stroke(r - .82, .113)) * (.72 + .28 * strength);
      paint = mix(vec3(1., .28, .045), vec3(1., .87, .48), .75 * marker + .25 * strength);
    #endif
    gl_FragColor = vec4(paint, min(strokeAlpha, 1.));
    #include <colorspace_fragment>
  }
`;

export function makeDial(style: 'WINDUP' | 'GUARD' | 'GENE') {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(.46, 1, 64), new THREE.ShaderMaterial({
    defines: { [style]: 1 }, vertexShader: projection, fragmentShader: dial,
    uniforms: { phase: { value: 0 }, strength: { value: 0 } },
    transparent: true, depthWrite: false, toneMapped: false,
    blending: style === 'WINDUP' ? THREE.NormalBlending : THREE.AdditiveBlending,
  }));
  mesh.name = style === 'WINDUP' ? 'windup' : style === 'GENE' ? 'gene_aura' : 'guard_arc';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = .15;
  mesh.renderOrder = 10;
  mesh.visible = false;
  return mesh;
}

export function makeShield() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(.78, 32, 20), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    uniforms: { phase: { value: 0 }, strength: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec2 vPanel;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        vNormal = normalMatrix * normal;
        vView = -view.xyz;
        vPanel = uv;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec2 vPanel;
      uniform float phase;
      uniform float strength;
      void main() {
        float facing = max(0., dot(normalize(vNormal), normalize(vView)));
        float rim = pow(1. - facing, 2.5);
        vec2 p = vPanel * vec2(10., 5.);
        float seam = max(abs(cos(3.141593 * (p.x - p.y))), abs(cos(3.141593 * (p.x + p.y))));
        float trim = smoothstep(.94, 1., seam) * smoothstep(.14, .32, facing);
        float scan = .5 + .5 * sin(14. * vPanel.y - phase * 3.6);
        float sheen = rim * (.84 + .27 * scan) + trim * (.038 + .15 * scan) + .014;
        vec3 tint = mix(vec3(.044, .48, .53), vec3(.47, 1., .91), rim + .25 * strength);
        gl_FragColor = vec4(tint, sheen * (.65 + .35 * strength));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'energy_shield';
  mesh.position.y = .91;
  mesh.scale.y = 1.29;
  mesh.visible = false;
  mesh.renderOrder = 12;
  return mesh;
}
