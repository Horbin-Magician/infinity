import * as THREE from 'three';
import { fitSkinShadow } from './skinShadow';

// Read the palette in bind space. These masks stay attached to the paint
// while the skin moves, including when the scarf swings in front of the face.
const pigment = /* glsl */ `
  #include <color_vertex>
  vec3 dye = color.rgb;
  float head = smoothstep(1.51, 1.57, position.y);
  float silk = smoothstep(0.02, 0.09, dye.r - 5.0 * dye.g);
  float skin = head * smoothstep(0.08, 0.20, dye.r) * (1.0 - silk);
  float hair = head * (1.0 - smoothstep(0.04, 0.08, dye.r)) * step(dye.r * 0.92, dye.g);
  hair *= smoothstep(1.635, 1.69, position.y);
  float gold = (1.0 - head) * smoothstep(0.045, 0.14, dye.g - dye.b * 1.9);
  vInk = vec4(skin, hair, silk, gold);
  // Restrict the fold accents to the coat and the knot at the neck.
  float jade = smoothstep(1.15, 1.55, dye.g / max(0.001, dye.r));
  float jacket = jade * smoothstep(1.11, 1.16, position.y) * (1.0 - smoothstep(1.48, 1.55, position.y));
  jacket *= 1.0 - smoothstep(.12, .18, -position.z);
  float collar = silk * smoothstep(-0.13, -0.05, position.z);
  vCloth = vec4(position, jacket - collar);
`;

// A tapered stroke with a shaded lower edge and a narrower reflected light.
// The strokes are in garment coordinates and fade before reaching subpixel size.
const folds = /* glsl */ `
  float pleat(vec2 p, vec2 start, vec2 end, float width) {
    vec2 axis = end - start;
    float u = saturate(dot(p - start, axis) / dot(axis, axis));
    float tip = 4.0 * u * (1.0 - u);
    float d = (p.y - start.y - axis.y * u) / (width * (0.3 + 0.7 * tip));
    float valley = 1.0 - smoothstep(0.12, 1.25, abs(d - 0.2));
    float crest = 1.0 - smoothstep(0.08, 0.82, abs(d + 0.73));
    return tip * (0.29 * crest - 0.37 * valley);
  }
  float foldPaint(vec4 cloth) {
    vec3 p = cloth.xyz;
    float paint = 0.0;
    if (cloth.w < 0.0) {
      vec2 q = vec2(0.5 + p.x * 3.45, (1.565 - p.y) * 9.1);
      q.y += 0.22 * (q.x - 0.5) + 0.09 * (q.x - 0.5) * (q.x - 0.5);
      paint = pleat(q, vec2(0.04,0.35), vec2(0.92,0.23), 0.10)
            + pleat(q, vec2(0.17,0.73), vec2(0.76,0.50), 0.12);
    } else if (abs(p.x) > 0.17) {
      float t = (1.46 - p.y) * 2.70;
      vec2 q = vec2(0.5 + (abs(p.x) - 0.177 - 0.133 * t) * 8.7, t + 0.016 * sign(p.x));
      paint = pleat(q, vec2(0.14,0.31), vec2(1.02,0.105), 0.060)
            + pleat(q, vec2(0.06,0.51), vec2(1.06,0.37), 0.057)
            + pleat(q, vec2(0.02,0.54), vec2(0.90,0.63), 0.054)
            + pleat(q, vec2(0.20,0.85), vec2(1.05,0.70), 0.049);
    } else if (p.z > 0.0) {
      vec2 q = vec2(0.5 + 2.7 * p.x, (1.50 - p.y) * 2.65);
      paint = pleat(q, vec2(0.41,0.56), vec2(0.90,0.23), 0.060)
            + pleat(q, vec2(0.14,0.60), vec2(0.59,0.83), 0.043)
            + pleat(q, vec2(0.49,0.94), vec2(0.86,0.67), 0.044);
    }
    return 1.0 + abs(cloth.w) * paint;
  }
`;

