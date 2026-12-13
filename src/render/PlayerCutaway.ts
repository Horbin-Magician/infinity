import * as THREE from 'three';
import type { EnemyEntity, PlayerState } from '@/core/types';
import { getEnemy } from '@/data';

/**
 * Dither a window through foreground walls when an actor hugs a southern edge.
 * Project to the actor's view-space depth so it tracks the camera and DPR without
 * a second scene pass. Shadow/depth materials remain intact for room lighting.
 */
export class PlayerCutaway {
  // The cast shares this same view-space point. Never reuse it between viewports.
  readonly focus = new THREE.Vector3();
  private readonly rival = new THREE.Vector4(0, 0, 0, 0);
  private readonly seen = new WeakSet<THREE.Material>();

  update(camera: THREE.Camera, player: Pick<PlayerState, 'x' | 'z'>, enemies: readonly EnemyEntity[]) {
    // Transform each focus once per frame. An audible cue on its own must
    // never open a hole for an actor outside the player's visibility.
    this.focus.set(player.x, .9, player.z).applyMatrix4(camera.matrixWorldInverse);
    this.rival.w = 0;
    for (const e of enemies) {
      if (!e.visibleToPlayer || e.hp <= 0 || getEnemy(e.defId).tier !== 'boss') continue;
      this.rival.set(e.x, 1, e.z, 1).applyMatrix4(camera.matrixWorldInverse);
      this.rival.w = .56 + e.radius * .67;
      break;
    }
  }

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
        material.customProgramCacheKey = () => key + '/cutaway-v2';
        material.onBeforeCompile = (shader, renderer) => {
          previous.call(material, shader, renderer);
          shader.uniforms.playerFocus = { value: this.focus };
          shader.uniforms.rivalFocus = { value: this.rival };
          shader.vertexShader =
            'varying vec3 coverPoint;\n' +
            shader.vertexShader.replace(
              '#include <project_vertex>',
              '#include <project_vertex>\ncoverPoint=mvPosition.xyz;'
            );
          shader.fragmentShader =
            `varying vec3 coverPoint;
            uniform vec3 playerFocus;
            uniform vec4 rivalFocus;
            float openView(vec3 focus, float radius) {
              if (coverPoint.z <= focus.z + .16) return 0.;
              vec2 d = coverPoint.xy * focus.z / min(-.01,coverPoint.z) - focus.xy;
              return 1. - smoothstep(radius, radius + .77, length(d));
            }
            ` +
            shader.fragmentShader.replace(
              '#include <clipping_planes_fragment>',
              `
              #include <clipping_planes_fragment>
              float cutout = openView(playerFocus, .95);
              if (rivalFocus.w > 0.) cutout = max(cutout, openView(rivalFocus.xyz, rivalFocus.w));
              if (cutout > 0.) {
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
