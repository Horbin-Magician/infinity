import { weatherFloor } from './models/floorPatina';
import { StaticInstanceCulling } from './StaticInstanceCulling';
import { DashTrail } from './DashTrail';
import { FieldCamera } from './FieldCamera';
import { ActorDeath } from './models/ActorDeath';
import type { ImportedActor } from './models/ImportedActor';
import { buildExtractionLandmark } from './models/extractionLandmark';
import { buildRoomDressing } from './models/roomDressing';
import { buildArchitecture } from './models/architecture';
import * as THREE from 'three';
import { DASH_COOLDOWN, DASH_STAMINA_COST } from '@/core/systems/MovementSystem';
import type { GameWorld } from '@/core/GameWorld';
import { getEnemy, type DungeonDef } from '@/data/index';
import { DungeonAtmosphere, placeDoor } from './DungeonAtmosphere';
import { PlayerCutaway } from './PlayerCutaway';
import { FogOfWarPass } from './FogOfWarPass';
import { MeshRegistry } from './MeshRegistry';
import { createDungeonTextures, createProceduralEnvTarget, disposeModel } from './models/materials';
import { animateScarf, createScarf } from './models/scarf';
import { VFXManager } from './VFXManager';

export interface TravellerView {
  angle: number;
  close: boolean;
  slot: 0 | 1;
}

export class ThreeViewport {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly hubScene = new THREE.Scene();
  private readonly dungeonScene = new THREE.Scene();
  private readonly registry = new MeshRegistry();
  private readonly vfx = new VFXManager();
  private readonly hubVfx = new VFXManager();
  private readonly envMap: THREE.WebGLRenderTarget;

  private readonly fieldCamera = new FieldCamera();
  private readonly pointer = new THREE.Vector2();
  private hasPointer = false;
  private pointerDirty = false;
  private world: GameWorld | null = null;

  private hubDiorama: THREE.Group;
  private builtDungeon: DungeonDef | null = null;
  private dungeonRoot: THREE.Group | null = null;
  private trail: DashTrail | null = null;
  private culling: StaticInstanceCulling | null = null;
  private atmosphere: DungeonAtmosphere | null = null;
  private readonly cutaway = new PlayerCutaway();
  private reflections: THREE.Uniform<number> | null = null;
  private fogPass: FogOfWarPass | null = null;

  private playerMesh: THREE.Group | null = null;
  private scarf: THREE.Group | null = null;
  private frozenFrame = false;
  private flashlight: THREE.SpotLight | null = null;
  private flashlightTarget = new THREE.Object3D();
  private playerCloseLight: THREE.PointLight | null = null;
  private ambientLight: THREE.AmbientLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;

  private enemyMeshes = new Map<string, THREE.Group>();
  private enemyProjectileMeshes = new Map<string, THREE.Group>();
  private interactableMeshes = new Map<string, THREE.Group>();
  private grenadeMeshes = new Map<string, THREE.Group>();
  private flareMeshes = new Map<string, THREE.Group>();
  private flickeringLights: Array<{
    light: THREE.PointLight;
    baseIntensity: number;
    phase: number;
  }> = [];

