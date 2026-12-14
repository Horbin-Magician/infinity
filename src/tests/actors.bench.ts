import { readFileSync } from 'node:fs';
import { bench } from 'vitest';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshRegistry } from '@/render/MeshRegistry';
import { ImportedActor } from '@/render/models/ImportedActor';
import { disposeModel } from '@/render/models/materials';

const bytes = readFileSync(new URL('../../public/assets/models/traveller.glb', import.meta.url));
const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
const template = { scene, animations, height: 1.78, rotationY: Math.PI / 2 };

bench('create and release the loading placeholder', () => {
  const registry = new MeshRegistry();
  disposeModel(registry.createPlayerMesh());
  registry.dispose();
});

bench('create a traveller, switch slots and release the rig', () => {
  const actor = new ImportedActor(template, 'player');
  actor.setWeapon('fire_axe');
  actor.setWeapon('pistol_9mm');
  actor.dispose();
  disposeModel(actor.model);
});
