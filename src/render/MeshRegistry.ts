import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { EnemyEntity, PlayerState } from '@/core/types';
import { animateEnemyMesh, buildProceduralEnemyMesh } from './models/enemies';
import { animatePlayerMesh, attachPlayerGameplayAttachments, buildProceduralPlayerParts } from './models/player';
import { ContactShadows, addPlayerEffects } from './models/characterEffects';
import { actorBody, ImportedActor, type ActorTemplate } from './models/ImportedActor';
import { disposeModel } from './models/materials';
import type { WeaponMount } from './models/weapons';

interface ModelEntry {
  url: string;
  height: number;
  rotationY: number;
  enabled: boolean;
}
type Catalog = Record<string, ModelEntry>;

async function loadCatalog(): Promise<Catalog> {
  const res = await fetch('/assets/models/manifest.json');
  if (!res.ok) throw new Error(`Model manifest: ${res.status}`);
  const { models } = await res.json() as { models: Catalog };
  if (import.meta.env.MODE === 'review' && window.location.pathname.startsWith('/review/')) {
    const query = new URLSearchParams(window.location.search);
    const candidate = query.get('candidate');
    const player = models.player;
    if (player && candidate === 'hd') player.url = '/.model-build/traveller/traveller.glb';
    if (player && candidate === 'lite') player.url = '/.model-build/traveller-lite/traveller.glb';
    if (query.get('cast') === 'stage') {
      const only = query.get('only');
      for (const [key, entry] of Object.entries(models)) {
        if (key.startsWith('enemy_') && (!only || key === `enemy_${only}`))
          entry.url = `/.model-build/cast/${key}.glb`;
      }
    }
  }
  return models;
}

/** Owns shared templates for the lifetime of one viewport, including late downloads. */
export class MeshRegistry {
  private readonly loader = new GLTFLoader();
  private readonly requests = new Map<string, Promise<void>>();
  private readonly templates = new Map<string, ActorTemplate>();
  private readonly pending = new Map<THREE.Group, string>();
  private catalog?: Promise<Catalog>;
  private contactShadows?: ContactShadows;
  private disposed = false;
  readonly errors: string[] = [];

  constructor(private readonly invalidate?: () => void) {}

  async preload(keys: Iterable<string>): Promise<void> {
    if (this.disposed || typeof window === 'undefined') return;
    this.catalog ??= loadCatalog().catch(error => {
      this.errors.push(String(error));
      return {};
    });
    const models = await this.catalog;
    if (this.disposed) return;
    const loading = [];
    for (const key of new Set(keys)) {
      const entry = models[key];
      if (!entry?.enabled) continue;
      let request = this.requests.get(key);
      if (!request) {
        request = this.load(key, entry);
        this.requests.set(key, request);
      }
      loading.push(request);
    }
    await Promise.all(loading);
  }

  private async load(key: string, entry: ModelEntry): Promise<void> {
    let template: ActorTemplate | undefined;
    try {
      const { scene, animations } = await this.loader.loadAsync(entry.url);
      if (this.disposed) return disposeModel(scene, 'template');
      template = { scene, animations, height: entry.height, rotationY: entry.rotationY };
      actorBody(scene, key);
      for (const [group, waiting] of this.pending) {
        if (waiting === key) this.attach(group, key, template);
      }
      this.templates.set(key, template);
    } catch (error) {
      if (template) disposeModel(template.scene, 'template');
      if (this.disposed) return;
      this.errors.push(`${key}: ${String(error)}`);
      console.warn(`Model ${key} unavailable; retaining fallback`, error);
    }
    this.invalidate?.();
  }

  private attach(group: THREE.Group, key: string, template: ActorTemplate): void {
    const actor = new ImportedActor(template, key, group.userData.weaponId);
    if (this.pending.delete(group)) {
      // A pending gameplay warning belongs to the encounter, not the placeholder.
      const tell = group.getObjectByName('windup');
      tell?.removeFromParent();
      delete group.userData.releaseModel;
      disposeModel(group);
      group.clear();
      delete group.userData.playerRig;
      delete group.userData.enemyAnim;
      if (tell) group.add(tell);
    }
    group.userData.importedActor = actor;
    group.userData.releaseModel = () => actor.dispose();
    group.add(actor.root);
    this.contactShadows ??= new ContactShadows();
    this.contactShadows.add(group, key === 'enemy_tyrant' ? 0.85 : key === 'enemy_bride' ? .78 : .48);
    if (actor.ink) {
      if (!group.userData.showcase) {
        group.userData.indicators = attachPlayerGameplayAttachments(group);
        group.userData.updateEffects = addPlayerEffects(group);
      }
      const { reserveId } = group.userData;
      if (reserveId) actor.ink.gear.mount.prepare(reserveId);
    }
  }

  private create(key: string, showcase = false, weaponId?: string): THREE.Group {
    const group = new THREE.Group();
    if (showcase) group.userData.showcase = true;
    if (weaponId) group.userData.weaponId = weaponId;
    const template = this.templates.get(key);
    if (template) this.attach(group, key, template);
    else {
      if (key === 'player') {
        buildProceduralPlayerParts(group, weaponId);
        if (!showcase) group.userData.indicators = attachPlayerGameplayAttachments(group);
      } else buildProceduralEnemyMesh(group, key);
      this.pending.set(group, key);
      group.userData.releaseModel = () => this.pending.delete(group);
      if (!this.requests.has(key)) void this.preload([key]);
    }
    return group;
  }

  createPlayerMesh(mode: 'field' | 'showcase' = 'field', weaponId = 'pistol_9mm'): THREE.Group {
    return this.create('player', mode === 'showcase', weaponId);
  }

  createEnemyMesh(visualKey: string): THREE.Group {
    return this.create(visualKey);
  }

  syncPlayerWeaponVisual(group: THREE.Group, weaponId: string, reserveId?: string): void {
    if (group.userData.weaponId === weaponId && group.userData.reserveId === reserveId) return;
    group.userData.reserveId = reserveId;
    group.userData.weaponId = weaponId;
    const actor = group.userData.importedActor as ImportedActor | undefined;
    if (actor?.ink) {
      actor.setWeapon(weaponId);
      if (reserveId) actor.ink.gear.mount.prepare(reserveId);
    } else {
      const mount: WeaponMount = group.userData.playerRig.mount;
      mount.select(weaponId);
      if (reserveId) mount.prepare(reserveId);
    }
  }

  animatePlayer(group: THREE.Group, player: PlayerState | null, elapsed: number, dt = 1 / 60): void {
    const actor = group.userData.importedActor as ImportedActor | undefined;
    if (actor) {
      actor.updatePlayer(player, dt);
      group.userData.updateEffects?.(player, elapsed);
    } else animatePlayerMesh(group, player, elapsed);
  }

  animateEnemy(group: THREE.Group, enemy: EnemyEntity, elapsed: number, dt = 1 / 60): void {
    const actor = group.userData.importedActor as ImportedActor | undefined;
    if (actor) actor.updateEnemy(enemy, dt);
    else animateEnemyMesh(group, enemy, elapsed);
  }

  dispose(): void {
    this.disposed = true;
    this.pending.clear();
    this.requests.clear();
    this.contactShadows?.dispose();
    this.contactShadows = undefined;
    for (const { scene } of this.templates.values()) disposeModel(scene, 'template');
    this.templates.clear();
  }
}
