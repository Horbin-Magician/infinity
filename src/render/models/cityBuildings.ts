import * as THREE from 'three';
import type { Building } from '@/core/city/CityMap';
import type { GridNav } from '@/core/nav/GridNav';
import { STRUCTURES } from '@/data/dungeons/city';
import { createRng } from '@/core/math/vec2';
import { clockFace, signGeometry, storeColor } from './streetPaint';
import { getSoftGlowTexture } from './materials';
import { shopRoof, streetFront, wardRoof } from './wardRoofs';
import { fitInterior, fractureScars } from './cityDetails';

const dark = 0x202632, steel = 0x485468, glass = 0x192534, edge = 0x899098;
const cladding = [0x61727a, 0x885b50, 0x536173, 0x686775, 0x62756d, 0x716567];

// Keep each facade independently removable but batch all of its solid
// details. Pieces are local to the building, so collapse is a single transform.
export class Pieces {
  private parts: { matrix: THREE.Matrix4; color: number }[] = [];
  private dummy = new THREE.Object3D();
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw = 0, tilt = 0, roll = 0) {
    const dummy = this.dummy;
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(tilt, yaw, roll);
    dummy.updateMatrix();
    this.parts.push({ matrix: dummy.matrix.clone(), color });
  }
  bake(parent: THREE.Object3D, material: THREE.Material, cube: THREE.BoxGeometry, shadows = true) {
    if (!this.parts.length) return;
    const result = new THREE.InstancedMesh(cube, material, this.parts.length);
    const color = new THREE.Color();
    this.parts.forEach(({ matrix, color: hex }, i) => {
      result.setMatrixAt(i, matrix);
      result.setColorAt(i, color.setHex(hex));
    });
    result.castShadow = result.receiveShadow = shadows;
    parent.add(result);
    return result;
  }
}

