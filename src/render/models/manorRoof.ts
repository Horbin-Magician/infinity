import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GridNav } from '@/core/nav/GridNav';

/** Glazed half-round tiles, a raised spine and a bronze verge. Local Y=0 meets the wall cap. */
export function manorRoof(span: number, depth: number, tip: 'flat' | 'end' | 'gate'): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const tint = new THREE.Color();
  const append = (geo: THREE.BufferGeometry, color: number) => {
    const part = geo.index ? geo.toNonIndexed() : geo;
    const position = part.getAttribute('position');
    const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i);
      const edge = tip === 'end' ? x / span + 0.5 : tip === 'gate' ? Math.abs(2 * x / span) : 0;
      // Sweep the tips up, keeping the bottom of the gable firmly seated on the wall.
      const lift = Math.pow(Math.max(0, edge), 4) * (tip === 'gate' ? 0.17 : 0.29);
      position.setY(i, y + (y > 0 ? lift : 0));
      tint.setHex(color);
      if (geo.hasAttribute('shade')) tint.multiplyScalar(part.getAttribute('shade').getX(i));
      colors.setXYZ(i, tint.r, tint.g, tint.b);
    }
    part.deleteAttribute('shade');
    part.setAttribute('color', colors);
    part.computeVertexNormals();
    parts.push(part);
    if (part !== geo) geo.dispose();
  };

  const ribs = Math.round(span / 0.19);
  const tiles = new THREE.PlaneGeometry(span, depth, ribs * 5, 8).rotateX(-Math.PI / 2);
  const p = tiles.getAttribute('position');
  const shade = new THREE.BufferAttribute(new Float32Array(p.count), 1);
  const pitch = tip === 'gate' ? 0.18 : 0.31;
  // The last two transverse samples form the broad pan between roll tiles.
  for (let i = 0; i < p.count; i++) {
    const u = (i % (ribs * 5 + 1)) % 5;
    const v = Math.abs((2 * p.getZ(i)) / depth);
    p.setY(i, 0.07 + pitch * (1 - v) ** 1.7 + [0, 0.052, 0.057, 0, -0.01][u]!);
    shade.setX(i, [0.47, 1.22, 1, 0.57, 0.7][u]! * (0.9 + 0.22 * v));
  }
  tiles.setAttribute('shade', shade);
  append(tiles, 0x474f59);

  for (const side of [-1, 1]) {
    const fascia = new THREE.BoxGeometry(span, 0.1, 0.055, ribs);
    append(fascia.translate(0, 0.048, side * (depth / 2 - 0.025)), 0x602c25);
    const flashing = new THREE.BoxGeometry(span, 0.021, 0.033, ribs);
    append(flashing.translate(0, 0.037, side * (depth / 2 - 0.008)), 0xc39550);
    for (let i = 0; i < ribs; i++) {
      const tile = new THREE.CircleGeometry(0.048, 7);
      const x = span * ((i + 0.3) / ribs - 0.5);
      append(tile.rotateY(side === 1 ? 0 : Math.PI).translate(x, 0.079, side * (depth / 2 + 0.004)), 0x424049);
    }
  }
  const spine = new THREE.CylinderGeometry(0.08, 0.08, span, 7, ribs);
  append(spine.rotateZ(Math.PI / 2).translate(0, pitch + 0.106, 0), 0x39363e);
  append(new THREE.BoxGeometry(span, 0.025, 0.09, ribs).translate(0, pitch + 0.176, 0), 0x995f37);

  for (const side of tip === 'gate' ? [-1, 1] : tip === 'end' ? [1] : []) {
    const x = side * (span / 2 - 0.018);
    // Fan-shaped rain board closes the exposed gable under the upturned last row.
    const board = new THREE.PlaneGeometry(depth, 1, 8, 1);
    const pos = board.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const v = Math.abs((2 * pos.getX(i)) / depth);
      pos.setY(i, pos.getY(i) > 0 ? 0.084 + pitch * (1 - v) ** 1.7 : -0.01);
    }
    append(board.rotateY(side * Math.PI / 2).translate(x, 0, 0), 0x522b26);
    const finial = new THREE.ConeGeometry(0.086, 0.29, 6).rotateZ(-0.29 * side);
    append(finial.translate(x - side * 0.035, pitch + 0.23, 0), 0x95643e);
  }
  const combined = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  const roof = new THREE.Mesh(combined, new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: 0.24, roughness: 0.39,
  }));
  roof.receiveShadow = true;
  return roof;
}

/** One continuous roof along the dominant wall axis. Only exposed run ends lift. */
export function addManorRoofs(parent: THREE.Group, nav: GridNav): void {
  const straight: THREE.Matrix4[] = [], ends: THREE.Matrix4[] = [];
  const wall = (x: number, z: number) => nav.inBounds(x, z) && nav.getTile(x, z) === 'wall';
  for (let z = 0; z < nav.height; z++) {
    for (let x = 0; x < nav.width; x++) {
      if (!wall(x, z)) continue;
      const west = wall(x - 1, z), east = wall(x + 1, z);
      const north = wall(x, z - 1), south = wall(x, z + 1);
      const horizontal = Number(west) + Number(east) >= Number(north) + Number(south);
      const start = horizontal ? west : north, end = horizontal ? east : south;
      const yaw = (horizontal ? 0 : -Math.PI / 2) + (start ? 0 : Math.PI);
      const center = nav.gridToWorldCenter(x, z);
      (start && end ? straight : ends).push(
        new THREE.Matrix4().makeRotationY(yaw).setPosition(center.x, 2.42, center.z)
      );
    }
  }
  for (const batch of [straight, ends]) {
    if (!batch.length) continue;
    const roof = manorRoof(nav.tileSize, nav.tileSize, batch === ends ? 'end' : 'flat');
    const instances = new THREE.InstancedMesh(roof.geometry, roof.material, batch.length);
    instances.name = batch === ends ? 'raised_eaves' : 'glazed_tiles';
    batch.forEach((matrix, i) => instances.setMatrixAt(i, matrix));
    instances.receiveShadow = true;
    parent.add(instances);
  }
}
