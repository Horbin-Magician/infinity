import { CityScene } from './CityScene';
import { InteriorScene } from './InteriorScene';
import { DashTrail } from './DashTrail';
import { FieldCamera } from './FieldCamera';
import { EnemyMeters } from './EnemyMeters';
import { DEFAULT_MOTION, REDUCED_MOTION_QUERY, type MotionPreferences } from './motionPreferences';
import { FieldEntities } from './FieldEntities';
import type { ImportedActor } from './models/ImportedActor';
import * as THREE from 'three';
import { dashCooldownFor, DASH_STAMINA_COST } from '@/core/systems/MovementSystem';
import { ventilation } from '@/core/systems/RouteSystem';
import type { GameWorld } from '@/core/GameWorld';
import type { DungeonDef } from '@/data/index';
import { PlayerCutaway } from './PlayerCutaway';
import { MeshRegistry } from './MeshRegistry';
import { createProceduralEnvTarget, disposeModel } from './models/materials';
import { animateScarf, createScarf } from './models/scarf';
import { VFXManager } from './VFXManager';
import { TravellerShowcase, type TravellerView } from './models/TravellerShowcase';

export type { TravellerView };

export class ThreeViewport {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly multisampled: boolean;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly hubScene = new THREE.Scene();
  private readonly dungeonScene = new THREE.Scene();
  private readonly registry = new MeshRegistry();
  private readonly preparedReserves = new WeakSet<THREE.Object3D>();
  private readonly vfx = new VFXManager();
  private readonly hubVfx = new VFXManager('hub');
  private readonly envMap: THREE.WebGLRenderTarget;

  private readonly fieldCamera = new FieldCamera();
  private readonly pointer = new THREE.Vector2();
  private hasPointer = false;
  private pointerDirty = false;
  private world: GameWorld | null = null;
  private arriving: GameWorld['player'] = null;

  private hubDiorama: THREE.Group;
  private builtDungeon: DungeonDef | null = null;
  private cityScene: CityScene | null = null;
  private dungeonRoot: THREE.Group | null = null;
  private trail: DashTrail | null = null;
  private interior: InteriorScene | null = null;
  private readonly cutaway = new PlayerCutaway();
  private meters: EnemyMeters | null = null;

  private playerMesh: THREE.Group | null = null;
  private scarf: THREE.Group | null = null;
  private frozenFrame = false;
  private flashlight: THREE.SpotLight | null = null;
  private flashlightTarget = new THREE.Object3D();
  private playerCloseLight: THREE.PointLight | null = null;
  private ambientLight: THREE.AmbientLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;

  private entities: FieldEntities | null = null;
  private flickeringLights: Array<{
    light: THREE.PointLight;
    baseIntensity: number;
    phase: number;
  }> = [];

