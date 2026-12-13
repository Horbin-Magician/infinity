import { startFixture } from '@/tests/startFixture';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { VALIDATED_DUNGEONS } from '@/data';
import { EchoBeacon, FieldSignals, placeDoor } from '@/render/DungeonAtmosphere';
import { SCAN_RADIUS } from '@/core/systems/RouteSystem';
import { buildGodSpaceDiorama, animateGodSpaceDiorama } from '@/render/models/godSpace';
import { disposeModel } from '@/render/models/materials';
import { PlayerCutaway } from '@/render/PlayerCutaway';
import { buildInteractableMesh } from '@/render/models/interactables';

describe('Scene feedback', () => {
  it('projects a second opening only for a visible living boss', () => {
    const world = new GameWorld({ storage: null, seed: 8 });
    startFixture(world, 'zero_express');
    const player = world.player!;
    const camera = new THREE.PerspectiveCamera(46, 1.6, .5, 140);
    camera.position.set(player.x, 14.2, player.z + 9.8);
    camera.lookAt(player.x, 1, player.z);
    camera.updateMatrixWorld();
    const boss = { ...world.enemies[0]!, defId: 'rival_wolf_k', hp: 100, visibleToPlayer: true };
    const wall = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    const cut = new PlayerCutaway();
    cut.attach(wall);
    cut.attach(wall);
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    wall.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.fragmentShader.match(/float openView\(/g)).toHaveLength(1);
    const focus = shader.uniforms.playerFocus!.value as THREE.Vector3;
    const rival = shader.uniforms.rivalFocus!.value as THREE.Vector4;
    cut.update(camera, player, [boss]);
    const point = new THREE.Vector3(player.x, .9, player.z).applyMatrix4(camera.matrixWorldInverse);
    expect(focus.distanceTo(point)).toBeLessThan(1e-5);
    expect(rival.w).toBeGreaterThan(.5);
    for (const change of [{ visibleToPlayer: false }, { hp: 0 }, { defId: 'zombie_normal' }]) {
      cut.update(camera, player, [{ ...boss, ...change }]);
      expect(rival.w).toBe(0);
    }
    disposeModel(wall);
  });
  it('places the scan area and attack warnings at the exact simulation coordinates', () => {
    const w = new GameWorld({ storage: null, seed: 73 });
    startFixture(w, 'abyss_hive');
    const signals = new FieldSignals();
    const visible = () => signals.root.children.filter(o => o.visible);
    signals.update(w, 0);
    expect(visible()).toHaveLength(3);
    const scan = w.interactables.find(i => i.id === 'hive_scan')!;
    w.quest!.flags.has_t01_sample = true;
    w.quest!.committedRoute = 'alternate';
    w.quest!.branchRemainingSec = 5;
    signals.update(w, 1);
    expect(visible()).toHaveLength(1);
    expect(visible()[0]!.scale.x).toBe(SCAN_RADIUS);
    expect(visible()[0]!.position.x).toBe(scan.x);
    expect(visible()[0]!.position.z).toBe(scan.z);
    const enemy = w.enemies[0]!;
    for (const kind of ['rush', 'blink', 'shot'] as const) {
      enemy.tell = { kind, x: 12, z: 15, duration: 0.5, remaining: 0.4 };
      signals.update(w, 2);
      expect(visible()).toHaveLength(kind === 'blink' ? 2 : 3);
      expect(visible().some(o => o.position.x === 12 && o.position.z === 15)).toBe(true);
    }
    enemy.tell = undefined;
    signals.update(w, 3);
    expect(visible()).toHaveLength(1);
    disposeModel(signals.root);
  });

  it('keeps a stationary eclipse and scarf pose with reduced motion', () => {
    const scene = buildGodSpaceDiorama(new THREE.Group());
    const cloth = scene.getObjectByName('silk') as THREE.Mesh;
    const points = scene.getObjectByName('god_motes') as THREE.Points;
    const vertex = (mesh: THREE.Mesh | THREE.Points) => [
      ...mesh.geometry.getAttribute('position').array,
    ];
    animateGodSpaceDiorama(scene, 0, 0);
    const initial = vertex(cloth);
    const motes = vertex(points);
    expect(initial.every(Number.isFinite)).toBe(true);
    animateGodSpaceDiorama(scene, 0, 0);
    expect(vertex(cloth)).toEqual(initial);
    expect(vertex(points)).toEqual(motes);
    animateGodSpaceDiorama(scene, 0.5, 0.5);
    expect(vertex(cloth)).not.toEqual(initial);
    expect(vertex(points)).not.toEqual(motes);
    expect(scene.getObjectByName('god_dial')!.rotation.z).toBeGreaterThan(0);
    disposeModel(scene);
  });

  it('moves the physical echo signal only between active stages', () => {
    const world = new GameWorld({ storage: null, seed: 23 });
    startFixture(world, 'zero_express');
    const beacon = new EchoBeacon();
    const echo = world.echo!;
    beacon.update(echo, 0);
    expect(beacon.root.visible).toBe(false);
    world.startEcho();
    for (const [progress, stage] of echo.stages.entries()) {
      echo.progress = progress;
      beacon.update(echo, 1);
      expect(beacon.root.visible).toBe(true);
      expect(beacon.root.position.toArray()).toEqual([stage.x, 0, stage.z]);
    }
    for (const status of ['expired', 'complete'] as const) {
      echo.status = status;
      beacon.update(echo, 2);
      expect(beacon.root.visible).toBe(false);
    }
    disposeModel(beacon.root);
  });

  it.each(VALIDATED_DUNGEONS.map((d) => d.id))(
    'aligns single and double doorway meshes in %s',
    (id) => {
      const world = new GameWorld({ storage: null, seed: 5 });
      startFixture(world, id);
      const nav = world.nav!;
      const mesh = buildInteractableMesh('door', id);
      for (const door of world.interactables.filter((d) => d.kind === 'door')) {
        mesh.position.set(door.x, 0, door.z);
        placeDoor(mesh, door, nav);
        expect(mesh.getObjectByName('door_panel')!.visible).toBe(false);
        const tiles = door.doorTiles!;
        for (const { gx, gz } of tiles) {
          const { x, z } = nav.gridToWorldCenter(gx, gz);
          const local = mesh.worldToLocal(new THREE.Vector3(x, 0, z));
          expect(local.z).toBeCloseTo(0);
          expect(Math.abs(local.x)).toBeLessThan(0.75);
        }
        expect(mesh.scale.x * 1.5).toBeCloseTo(tiles.length * nav.tileSize);
      }
      disposeModel(mesh);
    }
  );

  it('keeps the shared sprite quad alive while reclaiming each effect material', () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
    const geometry = vi.spyOn(sprite.geometry, 'dispose');
    const material = vi.spyOn(sprite.material, 'dispose');
    disposeModel(sprite);
    expect(geometry).not.toHaveBeenCalled();
    expect(material).toHaveBeenCalledOnce();
    geometry.mockRestore();
  });

  it('releases per-instance matrix buffers as well as geometry', () => {
    const instances = new THREE.InstancedMesh(
      new THREE.BoxGeometry(),
      new THREE.MeshBasicMaterial(),
      3
    );
    const cleanup = vi.fn();
    instances.addEventListener('dispose', cleanup);
    const geometry = vi.spyOn(instances.geometry, 'dispose');
    disposeModel(instances);
    expect(cleanup).toHaveBeenCalledOnce();
    expect(geometry).toHaveBeenCalledOnce();
  });
});
