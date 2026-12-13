import { startFixture } from '@/tests/startFixture';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { VALIDATED_DUNGEONS } from '@/data';
import { EchoBeacon, placeDoor } from '@/render/DungeonAtmosphere';
import { buildGodSpaceDiorama, animateGodSpaceDiorama } from '@/render/models/godSpace';
import { disposeModel } from '@/render/models/materials';
import { buildInteractableMesh } from '@/render/models/interactables';

describe('Scene feedback', () => {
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
