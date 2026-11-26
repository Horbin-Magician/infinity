import * as THREE from 'three';
import type { GameWorld } from '@/core/GameWorld';
import { getEnemy, type DungeonDef } from '@/data/index';
import { FogOfWarPass } from './FogOfWarPass';
import { MeshRegistry } from './MeshRegistry';
import { VFXManager } from './VFXManager';

export class ThreeViewport {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly hubScene = new THREE.Scene();
  private readonly dungeonScene = new THREE.Scene();
  private readonly registry = new MeshRegistry();
  private readonly vfx = new VFXManager();
  private readonly hubVfx = new VFXManager();

  private readonly raycaster = new THREE.Raycaster();
  private readonly aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.0);
  private readonly aimNdc = new THREE.Vector2(0, 0);
  private readonly aimHitVec = new THREE.Vector3();

  private hubDiorama: THREE.Group;
  private builtDungeonId: string | null = null;
  private dungeonRoot: THREE.Group | null = null;
  private fogPass: FogOfWarPass | null = null;

  private playerMesh: THREE.Group | null = null;
  private flashlight: THREE.SpotLight | null = null;
  private flashlightTarget = new THREE.Object3D();
  private playerCloseLight: THREE.PointLight | null = null;
  private ambientLight: THREE.AmbientLight | null = null;

  private enemyMeshes = new Map<string, THREE.Group>();
  private interactableMeshes = new Map<string, THREE.Group>();
  private grenadeMeshes = new Map<string, THREE.Mesh>();
  private flareMeshes = new Map<string, THREE.Group>();
  private flickeringLights: Array<{ light: THREE.PointLight; baseIntensity: number; phase: number }> = [];

  private shakeMagnitude = 0;
  private elapsed = 0;
  private resizeObserver: ResizeObserver;
  private pillarUnsub: (() => void) | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.5, 140);
    this.renderer.setSize(w, h);

    // Setup Hub Scene (Main God's Space)
    this.hubScene.background = new THREE.Color(0x04070d);
    this.hubScene.fog = new THREE.FogExp2(0x04070d, 0.025);
    this.hubDiorama = this.registry.createGodSpaceDiorama();
    this.hubScene.add(this.hubDiorama);
    this.hubScene.add(this.hubVfx.root);

    this.vfx.setShakeCallback((amt) => {
      this.shakeMagnitude = Math.min(0.65, Math.max(this.shakeMagnitude, amt));
    });

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  bindWorld(world: GameWorld): void {
    this.vfx.bindEvents(world.events);
    this.pillarUnsub?.();
    this.pillarUnsub = world.events.on('god_pillar', (e) => {
      if (e.kind === 'repair') {
        this.hubVfx.spawnGodLightPillar(0, 3.2, 0xe0f2fe, 1.8);
      } else if (world.player) {
        this.vfx.spawnGodLightPillar(world.player.x, world.player.z, 0xfef08a, 1.5);
      }
    });
  }

  setPointerScreenPosition(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.aimNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.aimNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  computeAimWorldPoint(): { x: number; z: number } | null {
    this.raycaster.setFromCamera(this.aimNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.aimPlane, this.aimHitVec);
    if (!hit) return null;
    return { x: hit.x, z: hit.z };
  }

  render(world: GameWorld, rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    if (world.phase === 'dungeon' && world.dungeon && world.nav && world.player) {
      if (this.builtDungeonId !== world.dungeon.id || !this.dungeonRoot) {
        this.buildDungeonScene(world.dungeon, world);
      }
      this.syncDungeonScene(world, dt);
      this.renderer.render(this.dungeonScene, this.camera);
    } else {
      this.renderHubScene(dt);
      this.renderer.render(this.hubScene, this.camera);
    }
  }

  private renderHubScene(dt: number): void {
    this.hubVfx.update(dt);

    const sphereCore = this.hubDiorama.getObjectByName('god_sphere_core');
    const sphereHalo = this.hubDiorama.getObjectByName('god_sphere_halo');
    const ring1 = this.hubDiorama.getObjectByName('god_ring_1');
    const ring2 = this.hubDiorama.getObjectByName('god_ring_2');

    const pulse = 1 + Math.sin(this.elapsed * 1.8) * 0.03;
    if (sphereCore) {
      sphereCore.position.y = 5.2 + Math.sin(this.elapsed * 1.2) * 0.16;
      sphereCore.scale.setScalar(pulse);
    }
    if (sphereHalo) {
      sphereHalo.position.y = 5.2 + Math.sin(this.elapsed * 1.2) * 0.16;
      sphereHalo.scale.setScalar(1 + Math.sin(this.elapsed * 1.8 + 0.6) * 0.06);
    }
    if (ring1) {
      ring1.rotation.z = this.elapsed * 0.25;
      ring1.rotation.x = Math.PI / 2.2 + Math.sin(this.elapsed * 0.5) * 0.15;
    }
    if (ring2) {
      ring2.rotation.y = -this.elapsed * 0.32;
      ring2.rotation.z = this.elapsed * 0.18;
    }

    // Gentle orbital camera framing the Main God Sphere slightly left-center
    const camAngle = Math.sin(this.elapsed * 0.16) * 0.28;
    this.camera.position.set(Math.sin(camAngle) * 13.5, 6.4, Math.cos(camAngle) * 13.5);
    this.camera.lookAt(0, 3.6, 0);
  }

  private buildDungeonScene(def: DungeonDef, world: GameWorld): void {
    this.clearDungeonScene();
    this.builtDungeonId = def.id;

    this.dungeonScene.background = new THREE.Color(def.theme.fogColor);
    this.dungeonScene.fog = new THREE.FogExp2(def.theme.fogColor, 0.022);

    const root = new THREE.Group();
    this.dungeonRoot = root;
    this.dungeonScene.add(root);
    this.dungeonScene.add(this.vfx.root);

    const nav = world.nav!;
    const worldW = nav.width * nav.tileSize;
    const worldH = nav.height * nav.tileSize;

    // 1. Procedural tiled floor texture
    const floorTex = createFloorTexture(def.theme.floorPrimary, def.theme.floorAccent);
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(nav.width / 2, nav.height / 2);

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(worldW, worldH),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.82,
        metalness: 0.2,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(worldW / 2, 0, worldH / 2);
    floorMesh.receiveShadow = true;
    root.add(floorMesh);

    // 2. InstancedMesh for Walls, Viral zones, Extraction tiles
    const wallPositions: Array<{ x: number; z: number }> = [];
    const viralPositions: Array<{ x: number; z: number }> = [];
    const extractPositions: Array<{ x: number; z: number }> = [];

    for (let gz = 0; gz < nav.height; gz++) {
      for (let gx = 0; gx < nav.width; gx++) {
        const tile = nav.getTile(gx, gz);
        const pos = nav.gridToWorldCenter(gx, gz);
        if (tile === 'wall') wallPositions.push(pos);
        else if (tile === 'viral') viralPositions.push(pos);
        else if (tile === 'extraction') extractPositions.push(pos);
      }
    }

    const wallHeight = 2.4;
    const wallGeo = new THREE.BoxGeometry(nav.tileSize, wallHeight, nav.tileSize);
    const wallMat = new THREE.MeshStandardMaterial({
      color: def.theme.wallColor,
      roughness: 0.72,
      metalness: 0.25,
    });
    const wallInst = new THREE.InstancedMesh(wallGeo, wallMat, Math.max(1, wallPositions.length));
    wallInst.castShadow = true;
    wallInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    wallPositions.forEach((p, idx) => {
      dummy.position.set(p.x, wallHeight / 2, p.z);
      dummy.updateMatrix();
      wallInst.setMatrixAt(idx, dummy.matrix);
    });
    wallInst.instanceMatrix.needsUpdate = true;
    root.add(wallInst);

    if (viralPositions.length > 0) {
      const vGeo = new THREE.PlaneGeometry(nav.tileSize * 0.96, nav.tileSize * 0.96);
      const vMat = new THREE.MeshBasicMaterial({
        color: def.id === 'abyss_hive' ? 0x22c55e : 0x10b981,
        transparent: true,
        opacity: 0.26,
      });
      const vInst = new THREE.InstancedMesh(vGeo, vMat, viralPositions.length);
      viralPositions.forEach((p, idx) => {
        dummy.position.set(p.x, 0.03, p.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        vInst.setMatrixAt(idx, dummy.matrix);
      });
      vInst.instanceMatrix.needsUpdate = true;
      root.add(vInst);
    }

    if (extractPositions.length > 0) {
      const eGeo = new THREE.PlaneGeometry(nav.tileSize * 0.95, nav.tileSize * 0.95);
      const eMat = new THREE.MeshBasicMaterial({
        color: def.theme.accentLightColor,
        transparent: true,
        opacity: 0.2,
      });
      const eInst = new THREE.InstancedMesh(eGeo, eMat, extractPositions.length);
      extractPositions.forEach((p, idx) => {
        dummy.position.set(p.x, 0.03, p.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        eInst.setMatrixAt(idx, dummy.matrix);
      });
      eInst.instanceMatrix.needsUpdate = true;
      root.add(eInst);
    }

    // 3. Ambient & room point lights
    this.ambientLight = new THREE.AmbientLight(def.theme.ambientColor, def.theme.ambientIntensity);
    root.add(this.ambientLight);

    this.flickeringLights = [];
    for (const al of def.ambientLights) {
      const pos = nav.gridToWorldCenter(al.gridX, al.gridZ);
      const light = new THREE.PointLight(al.color, al.intensity, al.distance, 1.6);
      light.position.set(pos.x, 2.2, pos.z);
      root.add(light);
      if (al.flicker) {
        this.flickeringLights.push({
          light,
          baseIntensity: al.intensity,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    // 4. Player mesh & Tactical Flashlight SpotLight
    this.playerMesh = this.registry.createPlayerMesh();
    root.add(this.playerMesh);

    this.flashlight = new THREE.SpotLight(0xe0f2fe, 22, 18, (35 * Math.PI) / 180, 0.45, 1.35);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(512, 512);
    this.flashlight.shadow.camera.near = 0.5;
    this.flashlight.shadow.camera.far = 20;
    this.flashlight.target = this.flashlightTarget;
    root.add(this.flashlight);
    root.add(this.flashlightTarget);

    this.playerCloseLight = new THREE.PointLight(0x93c5fd, 2.2, 5.2, 1.5);
    root.add(this.playerCloseLight);

    // 5. Fog of War overlay pass
    this.fogPass = new FogOfWarPass(nav);
    root.add(this.fogPass.mesh);

    // 6. Interactable meshes
    for (const item of world.interactables) {
      const mesh = this.registry.createInteractableMesh(item.kind);
      mesh.position.set(item.x, 0, item.z);
      root.add(mesh);
      this.interactableMeshes.set(item.id, mesh);
    }

    // Snap camera immediately to player spawn
    const p = world.player!;
    this.camera.position.set(p.x, 14.5, p.z + 10.5);
    this.camera.lookAt(p.x, 0.5, p.z);
  }

  private syncDungeonScene(world: GameWorld, rawDt: number): void {
    const player = world.player!;
    const nav = world.nav!;
    const def = world.dungeon!;

    const redCandleDark = world.rules?.redCandle.phase === 'active';
    const geneActive = player.geneActiveTimer > 0;

    // Update ambient mood for Red Candle / Gene Lock
    if (this.ambientLight) {
      this.ambientLight.intensity = redCandleDark
        ? 0.06
        : geneActive
          ? def.theme.ambientIntensity * 1.4
          : def.theme.ambientIntensity;
    }

    for (const fl of this.flickeringLights) {
      const flicker = 0.72 + 0.28 * Math.sin(this.elapsed * 9 + fl.phase);
      fl.light.intensity = redCandleDark ? fl.baseIntensity * 0.08 : fl.baseIntensity * flicker;
    }

    // Sync Player Mesh & Flashlight
    if (this.playerMesh) {
      this.playerMesh.position.set(player.x, 0, player.z);
      this.playerMesh.rotation.y = -player.facingAngle;

      // Blood mist visual transparency during dash
      const isMist = player.dashTimer > 0 && player.dashKind === 'blood_mist';
      this.playerMesh.scale.setScalar(isMist ? 0.85 : 1.0);

      const visor = this.playerMesh.getObjectByName('player_visor') as THREE.Mesh | undefined;
      if (visor) {
        const mat = visor.material as THREE.MeshStandardMaterial;
        mat.emissive.setHex(geneActive ? 0xfacc15 : isMist ? 0xef4444 : 0x38bdf8);
      }
    }

    if (this.flashlight && this.playerCloseLight) {
      this.flashlight.position.set(player.x, 1.35, player.z);
      this.flashlightTarget.position.set(
        player.x + Math.cos(player.facingAngle) * 8,
        0.5,
        player.z + Math.sin(player.facingAngle) * 8
      );
      this.flashlight.intensity = redCandleDark ? 4.5 : geneActive ? 28 : 22;
      this.flashlight.color.setHex(geneActive ? 0xfef08a : 0xe0f2fe);
      this.playerCloseLight.position.set(player.x, 1.6, player.z);
      this.playerCloseLight.intensity = redCandleDark ? 0.6 : 2.2;
    }

    // Update Fog of War mask
    this.fogPass?.update(nav, player, world.flares, redCandleDark);

    // Sync Enemies
    const activeEnemyIds = new Set<string>();
    for (const enemy of world.enemies) {
      activeEnemyIds.add(enemy.id);
      let mesh = this.enemyMeshes.get(enemy.id);
      if (!mesh && this.dungeonRoot) {
        const eDef = getEnemy(enemy.defId);
        mesh = this.registry.createEnemyMesh(eDef.visualKey);
        this.dungeonRoot.add(mesh);
        this.enemyMeshes.set(enemy.id, mesh);
      }
      if (!mesh) continue;

      mesh.visible = enemy.visibleToPlayer;
      mesh.position.set(enemy.x, 0, enemy.z);
      mesh.rotation.y = -enemy.facingAngle;

      // Subtle bobbing/windup cue
      if (enemy.state === 'windup') {
        mesh.scale.setScalar(1.08);
      } else if (enemy.stunTimer > 0) {
        mesh.scale.set(0.95, 1.04, 0.95);
      } else {
        mesh.scale.setScalar(1.0);
      }

      // Floating mini HP bar when damaged or Boss
      const hpBg = mesh.getObjectByName('hp_bg');
      if (hpBg) {
        const showBar = enemy.hp < enemy.maxHp || enemy.hitFlashTimer > 0;
        hpBg.visible = showBar;
        const fill = hpBg.getObjectByName('hp_fill');
        if (fill) {
          const pct = Math.max(0.01, enemy.hp / enemy.maxHp);
          fill.scale.x = pct;
          fill.position.x = -(1 - pct) * 0.45;
        }
      }
    }
    for (const [id, mesh] of this.enemyMeshes) {
      if (!activeEnemyIds.has(id)) {
        this.dungeonRoot?.remove(mesh);
        this.enemyMeshes.delete(id);
      }
    }

    // Sync Interactables (status LEDs, spinning coins/vials, completed state)
    for (const item of world.interactables) {
      const mesh = this.interactableMeshes.get(item.id);
      if (!mesh) continue;
      const spin = mesh.getObjectByName('spin_target');
      if (spin) {
        spin.rotation.y = this.elapsed * 2.2;
        spin.visible = !item.completed;
      }
      const beacon = mesh.getObjectByName('status_beacon') as THREE.Mesh | undefined;
      if (beacon) {
        const mat = beacon.material as THREE.MeshStandardMaterial;
        if (item.kind === 'generator') {
          mat.color.setHex(item.completed ? 0x22c55e : 0xef4444);
          mat.emissive.setHex(item.completed ? 0x22c55e : 0xef4444);
        } else if (item.kind === 'extraction') {
          const ready = world.quest?.mainReadyToExtract ?? false;
          const active = world.quest?.extractionActive ?? false;
          const hex = active ? 0xfacc15 : ready ? 0x22c55e : 0x38bdf8;
          mat.color.setHex(hex);
          mat.emissive.setHex(hex);
        } else if (item.completed) {
          mat.emissiveIntensity = 0.2;
        }
      }
      if (
        item.completed &&
        (item.kind === 'copper_coin' || item.kind === 'clue_letter')
      ) {
        mesh.visible = false;
      }
    }

    // Sync Grenades
    const activeGrenadeIds = new Set<string>();
    for (const g of world.grenades) {
      activeGrenadeIds.add(g.id);
      let mesh = this.grenadeMeshes.get(g.id);
      if (!mesh && this.dungeonRoot) {
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 10, 10),
          new THREE.MeshStandardMaterial({
            color: 0xf97316,
            emissive: 0xef4444,
            emissiveIntensity: 3,
          })
        );
        this.dungeonRoot.add(mesh);
        this.grenadeMeshes.set(g.id, mesh);
      }
      if (mesh) {
        const arc = Math.sin(Math.min(1, 1 - g.fuseTimer / g.maxFuse) * Math.PI) * 1.4;
        mesh.position.set(g.x, 0.25 + arc, g.z);
      }
    }
    for (const [id, mesh] of this.grenadeMeshes) {
      if (!activeGrenadeIds.has(id)) {
        this.dungeonRoot?.remove(mesh);
        this.grenadeMeshes.delete(id);
      }
    }

    // Sync Flares
    const activeFlareIds = new Set<string>();
    for (const f of world.flares) {
      activeFlareIds.add(f.id);
      let group = this.flareMeshes.get(f.id);
      if (!group && this.dungeonRoot) {
        group = new THREE.Group();
        const stick = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 0.36, 8),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        stick.rotation.z = Math.PI / 2;
        stick.position.y = 0.1;
        group.add(stick);
        const light = new THREE.PointLight(0xfef08a, 9, f.radius * 1.8, 1.4);
        light.position.y = 0.9;
        group.add(light);
        this.dungeonRoot.add(group);
        this.flareMeshes.set(f.id, group);
      }
      if (group) {
        group.position.set(f.x, 0, f.z);
      }
    }
    for (const [id, group] of this.flareMeshes) {
      if (!activeFlareIds.has(id)) {
        this.dungeonRoot?.remove(group);
        this.flareMeshes.delete(id);
      }
    }

    // Update VFX
    this.vfx.update(rawDt * world.worldTimeScale);

    // Smooth camera follow with subtle look-ahead & screen shake
    const lookAheadX = Math.cos(player.facingAngle) * 1.65;
    const lookAheadZ = Math.sin(player.facingAngle) * 1.65;
    const desiredX = player.x + lookAheadX;
    const desiredZ = player.z + 9.8 + lookAheadZ * 0.7;
    const lerpFactor = Math.min(1, rawDt * 7.5);

    this.shakeMagnitude = Math.max(0, this.shakeMagnitude - rawDt * 2.2);
    const shakeX = (Math.random() - 0.5) * this.shakeMagnitude;
    const shakeZ = (Math.random() - 0.5) * this.shakeMagnitude;

    this.camera.position.x += (desiredX - this.camera.position.x) * lerpFactor + shakeX;
    this.camera.position.y += (14.2 - this.camera.position.y) * lerpFactor;
    this.camera.position.z += (desiredZ - this.camera.position.z) * lerpFactor + shakeZ;
    this.camera.lookAt(
      player.x + lookAheadX * 0.45,
      0.4,
      player.z + lookAheadZ * 0.45
    );
  }

  private clearDungeonScene(): void {
    this.vfx.clear();
    if (this.fogPass) {
      this.fogPass.dispose();
      this.fogPass = null;
    }
    if (this.dungeonRoot) {
      this.dungeonScene.remove(this.dungeonRoot);
      this.dungeonRoot = null;
    }
    this.enemyMeshes.clear();
    this.interactableMeshes.clear();
    this.grenadeMeshes.clear();
    this.flareMeshes.clear();
    this.flickeringLights = [];
    this.playerMesh = null;
    this.flashlight = null;
    this.playerCloseLight = null;
    this.builtDungeonId = null;
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  dispose(): void {
    this.pillarUnsub?.();
    this.resizeObserver.disconnect();
    this.clearDungeonScene();
    this.vfx.dispose();
    this.hubVfx.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

function createFloorTexture(primary: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 126, 126);
    ctx.strokeRect(64, 0, 0, 128);
    ctx.strokeRect(0, 64, 128, 0);
    // Subtle bolts/details
    ctx.fillStyle = accent;
    for (const [bx, by] of [
      [10, 10],
      [118, 10],
      [10, 118],
      [118, 118],
    ]) {
      ctx.fillRect(bx! - 2, by! - 2, 4, 4);
    }
  }
  return new THREE.CanvasTexture(canvas);
}
