import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GridNav } from '@/core/nav/GridNav';
import { VALIDATED_DUNGEONS } from '@/data';
import { buildRoomDressing } from '@/render/models/roomDressing';
import { buildVessel, vesselSites } from '@/render/models/hiveVessel';
import { addManorRoofs } from '@/render/models/manorRoof';
import { lampHousing } from '@/render/models/practicalLights';
import { disposeModel } from '@/render/models/materials';

describe('Realm fixtures', () => {
  it('replaces exactly one solid tile per tank without changing when doors close', () => {
    const hive = VALIDATED_DUNGEONS.find(d => d.id === 'abyss_hive')!;
    const nav = new GridNav(hive.layout, hive.tileSize);
    const sites = vesselSites(nav);
    expect(sites.size).toBeGreaterThan(0);
    for (let z = 0; z < nav.height; z++)
      for (let x = 0; x < nav.width; x++) {
        if (nav.getTile(x, z) === 'door') nav.setDoorClosed(x, z, true);
        if (sites.has(`${x},${z}`)) expect(nav.getTile(x, z)).toBe('wall');
      }
    const dressing = buildRoomDressing(hive, nav);
    expect(dressing.userData.vesselTiles).toEqual(sites);
    const instances = dressing.children.filter(o => o.name === 'hive_vessel') as THREE.InstancedMesh[];
    expect(instances.some(o => o.castShadow)).toBe(true);
    for (const batch of instances) expect(batch.count).toBe(sites.size);
    for (const cell of sites)
      for (const face of ['0,1', '0,-1', '1,0', '-1,0'])
        expect(dressing.userData.fixtureFaces).toContain(`${cell},${face}`);
    const vessel = buildVessel();
    const bounds = new THREE.Box3().setFromObject(vessel, true);
    for (const key of ['x', 'z'] as const) {
      expect(bounds.min[key]).toBeGreaterThanOrEqual(-nav.tileSize / 2);
      expect(bounds.max[key]).toBeLessThanOrEqual(nav.tileSize / 2);
    }
    disposeModel(vessel);
    disposeModel(dressing);
  });

  it('lifts the end of each sleeve of glazed tiles without stacking roofs at junctions', () => {
    const nav = new GridNav(['...#...', '.#####.', '...#...'], 1.5);
    const roofs = new THREE.Group();
    addManorRoofs(roofs, nav);
    const ends = roofs.getObjectByName('raised_eaves') as THREE.InstancedMesh;
    const straight = roofs.getObjectByName('glazed_tiles') as THREE.InstancedMesh;
    expect(ends.count).toBe(4);
    expect(straight.count + ends.count).toBe(nav.tiles.filter(t => t === 'wall').length);
    const endBox = new THREE.Box3().setFromObject(ends);
    const midBox = new THREE.Box3().setFromObject(straight);
    expect(endBox.max.y).toBeGreaterThan(midBox.max.y);
    expect(endBox.min.y).toBeGreaterThan(2.39);
    disposeModel(roofs);
  });

  it.each(VALIDATED_DUNGEONS)('keeps $name practicals in three static material batches', ({ id }) => {
    const housing = lampHousing(id);
    expect(housing.children.length).toBe(3);
    for (const obj of housing.children) {
      const geometry = (obj as THREE.Mesh).geometry;
      for (const attribute of Object.values(geometry.attributes))
        expect(Array.from(attribute.array).every(Number.isFinite)).toBe(true);
    }
    disposeModel(housing);
  });
});