  private hubElapsed = 0;
  private readonly showcase = new TravellerShowcase();
  private readonly coolFill = new THREE.Color(0x96ccca);
  private readonly warmFill = new THREE.Color(0xdfd6ca);
  private inspection = 0;
  private portrait = 0;
  private fullReach = 0;
  private readonly reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY);
  private gameplayElapsed = 0;
  private keyLight: THREE.DirectionalLight | null = null;
  private resizeObserver: ResizeObserver;
  private readonly actorEvents: Array<() => void> = [];

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.multisampled = !!this.renderer.getContextAttributes()?.antialias;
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
      world.events.on('fire', e => { if (e.ray === 'primary') ink()?.attack(); }),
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
      } else if (e.kind === 'enter') {
        this.arriving = world.player;
      }
    }));
  }

  clearTransientEffects(): void {
    this.arriving = null;
    this.vfx.clear();
    this.frozenFrame = false;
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

  render(world: GameWorld, rawDt: number, view?: TravellerView | null,
         motion: MotionPreferences = DEFAULT_MOTION): void {
    const dt = Math.min(rawDt, 0.05);

    if (world.phase === 'dungeon' && world.dungeon && world.nav && world.player) {
      const arrived = this.arriving === world.player;
      if (this.builtDungeon !== world.dungeon || !this.dungeonRoot || arrived) {
        this.buildDungeonScene(world.dungeon, world);
        // The event precedes scene creation. Attach the light after the old
        // scene has released its effects, including consecutive same-map runs.
        if (arrived) this.vfx.spawnGodLightPillar(world.player.x, world.player.z, 0xffdea2, 1.03);
      }
      // Beyond the first paused frame only resizes and loaded models need a redraw.
      const frozen = world.paused || !!world.activeNoteModal;
      if (this.frozenFrame && frozen) return;
      this.frozenFrame = frozen;
      this.syncDungeonScene(world, dt, motion);
      this.renderer.render(this.dungeonScene, this.camera);
      // Use the briefing to prepare just the hidden offhand in this room's
      // lighting. A late GLB swap supplies a new prop. Never equip it here.
      if (world.paused && world.quest?.timeRemainingSec === world.dungeon.timeLimitSec &&
          this.playerMesh?.userData.importedActor) {
        const reserve = world.player.weapons[world.player.activeWeaponSlot === 0 ? 1 : 0];
        const prop = reserve && this.playerMesh.getObjectByName('weapon_model_' + reserve.weaponId);
        if (prop && !this.preparedReserves.has(prop)) {
          this.preparedReserves.add(prop);
          for (const material of this.renderer.compile(prop, this.camera, this.dungeonScene)) {
            if (material instanceof THREE.MeshStandardMaterial && material.map)
              this.renderer.initTexture(material.map);
          }
        }
      }
      if (import.meta.env.MODE === 'review') {
        this.renderer.domElement.dataset.playerModel = this.playerMesh?.userData.importedActor
          ? 'skeletal'
          : 'procedural';
        this.renderer.domElement.dataset.modelErrors = this.registry.errors.join('; ');
        this.renderer.domElement.dataset.drawCalls = String(this.renderer.info.render.calls);
        this.renderer.domElement.dataset.triangles = String(this.renderer.info.render.triangles);
        this.renderer.domElement.dataset.resources = JSON.stringify(this.renderer.info.memory);
        this.renderer.domElement.dataset.visibleEnemies = String(
          world.enemies.filter(e => e.visibleToPlayer).length
        );
      }
      return;
    }

    if (this.dungeonRoot) this.clearDungeonScene();
    if (world.phase === 'hub') {
      this.renderHubScene(world, dt, motion.reduced || this.reducedMotion.matches, view);
      this.renderer.render(this.hubScene, this.camera);
    }
  }

  private renderHubScene(world: GameWorld, dt: number, reduced: boolean, view?: TravellerView | null): void {
    const motionDt = reduced ? 0 : dt;
    this.hubElapsed += motionDt;
    this.hubVfx.update(dt, reduced);
    this.registry.animateGodSpace(this.hubDiorama, this.hubElapsed, motionDt);

    const hero = this.hubDiorama.getObjectByName('hub_player') as THREE.Group;
    const loadout = world.save.equippedWeaponIds;
    this.registry.syncPlayerWeaponVisual(hero, view?.previewId ?? loadout[view?.slot ?? 0] ?? loadout[0]);
    const ink = (hero.userData.importedActor as ImportedActor | undefined)?.ink;
    if (ink) {
      this.showcase.update(ink, view, world.save.equippedPassiveItemIds, view ? dt : motionDt);
    } else this.registry.animatePlayer(hero, null, this.hubElapsed, motionDt);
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
    const blend = reduced ? 1 : 1 - Math.exp(-10 * dt);
    const near = this.inspection = lerp(this.inspection, view ? 1 : 0, blend);
    const zoom = this.portrait = lerp(this.portrait, view?.close ? 1 : 0, blend);
    // Leave room above the brow and at both elbows for a raised relic.
    // A stable margin across the whole action avoids tracking each swing.
    const raised = view?.pose === 'ready' || view?.pose === 'strike';
    const reach = this.fullReach = lerp(this.fullReach, raised ? 1 : 0, blend);
    const fill = this.hubDiorama.getObjectByName('god_fill') as THREE.PointLight;
    fill.intensity = lerp(8.6, 13.5, near);
    fill.color.lerpColors(this.coolFill, this.warmFill, near);
    const target = view ? -Math.PI / 2 - .24 + view.angle : Math.PI / 2 + .25;
    const arc = target - hero.rotation.y;
    const change = Math.atan2(Math.sin(arc), Math.cos(arc));
    hero.rotation.y += reduced ? change : damp(0, change, near > .94 ? 31 : 10, dt);
    const aspect = this.camera.aspect;
    const distance = Math.max(14.6, 6.5 / aspect);
    const closeDistance = Math.max(3.66 + .88 * reach, (2.47 + .89 * reach) / aspect);
    const portraitDistance = Math.max(1.34, 1.06 / aspect);
    const heroDistance = lerp(closeDistance, portraitDistance, zoom);
    // Carry the water's mist forward behind the close-up, keeping the
    // character, the moving scarf and the near edge of the dais clear.
    const haze = this.hubScene.fog as THREE.Fog;
    haze.near = lerp(10, heroDistance + .82, near);
    haze.far = lerp(38, heroDistance + 22, near);
    this.camera.position.set(
      Math.sin(this.hubElapsed * .14) * .6 * (1 - near),
      lerp(3.48, lerp(1.69 + .2 * reach, 2.08, zoom), near),
      lerp(distance, hero.position.z + heroDistance, near)
    );
    this.camera.lookAt(0, lerp(2.95, lerp(1.3 + .12 * reach, 1.94, zoom), near), near * hero.position.z);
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
    this.meters = new EnemyMeters();
    root.add(this.meters.mesh);

    const nav = world.nav!;
    if (world.city) {
      this.cityScene = new CityScene(world.city, this.cutaway);
      root.add(this.cityScene.root);
      this.dungeonScene.fog = new THREE.FogExp2(0x27394e, .015);
    } else {
      this.interior = new InteriorScene(root, world, this.cutaway);
    }

    // Ambient, hemisphere fill and room lights
    this.ambientLight = new THREE.AmbientLight(def.theme.ambientColor, def.theme.ambientIntensity);
    root.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(
      manor ? 0xff9980 : rail ? 0xffc977 : world.city ? 0xb6c9ff : 0x69f9d4,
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
      manor ? 0xc9d7e6 : rail ? 0xffdb9b : world.city ? 0xcce1fd : 0xa3ebd7,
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

    // Player mesh and flashlight
    const player = world.player!;
    this.playerMesh = this.registry.createPlayerMesh();
    root.add(this.playerMesh);
    this.entities = new FieldEntities(root, this.registry, this.playerMesh, this.cutaway.focus, this.multisampled);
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

    this.fieldCamera.distanceScale = world.city ? 1.34 : 1;
    this.fieldCamera.reset(this.camera, player);
  }

  private syncDungeonScene(world: GameWorld, rawDt: number, motion: MotionPreferences): void {
    const player = world.player!;
    const nav = world.nav!;
    const def = world.dungeon!;

    const animationDt = world.paused || world.activeNoteModal ? 0 : rawDt;
    const worldDt = animationDt * world.worldTimeScale;
    this.gameplayElapsed += worldDt;
    const reduced = motion.reduced || this.reducedMotion.matches;
    const motionTime = reduced ? 0 : this.gameplayElapsed;
    this.trail?.update(player, animationDt * world.playerTimeScale, reduced);
    const redCandleDark = world.rules?.redCandle.phase === 'active';
    const geneActive = player.geneActiveTimer > 0;
    this.cityScene?.update(player, worldDt, motionTime, reduced);

    const street = world.city;
    const power = def.id === 'abyss_hive' && world.quest ? ventilation(world.quest) : 0;
    this.interior?.update(world, worldDt, motionTime, reduced, redCandleDark, power);

    // Update ambient mood for Red Candle / Gene Lock
    if (this.ambientLight) {
      this.ambientLight.intensity = redCandleDark
        ? 0.06
        : geneActive
          ? def.theme.ambientIntensity * 1.4
          : def.theme.ambientIntensity;
    }
    if (this.hemiLight) {
      this.hemiLight.intensity = redCandleDark ? 0.05 : geneActive ? 1.12 : 0.77 + 0.3 * power;
    }

    for (const fl of this.flickeringLights) {
      const flicker = 1 + (1 - power) * (0.12 * Math.sin(motionTime * 6 + fl.phase) - 0.12);
      fl.light.intensity = redCandleDark ? fl.baseIntensity * 0.08 : fl.baseIntensity * flicker;
    }

    if (this.keyLight) {
      this.keyLight.position.set(player.x - 7, 14, player.z - 7);
      this.keyLight.target.position.set(player.x, 0, player.z);
      this.keyLight.intensity = redCandleDark ? 0.1 :
        street ? street.incident?.type === 'blackout' ? .42 : 1.27 : 2.72;
    }

    // Sync Player Mesh, Articulated Animation & Flashlight
    if (this.playerMesh) {
      this.playerMesh.position.set(player.x, 0, player.z);
      this.playerMesh.rotation.y = -player.facingAngle;

      const isMist = player.dashTimer > 0 && player.dashKind === 'blood_mist';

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
        motionTime,
        animationDt * world.playerTimeScale
      );

      const meter = this.playerMesh.getObjectByName('dodge_meter') as
        THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> | undefined;
      if (meter) {
        const enough = player.stamina >= DASH_STAMINA_COST;
        const progress = 1 - Math.min(1, player.dashCooldown / dashCooldownFor(player.bloodlineId));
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

    this.entities?.update(world, worldDt, this.gameplayElapsed, reduced);

    // Update VFX
    this.vfx.update(worldDt, reduced, animationDt * world.playerTimeScale);

    if (animationDt > 0 && !world.watchOpen)
      this.fieldCamera.update(this.camera, player, animationDt, reduced, motion);
    this.cutaway.update(this.camera, player, world.enemies);
    this.meters?.update(this.camera, this.renderer.domElement.height / this.renderer.getPixelRatio(),
      player, world.enemies, worldDt, reduced);
    this.interior?.culling.update(this.camera);
  }

  private clearDungeonScene(): void {
    this.clearTransientEffects();
    this.gameplayElapsed = 0;
    this.keyLight = null;
    this.interior = null;
    if (this.dungeonRoot) {
      this.hasPointer = this.pointerDirty = false;
      this.fieldCamera.point(0, 0);
      this.dungeonScene.remove(this.dungeonRoot);
      disposeModel(this.dungeonRoot);
      this.dungeonRoot = null;
    }
    this.trail = null;
    this.meters = null;
    this.cityScene = null;
    this.entities = null;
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
