import * as THREE from "three";

export type SurfaceFinish = "cloth" | "paper" | "metal" | "stone" | "skin";

/** Object-space detail survives skinning and uses no texture downloads or extra draws. */
export function finishMaterial(
  material: THREE.MeshStandardMaterial,
  finish: SurfaceFinish,
): void {
  if (material.userData.surfaceFinish) return;
  material.userData.surfaceFinish = finish;
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.vertexShader = "varying vec3 vSurfacePoint;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvSurfacePoint = position;",
    );
    shader.fragmentShader =
      `varying vec3 vSurfacePoint;
      float finishHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float finishNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(finishHash(i),finishHash(i+vec3(1,0,0)),f.x),mix(finishHash(i+vec3(0,1,0)),finishHash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(finishHash(i+vec3(0,0,1)),finishHash(i+vec3(1,0,1)),f.x),mix(finishHash(i+vec3(0,1,1)),finishHash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
    ` + shader.fragmentShader;
    const fiber = finish === "cloth" || finish === "paper";
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
      #include <color_fragment>
      float patina = finishNoise(vSurfacePoint * ${finish === "stone" ? "5.0" : "19.0"});
      float grain = finishNoise(vSurfacePoint * 140.0);
      diffuseColor.rgb *= ${fiber ? "0.90 + 0.10 * patina + 0.04 * grain" : "0.86 + 0.17 * patina + 0.03 * grain"};
    `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `
      #include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + (patina - 0.5) * ${finish === "metal" ? "0.28" : "0.12"}, 0.08, 1.0);
    `,
    );
  };
  material.customProgramCacheKey = () => `${key}/surface-${finish}-v2`;
  material.needsUpdate = true;
}

export function finishObject(
  root: THREE.Object3D,
  defaultFinish?: SurfaceFinish,
): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    for (const mat of Array.isArray(obj.material)
      ? obj.material
      : [obj.material]) {
      if (
        !(mat instanceof THREE.MeshStandardMaterial) ||
        mat.transparent ||
        mat.emissiveIntensity > 1
      )
        continue;
      finishMaterial(
        mat,
        defaultFinish ??
          (mat.metalness > 0.35
            ? "metal"
            : mat.roughness > 0.75
              ? "cloth"
              : "skin"),
      );
    }
  });
}