export function pool(color: number, w: number, d: number, intensity: number) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({
    map: getSoftGlowTexture(), color, transparent: true, blending: THREE.AdditiveBlending,
    opacity: intensity, depthWrite: false, toneMapped: false,
  }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function cityBuilding(b: Building, nav: GridNav, signage: THREE.Material, cube: THREE.BoxGeometry) {
  const rng = createRng(b.id + 1109);
  const root = new THREE.Group(), structure = new THREE.Group(), roof = new THREE.Group();
  const s = nav.tileSize, w = b.w * s, d = b.h * s;
  const h = STRUCTURES[b.tier]!.height;
  const front = d / 2, side = w / 2;
  const door = (b.doorX + .5 - b.gx - b.w / 2) * s;
  const gap = b.w > 7 ? 2 * s : s;
  const mid = door - (gap - s) / 2;
  const tone = cladding[(b.ward + b.plot * 3) % cladding.length]!;
  const glow = storeColor(b);
  const shell = new Pieces(), lit = new Pieces(), top = new Pieces(), skyline = new Pieces(), bits = new Pieces();
  root.position.set((b.gx + b.w / 2) * s, 0, (b.gz + b.h / 2) * s);
  structure.add(roof);
  root.add(structure);
  const stone = new THREE.MeshStandardMaterial({ roughness: .71, metalness: .16 });
  const light = new THREE.MeshBasicMaterial({ toneMapped: false });
  // Solid footprint, lintels and pilasters agree exactly with the nav grid.
  for (const idx of b.walls) {
    const x = (idx % nav.width - b.gx + .5) * s - side;
    const z = (Math.floor(idx / nav.width) - b.gz + .5) * s - front;
    const perimeter = Math.abs(x) > side - s || Math.abs(z) > front - s;
    const y = perimeter ? h : 1.05;
    shell.box(x, y / 2, z, s, y, s, tone);
    shell.box(x, .15, z, s + .035, .3, s + .035, dark);
    shell.box(x, y, z, s + .04, .12, s + .04, steel);
    if (Math.abs(x) > side - s && Math.abs(z) <= front - s) {
      const sign = Math.sign(x), sx = sign * side;
      shell.box(sx, h * .5, z - .67, .16, h, .12, steel);
      shell.box(sx, h * .58, z, .045, h * .55, 1.15, glass);
      for (const i of [-1, 1]) {
        const pane = rng() < .22 ? lit : shell;
        pane.box(sx + .038 * sign, h * .58, z + .26 * i, .05, h * .44, .45, pane === lit ? glow : 0x335264);
      }
      shell.box(sx, h * .28, z, .22, .08, 1.28, edge);
    }
    if (z > front - s && Math.abs(x) < side - s) {
      shell.box(x, h * .5, front, 1.33, h * .66, .07, glass);
      for (const i of [-1, 1]) {
        const pane = rng() < (b.shop ? .75 : .32) ? lit : shell;
        pane.box(x + i * .295, h * .52, front + .045, .52, h * .5, .05, pane === lit ? glow : 0x364755);
      }
      for (let j = 0; j < 5; j++) shell.box(x, h * (.29 + j * .115), front + .09, 1.35, .052, .06, steel);
      shell.box(x, h * .2, front + .08, 1.38, .14, .2, edge);
    }
    if (z < -front + s && Math.abs(x) < side - s) {
      shell.box(x, .73, z + s/2, 1.18, 1.46, .28, dark);
      for (let i = 0; i < 3; i++) shell.box(x, .32 + i*.45, z + s/2 + .16, 1.16, .055, .21, edge);
      if (rng() < .32) lit.box(x, 1.28, z + s/2 + .16, .79, .07, .06, glow);
    }
  }
  const floor = new Pieces();
  floor.box(0, .011, 0, w, .022, d, 0x343d47);
  for (let i = 0; i < b.w; i++) floor.box(i*s - side, .029, 0, .022, .01, d, 0x697078);
  for (let j = 0; j < b.h; j++) floor.box(0, .029, j*s - front, w, .01, .022, 0x697078);
  fitInterior(b, floor, shell, lit, side, front, s, glow);
  floor.bake(root, new THREE.MeshStandardMaterial({ roughness: .9 }), cube, false);
  // Flat parapet, service hatch, air ducts, rooftop water tank or skylight.
  top.box(0, h + .08, 0, w + .12, .16, d + .1, b.nest ? 0x432c39 : [0x434947,0x463e45,0x394755][b.tier]!);
  for (const sign of [-1, 1]) {
    top.box(0, h + .28, sign * front, w, .32, .18, edge);
    top.box(sign * side, h + .28, 0, .2, .32, d, edge);
    shell.box(sign*(side - .07), h/2, front + .03, .24, h + .12, .19, steel);
    shell.box(mid + sign * (gap / 2 + .06), h*.5, front, .15, h, .14, dark);
    lit.box(mid + sign * (gap / 2 + .06), h*.5, front + .08, .06, h*.78, .06, glow);
  }
  for (let i = 0; i < w - .9; i += .84) top.box(i - side + .4, h + .17, 0, .042, .042, d - .1, steel);
  const tx = -side + 1.6, tz = -front + 1.6;
  if (b.plot !== 4) for (let i = 0; i < 2; i++) {
    top.box(tx + i*2, h+.52, tz, 1.65, .66, 1.43, edge);
    for (let k = 0; k < 7; k++) top.box(tx + i*2, h+.856, tz + k*.14-.42, 1.2, .025, .09, dark);
  }
  if (b.plot !== 4) {
    top.box(tx + 1.9, h+.32, tz + 1.9, 5, .3, .43, steel);
    top.box(tx + 4.1, h+.32, tz + 1.04, .45, .3, 1.42, steel);
  }
  if (b.plot === 4) {
    wardRoof(b.ward, top, skyline, h+.2);
  } else if (b.nest) {
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      const length = 1 + rng()*2.42;
      const x = Math.cos(a)*1.54, z = Math.sin(a)*1.54;
      top.box(x, h+1, z, length, .34, .38, 0x732431, -a, 0, -.4);
      skyline.box(x, h+1.18, z, length+.06, .065, .093, 0xf8563b, -a, 0, -.4);
    }
    for (let i=0; i<12; i++) {
      const x = (rng()-.5)*1.8, z = (rng()-.5)*1.8;
      top.box(x, h+1.12, z, .75, 1.44+rng()*1.64, .85, 0x95343c, i*.27, .23, x*.41);
    }
  } else if (b.shop || b.plot % 2 === 0) {
    shopRoof(b, top, skyline, h+.2);
  } else {
    top.box(1.8, h+.6, .6, 1.75, .84, 1.75, 0x876753);
    for (const i of [0,1]) top.box(1.8, h+.34+i*.48, .6, 1.81, .09, 1.81, dark);
    top.box(1.8, h+1.06, .6, 1.86, .13, 1.86, 0x714a3c);
  }
  // Individual canopies and signs. The pitch lets the lettering read from above.
  const awning = b.shop ? w - 1.4 : Math.min(w - 2, gap + 2.2);
  const band = b.shop ? 18 : 8;
  for (let i = 0; i < band; i++) {
    const x = mid - awning/2 + (i + .5) * awning / band;
    const color = b.shop ? (i%2 ? glow : 0xe9dabe) : steel;
    shell.box(x, h-.1, front+.42, awning/band, .095, 1.25, color, 0, .25);
    shell.box(x, h-.38, front+1, awning/band, .21, .08, color);
  }
  const sign = new THREE.Mesh(signGeometry(b), signage);
  sign.position.set(mid, h+.43, front+.47);
  sign.rotation.x = -.74;
  structure.add(sign);
  top.box(mid, h+.37, front+.36, b.plot === 4 ? 4.94 : 3.58, b.plot === 4 ? 1.38 : 1, .14, dark, 0, -.74);
  const wash = pool(glow, b.shop ? 8 : 5, 5, b.shop ? .5 : .24);
  wash.position.set(mid, .062, front + 1.4);
  structure.add(wash);
  for (let i = 0; i < 32; i++) {
    const x = mid + (rng() - .5) * 3;
    lit.box(x, .04, front + rng() * 3.6, rng()*.32+.04, .009, .013, glow);
  }
  if (b.nest) {
    for (let i = 0; i < 8; i++) {
      const x = (i%2 ? 1 : -1)*(side - 1.2) + rng()*.4;
      shell.box(x, 1.3, front + .16, .19, 2.65, .19, 0x6f282f, 0, 0, (rng()-.5)*.75);
      lit.box(x, 1.3, front + .28, .07, 1.88, .04, 0xf74935, 0, 0, (rng()-.5)*.75);
    }
  }
  if (b.ward === 4 && b.plot === 4) {
    // The stopped clock is the first landmark the player faces.
    top.box(0,h+1.7,.9, 3.8, 3.3, 3.4, 0x655651);
    top.box(0,h+3.42,.9,4.12,.25,3.75,0x253b45);
    top.box(0,h+3.73,.9,3.3,.42,3,0x467077);
    for (let i=0; i<7; i++) top.box(0,h+4+i*.22,.9,2.84-i*.36,.24,2.84-i*.36,0x39575c);
    top.box(0,h+5.8,.9,.09,1.4,.09,0xc39755);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(1.48, 48), new THREE.MeshBasicMaterial({ map: clockFace(), toneMapped: false }));
    dial.position.set(0, h+2, 3.1);
    dial.rotation.x = -.35;
    roof.add(dial);
  }
  streetFront(b, shell, lit, side, front, h, glow);
  // Street lamps with a warm foot of light on the wet paving.
  const pole = side - .56;
  shell.box(pole, 1.52, front+.7, .095, 3.04, .095, dark);
  shell.box(pole, .33, front+.7, .24, .66, .24, dark);
  shell.box(pole, 3, front+1.06, .09, .1, .83, dark);
  shell.box(pole, 2.86, front+1.53, .45, .33, .54, dark);
  lit.box(pole, 2.71, front+1.53, .41, .23, .5, 0xffda8b);
  const glowPool = pool(0xffb767, 4, 4.4, .35);
  glowPool.position.set(pole, .069, front+1.53);
  structure.add(glowPool);
  shell.bake(structure, stone, cube);
  lit.bake(structure, light, cube, false);
  top.bake(roof, stone, cube);
  skyline.bake(roof, light, cube, false);
  const facadeDamage = new Pieces(), roofDamage = new Pieces();
  fractureScars(b, facadeDamage, roofDamage, side, front, h);
  const cracks = facadeDamage.bake(structure, stone, cube, false)!;
  const gaps = roofDamage.bake(roof, stone, cube, false)!;
  cracks.visible = gaps.visible = false;
  // A second low silhouette remains after collapse, below every actor's feet.
  for (let i = 0; i < 85; i++) {
    const x = (rng()-.5)*w, z = (rng()-.5)*d;
    bits.box(x, .07, z, .2 + rng()*.88, .08+rng()*.25, .18+rng()*.38,
      i%4 ? tone : dark, rng()*Math.PI, rng()*.34, rng()*.25);
  }
  const rubble = bits.bake(root, stone, cube)!;
  rubble.visible = false;
  return { b, root, structure, roof, sign, rubble, cracks, gaps, stone, light, wash, glowPool, side, front, fallen: 0 };
}
