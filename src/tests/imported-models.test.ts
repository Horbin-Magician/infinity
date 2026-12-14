import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

const manifest = JSON.parse(readFileSync(new URL('../../public/assets/models/manifest.json', import.meta.url), 'utf8'));
async function readActor(key: string): Promise<GLTF> {
  const file = readFileSync(new URL('../../public' + manifest.models[key].url, import.meta.url));
  return new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
}

it('ships complete local assets for every enabled manifest entry', async () => {
  for (const key of Object.keys(manifest.models)) {
    if (!manifest.models[key].enabled) continue;
    const template = await readActor(key);
    expect(template.animations.map(clip => clip.name)).toEqual(expect.arrayContaining(['Idle', 'Walk', 'Death', 'HitReact']));
    let skins = 0;
    template.scene.traverse(obj => {
      if (obj instanceof THREE.SkinnedMesh) {
        skins++;
        expect(obj.skeleton.bones.length).toBeGreaterThan(20);
      }
    });
    expect(skins).toBeGreaterThan(0);
  }
});
