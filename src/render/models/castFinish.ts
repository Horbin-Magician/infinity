import * as THREE from 'three';
import { fitFieldDetail, fitSkinShadow } from './skinShadow';

// One pigment shader for all three realms. The masks are painted into a
// normalized glTF custom attribute. No per-actor image upload or outline pass.
const shade = /* glsl */ `
  vec3 dye = diffuseColor.rgb;
  float glow = vPigment.r;
  float metal = vPigment.g;
  vec3 luma = vec3(0.2126, 0.7152, 0.0722);
  float flux = dot(totalDiffuse, luma) / max(dot(dye,luma), 0.001);
  float light = 0.50 * min(flux, 1.48) + 0.42 * dot(normal,vec3(-0.54,0.62,0.57)) + 0.13;
  float sky = smoothstep(0.01, 0.57, flux);
  float w = 0.04 + min(0.23, 0.74*fwidth(light));
  float lit = smoothstep(0.43-w,0.60+w,light);
  float sun = smoothstep(0.78-w,0.94+w,light);
  vec3 ramp = mix(vec3(0.39,0.46,0.56), vec3(1.02,1.03,1.00),lit);
  ramp += sun * vec3(0.44,0.39,0.24);
  vec3 paper = dye * ramp * mix(0.53,1.0,sky);

  vec3 view = normalize(vViewPosition);
  float facing = saturate(dot(view,normal));
  float feather = min(0.24, fwidth(facing));
  float edge = 1.0 - smoothstep(0.01-feather, 0.34+feather, facing);
  float rim = edge * smoothstep(-0.2, 0.64, normal.y + normal.x*0.53);
  float glint = smoothstep(0.85-w,0.98+w,dot(normal, normalize(view+vec3(-0.43,0.78,0.8))));
  vec3 wash = mix(totalDiffuse, paper, 0.76);
  wash += totalSpecular * (0.2+0.53*metal) + sky * metal * glint * vec3(0.135,0.085,0.042);
  wash *= 1.0-0.22*edge;
  wash += sky*rim*vec3(0.055,0.052,0.045);
  float field = smoothstep(8.0,14.0,vViewPosition.z);
  wash += field * (dye*0.075 + (1.0-facing)*vec3(0.023,0.027,0.028));
  wash += dye * glow * uIncandescence;
  // Rest coordinates keep the frost line and paper fibres attached to the
  // same patches of cloth throughout the run and collapse animations.
  if (uStatus.x > 0.) {
    float frost = 1.0 - smoothstep(0.14, 0.85, vFibre.y);
    float outline = 1.0 - facing;
    wash = mix(wash, vec3(.052,.25,.38), frost * .58 * uStatus.x);
    wash += vec3(.17,.51,.73) * (.2 + frost) * outline * uStatus.x;
  }
  if (uStatus.y > 0.) {
    float seal = smoothstep(.48, .9, vFibre.y) * (.18 + .82 * edge);
    wash += vec3(1.04,.44,.079) * seal * uStatus.y;
  }
  if (uStatus.z != 0.) {
    vec3 grain = fract(floor(vFibre * vec3(41.,62.,41.)) * vec3(.137,.179,.113));
    grain += dot(grain, grain.yzx + 19.31);
    float noise = fract((grain.x + grain.z) * grain.y) - .5;
    float front = vFibre.y + .15 * noise + .052 * sin(vFibre.x * 34. + vFibre.z * 15.);
    float ash = front + .22 - abs(uStatus.z) * 1.43;
    vec3 ember = uStatus.z < 0. ? vec3(.37,.92,1.25) : vec3(1.44,.53,.12);
    wash += ember * (1.0 - smoothstep(.03, .126, ash));
    diffuseColor.a *= smoothstep(0., .067, ash);
  }
  outgoingLight = wash + totalEmissiveRadiance;
  #include <opaque_fragment>
`;

// A narrow opening only where a foreground sleeve or torso covers the
// traveller. The slanted depth follows the torso toward the overhead camera.
// Identical screen-space thresholds keep stacked actors from filling it in.
const reveal = /* glsl */ `
  #include <clipping_planes_fragment>
  if (travellerFocus.z < -1. && vViewPosition.z < -travellerFocus.z + .32) {
    vec2 d = vViewPosition.xy * (travellerFocus.z / vViewPosition.z) - travellerFocus.xy;
    float along = clamp(d.y, .16, .43);
    float inFront = smoothstep(.015, .49, -travellerFocus.z - vViewPosition.z - along * 1.3);
    d.y -= along;
    float opening = (1. - smoothstep(.183, .397, length(d))) * inFront;
    #ifdef ALPHA_TO_COVERAGE
      diffuseColor.a *= 1. - opening;
    #else
      if (opening > fract(dot(floor(gl_FragCoord.xy), vec2(.75487766,.56984029)))) discard;
    #endif
  }
`;

export function fitCastSkin(body: THREE.SkinnedMesh, focus: THREE.Uniform<THREE.Vector3>) {
  const material = (body.material as THREE.MeshStandardMaterial).clone();
  const intensity = { value: 1.16 };
  const status = new THREE.Vector3();
  const h = body.userData.boardHeight;
  material.envMapIntensity = 0.43;
  material.customProgramCacheKey = () => 'ink-cast-soft-v3';
  material.onBeforeCompile = (shader) => {
    const varying = 'varying vec2 vPigment;\nvarying vec3 vFibre;\n';
    shader.uniforms.uIncandescence = intensity;
    shader.uniforms.travellerFocus = focus;
    shader.uniforms.uStatus = { value: status };
    shader.uniforms.uInvHeight = { value: 1 / h };
    shader.vertexShader =
      'attribute vec4 _ink;\nuniform float uInvHeight;\n' +
      varying +
      shader.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vPigment = _ink.rg; vFibre = position * uInvHeight;');
    shader.fragmentShader =
      'uniform float uIncandescence;\nuniform vec3 uStatus;\nuniform vec3 travellerFocus;\n' +
      varying +
      shader.fragmentShader.replace('#include <clipping_planes_fragment>', reveal)
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n roughnessFactor -= vPigment.g * 0.34;'
        )
        .replace('#include <opaque_fragment>', shade);
  };
  body.material = material;
  body.geometry.userData.shared = true;
  body.castShadow = body.receiveShadow = true;
  fitSkinShadow(body);
  // Includes the outer reach of a lunge and the prone pose. Avoid recomputing
  // a skinned sphere for every individual in a crowd.
  body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h * 0.44, 0), h * 1.08);
  fitFieldDetail(body);
  return { material, intensity, status };
}
