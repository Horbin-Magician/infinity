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
  outgoingLight = wash + totalEmissiveRadiance;
  #include <opaque_fragment>
`;

export function fitCastSkin(body: THREE.SkinnedMesh) {
  const material = (body.material as THREE.MeshStandardMaterial).clone();
  const intensity = { value: 1.16 };
  material.envMapIntensity = 0.43;
  material.customProgramCacheKey = () => 'ink-cast-soft-v1';
  material.onBeforeCompile = (shader) => {
    const varying = 'varying vec2 vPigment;\n';
    shader.uniforms.uIncandescence = intensity;
    shader.vertexShader =
      'attribute vec4 _ink;\n' +
      varying +
      shader.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vPigment = _ink.rg;');
    shader.fragmentShader =
      'uniform float uIncandescence;\n' +
      varying +
      shader.fragmentShader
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
  const h = body.userData.boardHeight;
  // Includes the outer reach of a lunge and the prone pose. Avoid recomputing
  // a skinned sphere for every individual in a crowd.
  body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h * 0.44, 0), h * 1.08);
  fitFieldDetail(body);
  return { material, intensity };
}