// Shape only the diffuse light into broad washes. Let the actual coloured
// lights, shadows, fog, and transient emissive effects pass through as well.
const wash = /* glsl */ `
  vec3 paint = diffuseColor.rgb;
  vec3 y = vec3(0.2126, 0.7152, 0.0722);
  float flux = dot(totalDiffuse, y) / max(0.001, dot(paint, y));
  float sky = smoothstep(0.02, 0.55, flux);
  float key = dot(normal, vec3(-0.54, 0.62, 0.57));
  float light = 0.49 * min(flux, 1.45) + 0.43 * key + 0.14;
  // Widen the transitions under minification in the field camera.
  float aa = min(0.22, fwidth(light) * 0.72);
  float penumbra = aa + 0.06 * vInk.x;
  float lit = smoothstep(0.45 - penumbra, 0.57 + penumbra, light);
  float sun = smoothstep(0.79 - penumbra, 0.91 + penumbra, light);
  vec3 shade = mix(vec3(0.41, 0.49, 0.57), vec3(0.74, 0.52, 0.47), vInk.x);
  vec3 ramp = mix(shade, vec3(1.0, 1.05, 1.03), lit);
  ramp += sun * vec3(0.5, 0.45, 0.29);
  ramp *= mix(0.56, 1.0, sky);

  vec3 view = normalize(vViewPosition);
  float visible = saturate(dot(normal, view));
  float feather = min(0.24, fwidth(visible));
  float edge = 1.0 - smoothstep(0.015 - feather, 0.31 + feather, visible);
  float rim = edge * smoothstep(-0.2, 0.67, normal.y + 0.53 * normal.x);
  float closeUp = 1.0 - smoothstep(3.0, 6.0, vViewPosition.z);
  vec3 p = vCloth.xyz;
  if (closeUp * abs(vCloth.w) > 0.001) {
    // Broken herringbone in garment space. Widen the strokes on the far
    // shoulder and dissolve them entirely before they start to alias.
    float weave = (p.y + abs(mod(p.x + .42 * p.z, .038) - .019) * .66) * 730.;
    float visibleThreads = 1. - smoothstep(1.2, 3.1, fwidth(weave));
    paint *= mix(1.0, foldPaint(vCloth), closeUp);
    paint *= 1. + .062 * sin(weave) * visibleThreads * abs(vCloth.w) * closeUp;
  }
  vec3 paper = paint * ramp;
  paper *= mix(vec3(1.0), vec3(1.02, 0.87, 0.82), vInk.x);
  paper *= mix(vec3(1.0), vec3(1.23, 0.82, 0.93), vInk.z);
  vec3 ink = mix(totalDiffuse, paper, 0.76 + 0.08 * vInk.x);
  ink += totalSpecular * (0.25 + 0.57 * vInk.w);
  float glint = smoothstep(0.84 - aa, 0.95 + aa, dot(normal, normalize(vec3(-0.45, 0.77, 0.8) + view)));
  ink += sky * glint * (vec3(0.18, 0.115, 0.043) * vInk.w + vec3(0.021, 0.027, 0.029) * vInk.y);
  // Brush highlights break into smaller tufts at the ends of dark locks.
  float streak = sin(335. * p.x + 83. * p.z + 22. * sin(8. * p.y));
  float strand = sin(631. * p.x + 557. * p.y + 118. * p.z);
  float band = 1. - smoothstep(.038, .185, abs(normal.y - .56 + .032 * streak));
  ink += vInk.y * sky * closeUp * band * smoothstep(.18, .68, visible)
    * (.71 + .22 * streak + .07 * strand) * vec3(.042, .068, .071);
  // A narrow warm half-tone under the fringe and the cheekbones.
  float brow = smoothstep(1.66, 1.73, p.y);
  ink *= 1. - closeUp * vInk.x * brow * vec3(.09, .18, .24);
  ink += vInk.z * sky * smoothstep(.42, .87, key) * vec3(.094, .014, .005);
  ink *= 1.0 - 0.26 * edge;
  ink += sky * rim * (0.8 + 0.2 * lit) * vec3(0.052, 0.047, 0.037);
  // At field scale, reflect a little sky on grazing surfaces. The red cloth
  // is the player's direction cue even when the candle cuts the key light.
  float distant = smoothstep(11.5, 14.0, vViewPosition.z);
  float grazing = 1.0 - smoothstep(0.08, 0.64, visible);
  ink += distant * (paint * (0.18 + 0.25 * vInk.z) + grazing * vec3(0.024, 0.051, 0.054));
  ink += distant * rim * vec3(.066, .105, .091);
  // During a mist step the grazing light changes colour. Keep the actual
  // silhouette, ground shadow and stamina dial at their authored sizes.
  ink += strideTint * (.092 + .72 * grazing + .41 * rim + .18 * vInk.z);
  outgoingLight = ink + totalEmissiveRadiance;
  #include <opaque_fragment>
`;

function inkFinish(material: THREE.MeshStandardMaterial, tint: THREE.Uniform<THREE.Vector3>): void {
  material.envMapIntensity = .48;
  material.customProgramCacheKey = () => 'ink-traveller-woven-v4';
  material.onBeforeCompile = shader => {
    shader.uniforms.strideTint = tint;
    const masks = 'varying vec4 vInk;\nvarying vec4 vCloth;\n';
    shader.vertexShader = masks + shader.vertexShader.replace('#include <color_vertex>', pigment);
    shader.fragmentShader = 'uniform vec3 strideTint;\n' + masks +
      shader.fragmentShader.replace('#include <common>', '#include <common>\n' + folds)
      .replace('#include <opaque_fragment>', wash);
  };
}

export function fitTravellerSkin(model: THREE.Object3D, body: THREE.SkinnedMesh,
  tint: THREE.Uniform<THREE.Vector3>): THREE.MeshStandardMaterial {
  const material = (body.material as THREE.MeshStandardMaterial).clone();
  inkFinish(material, tint);
  model.traverse(mesh => {
    if (!(mesh instanceof THREE.SkinnedMesh)) return;
    mesh.material = material;
    mesh.geometry.userData.shared = true;
    // SkeletonUtils.clone duplicates the same skin per primitive. Use one
    // bone palette per actor for the coat, pack and both wind strips.
    mesh.skeleton = body.skeleton;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .86, 0), 1.6);

    fitSkinShadow(mesh);
  });
  return material;
}
