import * as THREE from 'three';

/**
 * Dither a window through foreground walls when the player hugs a southern edge.
 * Project to the actor's view-space depth so it tracks the camera and DPR without
 * a second scene pass. Shadow/depth materials remain intact for room lighting.
 */
export class PlayerCutaway {
  readonly focus = new THREE.Vector3();
  private readonly seen = new WeakSet<THREE.Material>();

  attach(root: THREE.Object3D) {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const materials: THREE.Material[] = Array.isArray(node.material)
        ? node.material
        : [node.material];
      for (const material of materials) {
        if (this.seen.has(material)) continue;
        this.seen.add(material);

        const key = material.customProgramCacheKey();
        const previous = material.onBeforeCompile;
        material.customProgramCacheKey = () => key + '/cutaway-v1';
        material.onBeforeCompile = (shader, renderer) => {
          previous.call(material, shader, renderer);
          shader.uniforms.playerFocus = { value: this.focus };
          shader.vertexShader =
            'varying vec3 coverPoint;\n' +
            shader.vertexShader.replace(
              '#include <project_vertex>',
              '#include <project_vertex>\ncoverPoint=mvPosition.xyz;'
            );
          shader.fragmentShader =
            'varying vec3 coverPoint;\nuniform vec3 playerFocus;\n' +
            shader.fragmentShader.replace(
              '#include <clipping_planes_fragment>',
              `
              #include <clipping_planes_fragment>
              vec3 focus = (viewMatrix * vec4(playerFocus,1.0)).xyz;
              if (coverPoint.z > focus.z + 0.16) {
                vec2 d = coverPoint.xy * focus.z / min(-0.01,coverPoint.z) - focus.xy;
                float cutout = 1.0-smoothstep(0.95,1.72,length(d));
                float pattern = fract(dot(floor(gl_FragCoord.xy),vec2(0.75487766,0.56984029)));
                if (pattern < cutout) discard;
              }
            `
            );
        };
      }
    });
  }
}
