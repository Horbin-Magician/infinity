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
import { ContactShadows, addPlayerEffects, updatePlayerEffects } from './models/characterEffects';
import { ImportedActor, type ActorTemplate } from './models/ImportedActor';
import { disposeModel } from './models/materials';
import { setActiveWeaponModel } from './models/weapons';

interface ModelManifestEntry {
  url: string;
  scale?: number;
  height?: number;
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
  private contactShadows?: ContactShadows;
  private manifestPromise: Promise<void> | null = null;
  private loadedTemplates = new Map<string, ActorTemplate>();
  private pending = new Map<THREE.Group, string>();
  readonly errors: string[] = [];
  private disposed = false;

  preloadManifest(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.manifestPromise) return this.manifestPromise;
    if (typeof window === 'undefined') return Promise.resolve();
    this.manifestPromise = fetch('/assets/models/manifest.json')
      .then(async (res) => {
        if (!res.ok) throw new Error(`Model manifest: ${res.status}`);
        const manifest = await res.json() as ModelManifest;
        if (this.disposed) return;
        // Review the staged model through the real game loader, without editing
        // the public manifest. No user-provided URL is passed to GLTFLoader.
        if (import.meta.env.MODE === 'review' && window.location.pathname.startsWith('/review/')) {
          const query = new URLSearchParams(window.location.search);
          const candidate = query.get('candidate');
          const player = manifest.models.player;
          if (player && candidate === 'hd') player.url = '/.model-build/traveller/traveller.glb';
          if (player && candidate === 'lite') player.url = '/.model-build/traveller-lite/traveller.glb';
          const cast = query.get('cast');
          const only = query.get('only');
          const old: Record<string, string> = {
            enemy_zombie: 'infected', enemy_tyrant: 'brute', enemy_rival: 'survivor',
          };
          for (const [key, entry] of Object.entries(manifest.models)) {
            if (!key.startsWith('enemy_')) continue;
            if (cast === 'stage' && (!only || key === `enemy_${only}`)) {
              entry.url = `/.model-build/cast/${key}.glb`;
            } else if (cast === 'legacy') {
              entry.enabled = !!old[key];
              if (entry.enabled) entry.url = `/art/legacy/${old[key]}.glb`;
            }
          }
        }
        await Promise.all(Object.entries(manifest.models).filter(([, e]) => e.enabled).map(async ([key, entry]) => {
          try {
            const gltf = await this.loader.loadAsync(entry.url);
            this.loadedTemplates.set(key, { scene: gltf.scene, animations: gltf.animations, ...entry });
            if (this.disposed) { this.dispose(); return; }
            for (const [group, waitingKey] of this.pending) {
              if (waitingKey === key) this.replaceVisual(group, key);
            }
          } catch (error) {
            this.errors.push(`${key}: ${String(error)}`);
            console.warn(`Model ${key} unavailable; retaining fallback`, error);
          }
        }));
      })
      .catch((error) => { this.errors.push(String(error)); });
    return this.manifestPromise;
  }

  private replaceVisual(group: THREE.Group, key: string): boolean {
    const template = this.loadedTemplates.get(key);
    if (!template) return false;
    // Prepare fully before replacing a working fallback.
    const actor = new ImportedActor(template, key);
    const hp = group.getObjectByName('hp_bg');
    const tell = group.getObjectByName('windup');
    if (hp) group.remove(hp);
    if (tell) group.remove(tell);
    // The registration cleanup is only called when the whole actor is released.
    delete group.userData.releaseModel;
    disposeModel(group);
    group.clear();
    delete group.userData.playerRig;
    delete group.userData.enemyAnim;
    group.userData.importedActor = actor;
    group.userData.releaseModel = () => { this.pending.delete(group); actor.dispose(); };
    group.add(actor.root);
    this.contactShadows ??= new ContactShadows();
    this.contactShadows.add(group, key === 'enemy_tyrant' ? 0.85 : key === 'enemy_bride' ? .78 : .48);
    if (hp) group.add(hp);
    if (tell) group.add(tell);
    if (key === 'player') {
      attachPlayerGameplayAttachments(group);
      addPlayerEffects(group);
      actor.setWeapon(group.userData.weaponId ?? 'pistol_9mm');
      // Both the hub and field have a placeholder scarf for the loading rig.
      group.userData.hasSkinnedScarf = !!actor.ink;
    }
    this.pending.delete(group);
    return true;
  }

  private register(group: THREE.Group, key: string): void {
    if (!this.replaceVisual(group, key)) {
      this.pending.set(group, key);
      group.userData.releaseModel = () => this.pending.delete(group);
    }
  }

  createPlayerMesh(): THREE.Group {
    const group = new THREE.Group();
    if (!this.loadedTemplates.has('player')) {
      buildProceduralPlayerParts(group);
      attachPlayerGameplayAttachments(group);
    }
    this.register(group, 'player');
    return group;
  }

  syncPlayerWeaponVisual(playerGroup: THREE.Group, weaponId: string): void {
    if (playerGroup.userData.weaponId === weaponId) return;
    playerGroup.userData.weaponId = weaponId;
    const actor = playerGroup.userData.importedActor as ImportedActor | undefined;
    if (actor) actor.setWeapon(weaponId);
    else setActiveWeaponModel(playerGroup, weaponId);
  }

  syncHubPassives(hero: THREE.Group, ids: readonly (string | null)[]): void {
    const actor = hero.userData.importedActor as ImportedActor | undefined;
    actor?.ink?.gear.passives(ids);
  }

  animatePlayer(playerGroup: THREE.Group, player: PlayerState | null, elapsed: number, dt = 1 / 60): void {
    const actor = playerGroup.userData.importedActor as ImportedActor | undefined;
    if (actor) { actor.updatePlayer(player, dt); updatePlayerEffects(playerGroup, player, elapsed); }
    else animatePlayerMesh(playerGroup, player, elapsed);
  }

  createEnemyMesh(visualKey: string): THREE.Group {
    const group = new THREE.Group();

    if (!this.loadedTemplates.has(visualKey)) buildProceduralEnemyMesh(group, visualKey);

    // Floating mini health bar background (shown only when damaged)
    const hpPivot = new THREE.Group();
    hpPivot.position.set(0, visualKey === 'enemy_tyrant' || visualKey === 'enemy_bride' ? 2.65 : visualKey === 'enemy_stalker' ? 1.03 : 1.95, 0);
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
    this.register(group, visualKey);

    return group;
  }

  animateEnemy(enemyGroup: THREE.Group, enemy: EnemyEntity, elapsed: number, dt = 1 / 60): void {
    const actor = enemyGroup.userData.importedActor as ImportedActor | undefined;
    if (actor) actor.updateEnemy(enemy, dt);
    else animateEnemyMesh(enemyGroup, enemy, elapsed);
  }

  dispose(): void {
    this.disposed = true;
    this.pending.clear();
    this.contactShadows?.dispose();
    this.contactShadows = undefined;
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    for (const template of this.loadedTemplates.values()) template.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      geometries.add(obj.geometry);
      for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        materials.add(material);
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => { t.dispose(); if (typeof t.image?.close === 'function') t.image.close(); });
    this.loadedTemplates.clear();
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

  createGodSpaceDiorama(): THREE.Group {
    const hubPlayer = this.createPlayerMesh();
    return buildGodSpaceDiorama(hubPlayer);
  }

  animateGodSpace(diorama: THREE.Group, elapsed: number, dt: number): void {
    animateGodSpaceDiorama(diorama, elapsed, dt);
  }
}
