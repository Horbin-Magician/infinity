import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { EnemyEntity, PlayerState } from '@/core/types';
import type { InteractableKind } from '@/data/schemas';
import { animateEnemyMesh, buildProceduralEnemyMesh } from './models/enemies';
import { animateGodSpaceDiorama, buildGodSpaceDiorama } from './models/godSpace';
import {
  buildInteractableMesh,
  createEnemyProjectileMesh,
  createFlareMesh,
  createGrenadeMesh,
} from './models/interactables';
import {
  animatePlayerMesh,
  attachPlayerGameplayAttachments,
  buildProceduralPlayerParts,
} from './models/player';
import { setActiveWeaponModel } from './models/weapons';

interface ModelManifestEntry {
  url: string;
  scale?: number;
  rotationY?: number;
  enabled?: boolean;
}

interface ModelManifest {
  version: number;
  models: Record<string, ModelManifestEntry>;
}

/**
 * Stylized procedural 3D mesh builders keyed by visualKey, paired with an automatic
 * GLTFLoader hot-swap pipeline driven by /assets/models/manifest.json.
 * Dropping a .glb file and flipping enabled: true replaces the procedural mesh with zero GameCore changes.
 */
export class MeshRegistry {
  private readonly loader = new GLTFLoader();
  private manifestPromise: Promise<ModelManifest | null> | null = null;
  private loadedTemplates = new Map<string, THREE.Object3D>();
  private loadingKeys = new Set<string>();

  preloadManifest(): void {
    if (typeof window === 'undefined' || this.manifestPromise) return;
    this.manifestPromise = fetch('/assets/models/manifest.json')
      .then((res) => (res.ok ? (res.json() as Promise<ModelManifest>) : null))
      .then((manifest) => {
        if (!manifest?.models) return null;
        for (const [key, entry] of Object.entries(manifest.models)) {
          if (entry.enabled && entry.url) {
            this.loadGlbTemplate(key, entry);
          }
        }
        return manifest;
      })
      .catch(() => null);
  }

  private loadGlbTemplate(visualKey: string, entry: ModelManifestEntry): void {
    if (this.loadedTemplates.has(visualKey) || this.loadingKeys.has(visualKey)) return;
    this.loadingKeys.add(visualKey);
    this.loader.load(
      entry.url,
      (gltf) => {
        const scene = gltf.scene;
        const s = entry.scale ?? 1.0;
        scene.scale.setScalar(s);
        scene.rotation.y = entry.rotationY ?? 0;
        scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        this.loadedTemplates.set(visualKey, scene);
        this.loadingKeys.delete(visualKey);
      },
      undefined,
      () => {
        this.loadingKeys.delete(visualKey);
      }
    );
  }

  private tryAttachGlb(group: THREE.Group, visualKey: string): boolean {
    const template = this.loadedTemplates.get(visualKey);
    if (!template) return false;
    const clone = template.clone(true);
    clone.name = `glb_${visualKey}`;
    group.add(clone);
    return true;
  }

  createPlayerMesh(): THREE.Group {
    const group = new THREE.Group();
    const hasGlb = this.tryAttachGlb(group, 'player');
    if (!hasGlb) {
      buildProceduralPlayerParts(group);
    }
    attachPlayerGameplayAttachments(group);
    return group;
  }

  syncPlayerWeaponVisual(playerGroup: THREE.Group, weaponId: string): void {
    setActiveWeaponModel(playerGroup, weaponId);
  }

  animatePlayer(playerGroup: THREE.Group, player: PlayerState | null, elapsed: number): void {
    animatePlayerMesh(playerGroup, player, elapsed);
  }

  createEnemyMesh(visualKey: string): THREE.Group {
    const group = new THREE.Group();

    const hasGlb = this.tryAttachGlb(group, visualKey);
    if (!hasGlb) {
      buildProceduralEnemyMesh(group, visualKey);
    }

    // Floating mini health bar background (shown only when damaged)
    const hpPivot = new THREE.Group();
    hpPivot.position.set(0, visualKey === 'enemy_tyrant' || visualKey === 'enemy_bride' ? 2.65 : 1.95, 0);
    hpPivot.name = 'hp_bg';
    hpPivot.visible = false;

    const hpFrame = new THREE.Mesh(
      new THREE.PlaneGeometry(1.02, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x090d14, side: THREE.DoubleSide })
    );
    hpFrame.rotation.x = -Math.PI / 4;
    hpPivot.add(hpFrame);

    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.94, 0.085),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    hpFill.position.set(0, 0, 0.01);
    hpFill.name = 'hp_fill';
    hpFrame.add(hpFill);

    group.add(hpPivot);

    return group;
  }

  animateEnemy(enemyGroup: THREE.Group, enemy: EnemyEntity, elapsed: number): void {
    animateEnemyMesh(enemyGroup, enemy, elapsed);
  }

  createInteractableMesh(kind: InteractableKind, dungeonId?: string): THREE.Group {
    return buildInteractableMesh(kind, dungeonId);
  }

  createEnemyProjectileMesh(reflected: boolean): THREE.Group {
    return createEnemyProjectileMesh(reflected);
  }

  createGrenadeMesh(): THREE.Group {
    return createGrenadeMesh();
  }

  createFlareMesh(lightRadius: number): THREE.Group {
    return createFlareMesh(lightRadius);
  }

  /**
   * Builds the iconic Main God's Space 3D diorama:
   * A vast dark void plaza dominated by the levitating luminous Main God Light Sphere.
   */
  createGodSpaceDiorama(): THREE.Group {
    const hubPlayer = this.createPlayerMesh();
    return buildGodSpaceDiorama(hubPlayer);
  }

  animateGodSpace(diorama: THREE.Group, elapsed: number, dt: number): void {
    animateGodSpaceDiorama(diorama, elapsed, dt);
  }
}