  private hubElapsed = 0;
  private readonly coolFill = new THREE.Color(0x96ccca);
  private readonly warmFill = new THREE.Color(0xdfd6ca);
  private inspection = 0;
  private portrait = 0;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private gameplayElapsed = 0;
  private keyLight: THREE.DirectionalLight | null = null;
  private corpses: Array<{ mesh: THREE.Group; age: number; death: ActorDeath }> = [];
  private resizeObserver: ResizeObserver;
  private readonly actorEvents: Array<() => void> = [];

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.container.appendChild(this.renderer.domElement);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.5, 140);
    this.renderer.setSize(w, h);

    // Lightweight procedural PBR environment map so armor, brass, gold, and blades shine
    this.envMap = createProceduralEnvTarget(this.renderer);
    this.hubScene.environment = this.envMap.texture;
    this.hubScene.environmentIntensity = 0.85;
    this.dungeonScene.environment = this.envMap.texture;
    this.dungeonScene.environmentIntensity = 0.55;

    // Preload optional .glb asset manifest (gracefully falls back to procedural meshes)
    void this.registry.preloadManifest().then(() => {
      this.frozenFrame = false;
    });

    // Setup Hub Scene (Main God's Space)
    this.hubScene.background = new THREE.Color(0x04070d);
    this.hubScene.fog = new THREE.Fog(0x89a99e, 10, 38);
    this.hubDiorama = this.registry.createGodSpaceDiorama();
    this.hubScene.add(this.hubDiorama);
    this.hubScene.add(this.hubVfx.root);

    this.vfx.setShakeCallback((amt) => this.fieldCamera.impulse(amt));

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  bindWorld(world: GameWorld): void {
    this.world = world;
    this.vfx.bindEvents(world.events);
    this.actorEvents.splice(0).forEach(unsubscribe => unsubscribe());
    const ink = () => (this.playerMesh?.userData.importedActor as ImportedActor | undefined)?.ink;
    this.actorEvents.push(
      world.events.on('fire', () => ink()?.attack()),
      world.events.on('melee_swing', () => ink()?.attack()),
      world.events.on('parry', () => ink()?.gear.cue('parry')),
      world.events.on('flare_deployed', () => ink()?.gear.cue('cast')),
      world.events.on('seal_cast', () => ink()?.gear.cue('cast')),
      world.events.on('sonar_pulse', () => ink()?.gear.cue('watch')),
      world.events.on('interact', () => ink()?.gear.cue('reach')),
    );
    this.actorEvents.push(world.events.on('god_pillar', (e) => {
      if (e.kind === 'repair') {
        this.hubVfx.spawnGodLightPillar(0, 4.15, 0x85ddd6, 1.8);
      } else if (world.player) {
        this.vfx.spawnGodLightPillar(world.player.x, world.player.z, 0xfef08a, 1.5);
      }
    }));
  }

  setPointerScreenPosition(clientX: number, clientY: number): void {
    this.pointer.set(clientX, clientY);
    this.hasPointer = this.pointerDirty = true;
  }

  // Coalesce mouse events and remap the same CSS pixel after a viewport resize.
  private updatePointer(): void {
    if (!this.pointerDirty) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.fieldCamera.point(
      ((this.pointer.x - rect.left) / rect.width) * 2 - 1,
      1 - ((this.pointer.y - rect.top) / rect.height) * 2
    );
    this.pointerDirty = false;
  }

  computeAimWorldPoint(): { x: number; z: number } | null {
    const player = this.world?.player;
    if (!player) return null;
    if (!this.builtDungeon || this.world?.watchOpen) return { x: player.x, z: player.z };
    this.updatePointer();
    return this.fieldCamera.project(this.camera, player);
  }

  render(world: GameWorld, rawDt: number, view?: TravellerView | null): void {
    const dt = Math.min(rawDt, 0.05);

    if (world.phase === 'dungeon' && world.dungeon && world.nav && world.player) {
      if (this.builtDungeon !== world.dungeon || !this.dungeonRoot) {
        this.buildDungeonScene(world.dungeon, world);
      }
      // Beyond the first paused frame only resizes and loaded models need a redraw.
      const frozen = world.paused || !!world.activeNoteModal;
      if (this.frozenFrame && frozen) return;
      this.frozenFrame = frozen;
      this.syncDungeonScene(world, dt);
      this.renderer.render(this.dungeonScene, this.camera);
      if (import.meta.env.MODE === 'review') {
        this.renderer.domElement.dataset.playerModel = this.playerMesh?.userData.importedActor
          ? 'skeletal'
          : 'procedural';
        this.renderer.domElement.dataset.modelErrors = this.registry.errors.join('; ');
        this.renderer.domElement.dataset.drawCalls = String(this.renderer.info.render.calls);
        this.renderer.domElement.dataset.triangles = String(this.renderer.info.render.triangles);
        this.renderer.domElement.dataset.resources = JSON.stringify(this.renderer.info.memory);
        this.renderer.domElement.dataset.visibleEnemies = String(
          [...this.enemyMeshes.values()].filter((m) => m.visible).length
        );
      }
      return;
    }

    if (this.dungeonRoot) this.clearDungeonScene();
    if (world.phase === 'hub') {
      this.renderHubScene(world, dt, view);
      this.renderer.render(this.hubScene, this.camera);
    }
  }

  private renderHubScene(world: GameWorld, dt: number, view?: TravellerView | null): void {
    const motionDt = this.reducedMotion.matches ? 0 : dt;
    this.hubElapsed += motionDt;
    this.hubVfx.update(dt);
    this.registry.animateGodSpace(this.hubDiorama, this.hubElapsed, motionDt);

    const hero = this.hubDiorama.getObjectByName('hub_player') as THREE.Group;
    const loadout = world.save.equippedWeaponIds;
    this.registry.syncPlayerWeaponVisual(hero, loadout[view?.slot ?? 0] ?? loadout[0]);
    this.registry.syncHubPassives(hero, world.save.equippedPassiveItemIds);
    this.registry.animatePlayer(hero, null, this.hubElapsed, motionDt);
    const anchor = hero.getObjectByName('scarf_anchor');
    const scarf = this.hubDiorama.getObjectByName('scarf')!;
    if (anchor && scarf.visible) anchor.getWorldPosition(scarf.position);
    const collar = scarf.getObjectByName('collar');
    if (collar) collar.visible = !anchor;
    // The imported actor can replace its placeholder asynchronously.
    for (const name of ['flashlight_beam', 'player_ring']) {
      const node = hero.getObjectByName(name);
      if (node) node.visible = false;
    }

    // Use the actual hub actor and lighting. No second GL context or model copy.
    const { damp, lerp } = THREE.MathUtils;
    const blend = this.reducedMotion.matches ? 1 : 1 - Math.exp(-10 * dt);
    const near = this.inspection = lerp(this.inspection, view ? 1 : 0, blend);
    const zoom = this.portrait = lerp(this.portrait, view?.close ? 1 : 0, blend);
    const fill = this.hubDiorama.getObjectByName('god_fill') as THREE.PointLight;
    fill.intensity = lerp(8.6, 13.5, near);
    fill.color.lerpColors(this.coolFill, this.warmFill, near);
    const target = view ? -Math.PI / 2 - .24 + view.angle : Math.PI / 2 + .25;
    const arc = target - hero.rotation.y;
    const change = Math.atan2(Math.sin(arc), Math.cos(arc));
    hero.rotation.y += this.reducedMotion.matches ? change : damp(0, change, near > .94 ? 31 : 10, dt);
    const aspect = this.camera.aspect;
    const distance = Math.max(14.6, 6.5 / aspect);
    const closeDistance = Math.max(3.66, 2.47 / aspect);
    const portraitDistance = Math.max(1.34, 1.06 / aspect);
    const heroDistance = lerp(closeDistance, portraitDistance, zoom);
    // Carry the water's mist forward behind the close-up, keeping the
    // character, the moving scarf and the near edge of the dais clear.
    const haze = this.hubScene.fog as THREE.Fog;
    haze.near = lerp(10, heroDistance + .82, near);
    haze.far = lerp(38, heroDistance + 22, near);
    this.camera.position.set(
      Math.sin(this.hubElapsed * .14) * .6 * (1 - near),
      lerp(3.48, lerp(1.69, 2.08, zoom), near),
      lerp(distance, hero.position.z + heroDistance, near)
    );
    this.camera.lookAt(0, lerp(2.95, lerp(1.3, 1.94, zoom), near), near * hero.position.z);
  }

  private buildDungeonScene(def: DungeonDef, world: GameWorld): void {
    this.clearDungeonScene();
    this.builtDungeon = def;

    const manor = def.id === 'huaiyin_manor', rail = def.id === 'zero_express';
    this.dungeonScene.background = new THREE.Color(def.theme.fogColor);
    this.dungeonScene.fog = new THREE.FogExp2(manor ? 0x27131c : rail ? 0x332418 : 0x0d302e, 0.018);

    const root = new THREE.Group();
    this.dungeonRoot = root;
    this.dungeonScene.add(root);
    this.dungeonScene.add(this.vfx.root);

    const nav = world.nav!;
    const worldW = nav.width * nav.tileSize;
    const worldH = nav.height * nav.tileSize;

    // 1. Procedural high-craft PBR floor & wall textures tailored per dungeon
    const textures = createDungeonTextures(
      def.id,
      def.theme.floorPrimary,
      def.theme.floorAccent,
      def.theme.wallColor,
      nav.width,
      nav.height
    );

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(worldW, worldH),
      new THREE.MeshStandardMaterial({
        map: textures.floorMap,
        bumpMap: textures.floorBump,
        bumpScale: 0.04,
        roughness: def.id === 'abyss_hive' ? 0.62 : 0.78,
        metalness: def.id === 'abyss_hive' ? 0.34 : def.id === 'zero_express' ? 0.28 : 0.12,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(worldW / 2, 0, worldH / 2);
    floorMesh.receiveShadow = true;
    root.add(floorMesh);
    const dressing = buildRoomDressing(def, nav);
    root.add(dressing);
    const landmark = buildExtractionLandmark(nav, def.id);
    this.atmosphere = new DungeonAtmosphere(nav, def.id, landmark);
    root.add(landmark, this.atmosphere.root);
    this.cutaway.attach(this.atmosphere.housings);
    this.reflections = weatherFloor(floorMesh.material, nav, def.id, this.atmosphere.reflections);

    // 2. InstancedMesh for architectural Walls, Hazard zones, Extraction tiles
    const vesselTiles = dressing.userData.vesselTiles as Set<string> | undefined;
    const wallPositions: Array<{ x: number; z: number }> = [];
    const viralPositions: Array<{ x: number; z: number }> = [];
    const extractPositions: Array<{ x: number; z: number }> = [];

    for (let gz = 0; gz < nav.height; gz++) {
      for (let gx = 0; gx < nav.width; gx++) {
        const tile = nav.getTile(gx, gz);
        const pos = nav.gridToWorldCenter(gx, gz);
        if (tile === 'wall' && !vesselTiles?.has(`${gx},${gz}`)) wallPositions.push(pos);
        else if (tile === 'viral') viralPositions.push(pos);
        else if (tile === 'extraction') extractPositions.push(pos);
      }
    }

    const wallHeight = 2.4;
    const wallGeo = new THREE.BoxGeometry(nav.tileSize - 0.18, wallHeight, nav.tileSize - 0.18);
    const wallSideMat = new THREE.MeshStandardMaterial({
      map: textures.wallMap,
      bumpMap: textures.wallBump,
      bumpScale: 0.05,
      roughness: def.id === 'huaiyin_manor' ? 0.78 : 0.56,
      metalness: def.id === 'huaiyin_manor' ? 0.14 : 0.42,
    });
    const wallCapMat = new THREE.MeshStandardMaterial({
      map: textures.wallCapMap,
      roughness: 0.72,
      metalness: 0.35,
    });
    // BoxGeometry face order: +x, -x, +y (top cap), -y (bottom), +z, -z
    const wallMaterials = [
      wallSideMat,
      wallSideMat,
      wallCapMat,
      wallCapMat,
      wallSideMat,
      wallSideMat,
    ];
    const wallInst = new THREE.InstancedMesh(
      wallGeo,
      wallMaterials,
      Math.max(1, wallPositions.length)
    );
    wallInst.castShadow = true;
    wallInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    wallPositions.forEach((p, idx) => {
      dummy.position.set(p.x, wallHeight / 2, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      wallInst.setMatrixAt(idx, dummy.matrix);
    });
    wallInst.instanceMatrix.needsUpdate = true;
    root.add(wallInst);
    // Continuous cap conceals the seams of the recessed structural wall cores.
    const caps = new THREE.InstancedMesh(
      new THREE.BoxGeometry(nav.tileSize, 0.12, nav.tileSize),
      wallCapMat,
      wallPositions.length
    );
    wallPositions.forEach((p, i) => {
      dummy.position.set(p.x, wallHeight - 0.04, p.z);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);
    });
    caps.castShadow = true;
    caps.receiveShadow = true;
    root.add(caps);
    const architecture = buildArchitecture(
      nav,
      def.id,
      new Set(dressing.userData.fixtureFaces as string[])
    );
    root.add(architecture);
    for (const structure of [wallInst, caps, architecture, dressing])
      this.cutaway.attach(structure);

    if (viralPositions.length > 0) {
      const vGeo = new THREE.PlaneGeometry(nav.tileSize * 0.98, nav.tileSize * 0.98);
      const vMat = new THREE.MeshBasicMaterial({
        map: textures.hazardMap,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const vInst = new THREE.InstancedMesh(vGeo, vMat, viralPositions.length);
      viralPositions.forEach((p, idx) => {
        dummy.position.set(p.x, 0.032, p.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        vInst.setMatrixAt(idx, dummy.matrix);
      });
      vInst.instanceMatrix.needsUpdate = true;
      root.add(vInst);
    } else {
      textures.hazardMap.dispose();
    }

    if (extractPositions.length > 0) {
      const eGeo = new THREE.PlaneGeometry(nav.tileSize * 0.95, nav.tileSize * 0.95);
      const eMat = new THREE.MeshBasicMaterial({
        color: def.theme.accentLightColor,
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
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

    // 3. Ambient, Hemisphere Rim Fill & Room Point Lights
    this.ambientLight = new THREE.AmbientLight(def.theme.ambientColor, def.theme.ambientIntensity);
    root.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(
      manor ? 0xff9980 : rail ? 0xffc977 : 0x69f9d4,
      def.theme.fogColor,
      0.32
    );
    root.add(this.hemiLight);

    this.flickeringLights = [];
    for (const al of def.ambientLights) {
      const pos = nav.gridToWorldCenter(al.gridX, al.gridZ);
      const lightTint = !manor && !rail && (al.color === 0x38bdf8 || al.color === 0x0ea5e9)
        ? 0x39e0bb : al.color;
      const light = new THREE.PointLight(lightTint, al.intensity * 5.1, al.distance, 1.55);
      light.position.set(pos.x, 2.2, pos.z);
      root.add(light);
      if (al.flicker) {
        this.flickeringLights.push({
          light,
          baseIntensity: light.intensity,
          phase: al.gridX * 1.9 + al.gridZ * 0.8,
        });
      }
    }

    // Broad overhead key gives silhouettes, cloth and wall relief a readable value hierarchy.
    this.keyLight = new THREE.DirectionalLight(
      manor ? 0xc9d7e6 : rail ? 0xffdb9b : 0xa3ebd7,
      1.5
    );
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    Object.assign(this.keyLight.shadow.camera, {
      left: -15,
      right: 15,
      top: 15,
      bottom: -15,
      near: 0.5,
      far: 40,
    });
    this.keyLight.shadow.normalBias = 0.035;
    this.keyLight.shadow.bias = -0.00015;
    root.add(this.keyLight, this.keyLight.target);

    // 4. Player mesh & Tactical Flashlight SpotLight
    this.playerMesh = this.registry.createPlayerMesh();
    root.add(this.playerMesh);
    this.scarf = createScarf();
    this.scarf.scale.x = 0.56;
    this.trail = new DashTrail();
    root.add(this.scarf, this.trail.root);

    this.flashlight = new THREE.SpotLight(0xe0f2fe, 24, 19, (35 * Math.PI) / 180, 0.45, 1.32);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.bias = -0.0005;
    this.flashlight.shadow.camera.near = 0.5;
    this.flashlight.shadow.camera.far = 21;
    this.flashlight.target = this.flashlightTarget;
    root.add(this.flashlight);
    root.add(this.flashlightTarget);

    this.playerCloseLight = new THREE.PointLight(
      manor ? 0xffb699 : rail ? 0xffcd8c : 0x9bdfcf,
      2.6,
      5.8,
      1.45
    );
    root.add(this.playerCloseLight);

    // 5. Fog of War overlay pass
    this.fogPass = new FogOfWarPass(nav, def.id);
    root.add(this.fogPass.mesh);

    // 6. Theme-aware Interactable meshes
    for (const item of world.interactables) {
      const mesh = this.registry.createInteractableMesh(item.kind, def.id);
      mesh.position.set(item.x, 0, item.z);
      if (item.kind === 'door') {
        placeDoor(mesh, item, nav);
        this.cutaway.attach(mesh);
      }
      root.add(mesh);
      this.interactableMeshes.set(item.id, mesh);
    }

    this.culling = new StaticInstanceCulling(wallInst, caps, architecture, dressing, this.atmosphere.root);
    this.fieldCamera.reset(this.camera, world.player!);
  }

  private syncDungeonScene(world: GameWorld, rawDt: number): void {
    const player = world.player!;
    const nav = world.nav!;
    const def = world.dungeon!;

    const animationDt = world.paused || world.activeNoteModal ? 0 : rawDt;
    const worldDt = animationDt * world.worldTimeScale;
    this.cutaway.focus.set(player.x, 0.9, player.z);
    this.gameplayElapsed += worldDt;
    const reduced = this.reducedMotion.matches;
    const motionTime = reduced ? 0 : this.gameplayElapsed;
    this.trail?.update(player, animationDt * world.playerTimeScale, reduced);
    const redCandleDark = world.rules?.redCandle.phase === 'active';
    const geneActive = player.geneActiveTimer > 0;
    this.atmosphere?.update(world, motionTime, reduced ? 0 : worldDt, redCandleDark);
    if (this.reflections) this.reflections.value = redCandleDark ? 0 : 0.94 + 0.06 * Math.sin(motionTime * 3);

    // Update ambient mood for Red Candle / Gene Lock
    if (this.ambientLight) {
      this.ambientLight.intensity = redCandleDark
        ? 0.06
        : geneActive
          ? def.theme.ambientIntensity * 1.4
          : def.theme.ambientIntensity;
    }
    if (this.hemiLight) {
      this.hemiLight.intensity = redCandleDark ? 0.05 : geneActive ? 1.12 : 0.77;
    }

    for (const fl of this.flickeringLights) {
      const flicker = 0.88 + 0.12 * Math.sin(motionTime * 6 + fl.phase);
      fl.light.intensity = redCandleDark ? fl.baseIntensity * 0.08 : fl.baseIntensity * flicker;
    }

    if (this.keyLight) {
      this.keyLight.position.set(player.x - 7, 14, player.z - 7);
      this.keyLight.target.position.set(player.x, 0, player.z);
      this.keyLight.intensity = redCandleDark ? 0.1 : 2.72;
    }

    // Sync Player Mesh, Articulated Animation & Flashlight
    if (this.playerMesh) {
      this.playerMesh.position.set(player.x, 0, player.z);
      this.playerMesh.rotation.y = -player.facingAngle;

      // Blood mist visual transparency during dash
      const isMist = player.dashTimer > 0 && player.dashKind === 'blood_mist';
      this.playerMesh.scale.setScalar(isMist ? 0.85 : 1.0);

      const visor = this.playerMesh.getObjectByName('player_visor') as THREE.Mesh | undefined;
      if (visor) {
        const mat = visor.material as THREE.MeshStandardMaterial;
        mat.emissive.setHex(
          geneActive ? 0xfacc15 : player.isBlocking ? 0x22d3ee : isMist ? 0xef4444 : 0x38bdf8
        );
      }

      const activeWepRt = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
      this.registry.syncPlayerWeaponVisual(this.playerMesh, activeWepRt.weaponId);
      this.registry.animatePlayer(
        this.playerMesh,
        player,
        this.gameplayElapsed,
        animationDt * world.playerTimeScale
      );

      const meter = this.playerMesh.getObjectByName('dodge_meter') as
        THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> | undefined;
      if (meter) {
        const enough = player.stamina >= DASH_STAMINA_COST;
        const progress = 1 - Math.min(1, player.dashCooldown / DASH_COOLDOWN);
        const steps = meter.geometry.parameters.thetaSegments;
        meter.geometry.setDrawRange(0, Math.max(1, Math.round(progress * steps)) * 6);
        meter.material.color.setHex(!enough ? 0x8d7971 : progress < 1 ? 0xf7bb65 : 0x85ddd6);
      }

      const beam = this.playerMesh.getObjectByName('flashlight_beam') as THREE.Mesh | undefined;
      if (beam) {
        const beamMat = beam.material as THREE.MeshBasicMaterial;
        const reach = redCandleDark ? 0.45 : player.isAiming ? 1.2 : 1;
        const wall = nav.raycastWall(player.x, player.z, Math.cos(player.facingAngle),
          Math.sin(player.facingAngle), reach * 6.6 + 0.28);
        const length = Math.max(0.015, (wall.distance - 0.28) / 6.6);
        beam.scale.set(length, 1, length * (player.isAiming ? 0.63 : 1));
        beamMat.color.setHex(geneActive ? 0xfef08a : 0xbae6fd);
        beamMat.opacity = redCandleDark ? 0.014 : geneActive ? 0.052 : 0.037;
      }
    }

    if (this.scarf && this.playerMesh) this.scarf.visible = !this.playerMesh.userData.hasSkinnedScarf;
    if (this.scarf?.visible && this.playerMesh) {
      // Use the live skeleton when available so the scarf follows crouching and dodges.
      const anchor = this.playerMesh.getObjectByName('scarf_anchor');
      const collar = this.scarf.getObjectByName('collar');
      if (collar) collar.visible = !anchor;
      const head = this.playerMesh.getObjectByName('Head');
      if (anchor) {
        anchor.getWorldPosition(this.scarf.position);
      } else if (head) {
        head.getWorldPosition(this.scarf.position);
        this.scarf.position.y -= 0.025;
      } else {
        this.scarf.position.set(player.x, player.isSneaking ? 1.19 : 1.41, player.z);
      }
      this.scarf.rotation.y = Math.PI - player.facingAngle - 0.28;
      const extension = Math.min(1, Math.hypot(player.vx, player.vz) / 4.6);
      this.scarf.scale.x = reduced ? 0.56 : THREE.MathUtils.damp(
        this.scarf.scale.x, 0.56 + extension * 0.22, 18, animationDt * world.playerTimeScale
      );
      animateScarf(this.scarf, motionTime * 1.9);
    }

    if (this.flashlight && this.playerCloseLight) {
      this.flashlight.position.set(player.x, 1.38, player.z);
      this.flashlightTarget.position.set(
        player.x + Math.cos(player.facingAngle) * (player.isAiming ? 11 : 8),
        0.5,
        player.z + Math.sin(player.facingAngle) * (player.isAiming ? 11 : 8)
      );
      this.flashlight.angle = player.isAiming ? (24 * Math.PI) / 180 : (35 * Math.PI) / 180;
      this.flashlight.intensity = redCandleDark ? 4.5 : geneActive ? 30 : player.isAiming ? 28 : 24;
      this.flashlight.color.setHex(geneActive ? 0xfef08a : 0xe0f2fe);
      this.playerCloseLight.position.set(player.x + 0.4, 2.25, player.z + 0.95);
      this.playerCloseLight.intensity = redCandleDark ? 1.4 : 5.2;
    }

    // Update Fog of War mask
    this.fogPass?.update(nav, player, world.flares, redCandleDark);

    // Sync Enemies & Procedural Articulated Animations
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

      // Subtle scale cues for Gene Lock / Windup / Stun
      if (enemy.geneActiveTimer > 0) {
        mesh.scale.setScalar(1.12 + Math.sin(motionTime * 16) * 0.04);
      } else if (enemy.state === 'windup') {
        mesh.scale.setScalar(1.06);
      } else if (enemy.stunTimer > 0) {
        mesh.scale.set(0.95, 1.04, 0.95);
      } else {
        mesh.scale.setScalar(1.0);
      }

      if (enemy.visibleToPlayer) {
        this.registry.animateEnemy(
          mesh,
          enemy,
          this.gameplayElapsed,
          animationDt * world.worldTimeScale
        );
      }

      // Only visible enemies announce their windup. The ring contracts
      // towards their feet, remaining legible against the explored floor.
      let tell = mesh.getObjectByName('windup') as THREE.Mesh | undefined;
      if (enemy.visibleToPlayer && enemy.state === 'windup') {
        if (!tell) {
          tell = new THREE.Mesh(
            new THREE.RingGeometry(0.92, 1, 36),
            new THREE.MeshBasicMaterial({
              color: 0xff6848,
              toneMapped: false,
              transparent: true,
              depthWrite: false,
            })
          );
          tell.name = 'windup';
          tell.rotation.x = -Math.PI / 2;
          tell.position.y = 0.15;
          tell.renderOrder = 10;
          mesh.add(tell);
        }
        tell.visible = true;
        tell.scale.setScalar(enemy.radius + 0.24 + (reduced ? 0.25 : enemy.windupTimer * 2.1));
      } else if (tell) tell.visible = false;

      // Floating mini HP bar (always camera-facing on Y!)
      const hpBg = mesh.getObjectByName('hp_bg');
      if (hpBg) {
        const showBar = enemy.hp < enemy.maxHp || enemy.hitFlashTimer > 0;
        hpBg.visible = showBar;
        if (showBar) {
          hpBg.rotation.y = enemy.facingAngle;
          const fill = hpBg.getObjectByName('hp_fill');
          if (fill) {
            const pct = Math.max(0.01, enemy.hp / enemy.maxHp);
            fill.scale.x = pct;
            fill.position.x = -(1 - pct) * 0.47;
          }
        }
      }
    }
    for (const [id, mesh] of this.enemyMeshes) {
      if (!activeEnemyIds.has(id)) {
        if (mesh.visible) {
          const tell = mesh.getObjectByName('windup');
          if (tell) tell.visible = false;
          this.corpses.push({ mesh, age: 0, death: new ActorDeath(mesh) });
        } else {
          this.dungeonRoot?.remove(mesh);
          disposeModel(mesh);
        }
        this.enemyMeshes.delete(id);
      }
    }

    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const corpse = this.corpses[i]!;
      corpse.age += animationDt * world.worldTimeScale;
      corpse.death.update(animationDt * world.worldTimeScale);
      if (corpse.age >= 4 || this.corpses.length > 12) {
        corpse.mesh.removeFromParent();
        disposeModel(corpse.mesh);
        this.corpses.splice(i, 1);
      }
    }

    // Sync Interactables (status LEDs, spinning coins/vials/wheels, completed state)
    for (const item of world.interactables) {
      const mesh = this.interactableMeshes.get(item.id);
      if (!mesh) continue;
      const spin = mesh.getObjectByName('spin_target');
      if (spin) {
        spin.rotation.y = motionTime * 2.2;
        if (
          item.kind === 'copper_coin' ||
          item.kind === 'clue_letter' ||
          item.kind === 'lore_note'
        ) {
          const baseY = item.kind === 'copper_coin' ? 1.12 : 0.54;
          spin.position.y = baseY + Math.sin(motionTime * 3.0) * 0.06;
        }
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
      if (item.kind === 'door') {
        const panel = mesh.getObjectByName('door_panel');
        if (panel) {
          const target = item.doorOpen ? -1.1 : 1.08;
          panel.position.y = this.reducedMotion.matches
            ? target
            : THREE.MathUtils.damp(
                panel.position.y,
                target,
                24,
                animationDt * world.worldTimeScale
              );
          panel.visible = panel.position.y > -1.06;
        }
        if (beacon) {
          const mat = beacon.material as THREE.MeshStandardMaterial;
          const hex = item.doorOpen ? 0x22c55e : 0xf59e0b;
          mat.color.setHex(hex);
          mat.emissive.setHex(hex);
        }
      } else if (
        item.completed &&
        (item.kind === 'copper_coin' || item.kind === 'clue_letter' || item.kind === 'black_box')
      ) {
        mesh.visible = false;
      }
    }

    // Sync Enemy Projectiles (oriented plasma bolts)
    const activeProjIds = new Set<string>();
    for (const proj of world.enemyProjectiles) {
      activeProjIds.add(proj.id);
      let mesh = this.enemyProjectileMeshes.get(proj.id);
      if (!mesh && this.dungeonRoot) {
        mesh = this.registry.createEnemyProjectileMesh(proj.reflected);
        this.dungeonRoot.add(mesh);
        this.enemyProjectileMeshes.set(proj.id, mesh);
      }
      if (mesh) {
        mesh.position.set(proj.x, 0.95, proj.z);
        mesh.rotation.y = -Math.atan2(proj.vz, proj.vx);
        const jacket = mesh.getObjectByName('proj_jacket') as THREE.Mesh | undefined;
        if (jacket) {
          (jacket.material as THREE.MeshBasicMaterial).color.setHex(
            proj.reflected ? 0x38bdf8 : 0xf43f5e
          );
        }
      }
    }
    for (const [id, mesh] of this.enemyProjectileMeshes) {
      if (!activeProjIds.has(id)) {
        this.dungeonRoot?.remove(mesh);
        disposeModel(mesh);
        this.enemyProjectileMeshes.delete(id);
      }
    }

    // Sync Grenades (tumbling tactical grenade)
    const activeGrenadeIds = new Set<string>();
    for (const g of world.grenades) {
      activeGrenadeIds.add(g.id);
      let mesh = this.grenadeMeshes.get(g.id);
      if (!mesh && this.dungeonRoot) {
        mesh = this.registry.createGrenadeMesh();
        this.dungeonRoot.add(mesh);
        this.grenadeMeshes.set(g.id, mesh);
        (this.playerMesh?.userData.importedActor as ImportedActor | undefined)?.ink?.gear.cue('cast');
      }
      if (mesh) {
        const arc = Math.sin(Math.min(1, 1 - g.fuseTimer / g.maxFuse) * Math.PI) * 1.4;
        mesh.position.set(g.x, 0.25 + arc, g.z);
        mesh.rotation.x = this.gameplayElapsed * 9;
        mesh.rotation.z = this.gameplayElapsed * 6;
      }
    }
    for (const [id, mesh] of this.grenadeMeshes) {
      if (!activeGrenadeIds.has(id)) {
        this.dungeonRoot?.remove(mesh);
        disposeModel(mesh);
        this.grenadeMeshes.delete(id);
      }
    }

    // Sync Flares (flickering magnesium flare)
    const activeFlareIds = new Set<string>();
    for (const f of world.flares) {
      activeFlareIds.add(f.id);
      let group = this.flareMeshes.get(f.id);
      if (!group && this.dungeonRoot) {
        group = this.registry.createFlareMesh(f.radius);
        this.dungeonRoot.add(group);
        this.flareMeshes.set(f.id, group);
      }
      if (group) {
        group.position.set(f.x, 0, f.z);
        const flame = group.getObjectByName('flare_flame');
        if (flame) {
          const s = 0.85 + Math.sin(motionTime * 18) * 0.22;
          flame.scale.set(s, s, s);
        }
      }
    }
    for (const [id, group] of this.flareMeshes) {
      if (!activeFlareIds.has(id)) {
        this.dungeonRoot?.remove(group);
        disposeModel(group);
        this.flareMeshes.delete(id);
      }
    }

    // Update VFX
    this.vfx.update(worldDt);

    if (animationDt > 0 && !world.watchOpen)
      this.fieldCamera.update(this.camera, player, animationDt, reduced);
    this.culling?.update(this.camera);
  }

  private clearDungeonScene(): void {
    this.vfx.clear();
    this.gameplayElapsed = 0;
    this.corpses = [];
    this.keyLight = null;
    if (this.fogPass) {
      this.fogPass.mesh.removeFromParent();
      this.fogPass.dispose();
      this.fogPass = null;
    }
    if (this.dungeonRoot) {
      this.hasPointer = this.pointerDirty = false;
      this.fieldCamera.point(0, 0);
      this.dungeonScene.remove(this.dungeonRoot);
      disposeModel(this.dungeonRoot);
      this.dungeonRoot = null;
    }
    this.trail = null;
    this.culling = null;
    this.atmosphere = null;
    this.reflections = null;
    this.enemyMeshes.clear();
    this.enemyProjectileMeshes.clear();
    this.interactableMeshes.clear();
    this.grenadeMeshes.clear();
    this.flareMeshes.clear();
    this.flickeringLights = [];
    this.playerMesh = null;
    this.frozenFrame = false;
    this.scarf = null;
    this.flashlightTarget.removeFromParent();
    this.flashlight = null;
    this.playerCloseLight = null;
    this.ambientLight = null;
    this.hemiLight = null;
    this.builtDungeon = null;
  }

  private handleResize(): void {
    this.frozenFrame = false;
    this.pointerDirty = this.hasPointer;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  dispose(): void {
    this.actorEvents.splice(0).forEach(unsubscribe => unsubscribe());
    this.resizeObserver.disconnect();
    this.clearDungeonScene();
    disposeModel(this.hubDiorama);
    this.registry.dispose();
    this.envMap.dispose();
    this.vfx.dispose();
    this.hubVfx.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
