import * as THREE from 'three';
import type { CityPoint, CitySystem, Drop } from '@/core/city/CitySystem';
import { GUARD_RADIUS, LISTEN_RADIUS } from '@/core/city/Dispatch';
import { CARE_RADIUS } from '@/core/city/Care';
import { STRUCTURES } from '@/data/dungeons/city';
import { createRng } from '@/core/math/vec2';
import type { PlayerState } from '@/core/types';
import type { PlayerCutaway } from './PlayerCutaway';
import { cityBuilding, Pieces, pool } from './models/cityBuildings';
import { harbourWater, pavement, signAtlas } from './models/streetPaint';

export function siteColor(role: CityPoint['role']) {
  return { phone: 0xffc476, shop: 0x7de4ce, gate: 0xc2a6ff, pickup: 0x94bdff, delivery: 0x94bdff,
    incident: 0xff744d, work: 0xffce55, cache: 0xc1e4b4, lost: 0xf5baf7 }[role];
}
const ink = 0x18252e, iron = 0x4c5960, porcelain = 0xcbd7c8;
const DROP_COLORS: Record<Drop['kind'], number> = {
  core: 0xff4a34, med: 0xff7c76, tickets: 0xf7c95f, ammo: 0x93cbe3,
  spirit: 0x85f7cd, charge: 0xd99bff, shield: 0x628fff, rare: 0xffefb3,
};

function pointModel(role: CityPoint['role'], cube: THREE.BoxGeometry) {
  const root = new THREE.Group(), base = new Pieces(), lit = new Pieces();
  const color = siteColor(role);
  if (role === 'phone') {
    base.box(0,.09,0,.95,.18,.81,ink);
    base.box(0,.68,0,.43,1.2,.42,0x982d1d);
    base.box(0,1.44,-.1,.89,1.24,.62,0xc44526);
    base.box(0,1.46,.22,.69,.89,.09,ink);
    base.box(0,2.1,.04,1.05,.16,1,0xb23927);
    for (const j of [-1, 1]) {
      base.box(.41*j,1.5,.3,.065,1.11,.5,0xbb3319);
      base.box(-.18,1.44+j*.22,.37,.17,.15,.17,porcelain);
    }
    base.box(-.21,1.44,.42,.09,.42,.1,porcelain);
    for (let j=0; j<9; j++) base.box(.07+j%3*.077,1.25+Math.floor(j/3)*.09,.27,.055,.058,.04,edgeColor(j));
    lit.box(.14,1.67,.28,.28,.14,.05,color);
    lit.box(0,1.96,.33,.78,.135,.36,color);
  } else if (role === 'gate') {
    base.box(0,.1,0,2.36,.2,2,iron);
    for (let j=0; j<7; j++) base.box(0,.24-j*.02,j*.23-.69,1.93,.1,.21,ink);
    for (const i of [-1,1]) {
      base.box(i*1.07,.64,0,.13,1.22,1.98,ink);
      lit.box(i*1.07,1.24,0,.16,.06,2,color);
      lit.box(i*.32,.33,0,.8,.045,.15,color,-i*.65);
    }
  } else if (role === 'shop') {
    base.box(0,.54,0,1.52,1.08,.81,ink);
    base.box(0,1.08,0,1.68,.12,.97,0x975536);
    base.box(-.36,1.32,-.1,.62,.41,.36,iron);
    lit.box(-.36,1.34,.09,.51,.29,.03,color);
    lit.box(0,.86,.415,1.32,.09,.04,color);
    for (let i=0;i<4;i++) base.box(.14+i*.15,1.28,0,.11,.27,.32,i%2?0x99553a:porcelain);
    for (let i=0;i<4;i++) base.box(0,.26+i*.13,.41,1.29,.05,.03,iron);
  } else if (role === 'lost') {
    base.box(0,.39,0,.94,.7,.46,0x81533f);
    base.box(0,.7,0,.95,.13,.5,0xbb9161);
    for (const d of [-1,1]) {
      base.box(d*.23,.41,0,.095,.73,.52,ink);
      base.box(d*.16,.84,0,.063,.17,.08,0xa67a4e);
    }
    base.box(0,.94,0,.38,.06,.09,0xb6895d);
    lit.box(.23,.59,.28,.28,.28,.04,color,0,0,-.18);
    lit.box(0,.31,.25,.17,.14,.04,0xffc15f);
  } else if (role === 'delivery') {
    // Street hospital. A small bedside monitor faces the road.
    base.box(0,.58,0,1.96,.14,.96,iron);
    base.box(0,.69,0,1.94,.15,.87,porcelain);
    for(const x of [-.79,.79]) for(const z of [-.37,.37]) {
      base.box(x,.35,z,.07,.58,.07,iron);
      base.box(x,.1,z,.17,.17,.12,ink);
    }
    base.box(-.63,.82,0,.59,.16,.74,0xc6d2d5);
    base.box(-.68,.96,0,.39,.26,.38,0x3e2c28);
    base.box(-.605,1.04,0,.31,.14,.32,0xd0a187);
    base.box(.28,.91,0,1.22,.33,.75,0x548983);
    base.box(-.26,.99,0,.11,.28,.8,0x86b7b9);
    base.box(.94,1.1,-.44,.06,1.37,.06,iron);
    base.box(.94,1.66,-.44,.8,.58,.14,ink);
    lit.box(.94,1.67,-.35,.56,.12,.06,color);
    lit.box(.94,1.67,-.34,.12,.4,.06,color);
  } else if (role === 'work') {
    base.box(0,.38,0,.91,.76,.83,iron);
    base.box(0,1.04,0,1.05,.68,.55,ink);
    lit.box(0,1.07,.29,.87,.42,.035,color);
    base.box(-.4,1.64,0,.045,.62,.045,iron);
    lit.box(-.4,1.98,0,.12,.12,.12,color);
    for (let i=0;i<4;i++) base.box(0,.24+i*.11,.43,.7,.05,.03,ink);
  } else {
    const medical = role === 'pickup';
    base.box(0,.28,0,1,.53,.68,medical ? 0xe9efe8 : 0x5a6350);
    base.box(0,.52,0,1.07,.12,.73,iron);
    for (const x of [-.36, .36]) base.box(x,.3,0,.08,.58,.75,ink);
    lit.box(0,.59,0,.49,.043,.119,medical ? 0xe64141 : color);
    lit.box(0,.59,0,.12,.045,.48,medical ? 0xe64141 : color);
    lit.box(0,.33,.35,.35,.14,.026,color);
  }
  base.bake(root, new THREE.MeshStandardMaterial({ metalness: .24, roughness: .54 }), cube);
  lit.bake(root, new THREE.MeshBasicMaterial({ toneMapped: false }), cube, false);
  const glow = pool(color, 2.4, 2.4, .38);
  glow.position.y = .09;
  root.add(glow);
  const marker = new THREE.Mesh(new THREE.RingGeometry(.95, 1, 32), new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: .8, depthWrite: false, toneMapped: false,
  }));
  marker.rotation.x = -Math.PI/2;
  marker.position.y = .1;
  marker.name = 'ring';
  root.add(marker);
  return root;
}
function edgeColor(j: number) { return j === 4 ? 0xc47736 : 0xabb9aa; }

function cartModel(cube: THREE.BoxGeometry) {
  const body = new Pieces(), lit = new Pieces(), root = new THREE.Group();
  body.box(0,.36,0,1.14,.54,.77,0x167e86);
  body.box(-.16,.73,0,.71,.42,.68,porcelain);
  body.box(.43,.92,0,.09,1.12,.08,iron);
  for (const side of [-1,1]) {
    body.box(0,.22,side*.41,1.22,.34,.15,ink);
    for (let i=0; i<7; i++) body.box(i*.165-.5,.24,side*.49,.088,.19,.03,iron);
    lit.box(.51,.54,side*.19,.2,.1,.21,0xc5fff4);
  }
  lit.box(.43,1.47,0,.19,.19,.19,0x75fff3);
  body.bake(root, new THREE.MeshStandardMaterial(), cube);
  lit.bake(root, new THREE.MeshBasicMaterial(), cube, false);
  const wash = pool(0x53f0d0, 3, 3, .52);
  wash.position.y = .08;
  root.add(wash);
  return root;
}

// Reuse the small set of visible props as the camera moves or calls change.
// Baked scenery and the movement grid share the same building objects.
export class CityScene {
  readonly root = new THREE.Group();
  private readonly cube = new THREE.BoxGeometry(1,1,1);
  private readonly blocks;
  private readonly signage: THREE.MeshBasicMaterial;
  private readonly tide = harbourWater();
  private blackout = false;
  private readonly sprites = new Map<CityPoint['role'], THREE.Group[]>();
  private readonly items = new THREE.InstancedMesh(this.cube, new THREE.MeshBasicMaterial({ toneMapped: false }), 256);
  private readonly halos = new THREE.InstancedMesh(new THREE.RingGeometry(.81, 1, 24),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: .8, toneMapped: false, depthWrite: false }), 256);
  private readonly glints = new THREE.InstancedMesh(new THREE.CylinderGeometry(.02, .22, 1, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: .35, toneMapped: false, depthWrite: false,
      blending: THREE.AdditiveBlending }), 256);
  private readonly cart = cartModel(this.cube);
  private readonly ring = new THREE.Mesh(new THREE.RingGeometry(.993, 1, 112), new THREE.MeshBasicMaterial({
    transparent: true, opacity: .72, depthWrite: false, toneMapped: false,
  }));
  private readonly rain;
  private dummy = new THREE.Object3D();
  private color = new THREE.Color();

  constructor(private readonly city: CitySystem, private readonly cutaway: PlayerCutaway) {
    const { nav, buildings } = city;
    const w = nav.width*nav.tileSize, d = nav.height*nav.tileSize;
    const asphalt = pavement();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(w - 2*nav.tileSize, d - 2*nav.tileSize),
      new THREE.MeshStandardMaterial({ map: asphalt, roughness: .49, metalness: .23, bumpMap: asphalt, bumpScale: .026 }));
    ground.position.set(w/2,0,d/2);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.root.add(ground);
    const bay = new THREE.Mesh(new THREE.PlaneGeometry(w+76, d+76),
      new THREE.MeshBasicMaterial({ map: this.tide, toneMapped: false }));
    bay.rotation.x = -Math.PI / 2;
    bay.position.set(w/2, -.86, d/2);
    this.root.add(bay);
    const boundary = new Pieces();
    for (const z of [0,d]) for (let i=0; i<nav.width; i++) {
      const x = (i+.5)*nav.tileSize, az = z ? d-1 : 1;
      boundary.box(x,.58,az,nav.tileSize,1.16,.84,iron);
      boundary.box(x,1.2,az,nav.tileSize,.11,.86,i%2?0xf9b94c:ink);
      boundary.box(x,-.48,az,nav.tileSize,1,1.24,ink);
      if (i%7 === 2) boundary.box(x,.1,az,.43,2.75,1.65,0x674132);
    }
    for (const x of [0,w]) for (let i=0; i<nav.height; i++) {
      const z = (i+.5)*nav.tileSize, ax = x ? w-1 : 1;
      boundary.box(ax,.58,z,.84,1.16,nav.tileSize,iron);
      boundary.box(ax,1.2,z,.86,.11,nav.tileSize,i%2?0xf9b94c:ink);
      boundary.box(ax,-.48,z,1.24,1,nav.tileSize,ink);
      if (i%7 === 2) boundary.box(ax,.1,z,1.65,2.75,.43,0x674132);
    }
    boundary.bake(this.root, new THREE.MeshStandardMaterial(), this.cube);
    this.signage = new THREE.MeshBasicMaterial({ map: signAtlas(buildings), toneMapped: false });
    this.blocks = buildings.map(b => cityBuilding(b, nav, this.signage, this.cube));
    this.root.add(...this.blocks.map(b => b.root));
    for (const batch of [this.items, this.halos, this.glints]) {
      batch.frustumCulled = false;
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.root.add(batch);
    }
    this.ring.rotation.x = -Math.PI/2;
    this.root.add(this.cart, this.ring);
    const rng = createRng(177), vertices: number[] = [];
    for (let i = 0; i < 1650; i++) {
      const x = (rng() - .5)*42, z = (rng() - .5)*34, y = rng()*12;
      vertices.push(x,y,z,x+.065,y-.38,z);
    }
    const rain = new THREE.BufferGeometry();
    rain.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    this.rain = new THREE.LineSegments(rain, new THREE.LineBasicMaterial({
      color: 0xadd9f4, transparent: true, opacity: .13, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.root.add(this.rain);
    this.cutaway.attach(this.root);
  }

  update(player: PlayerState, dt: number, time: number, reduced: boolean) {
    const city = this.city;
    this.tide.offset.set(time*.008, time*.017);
    const blackout = city.incident?.type === 'blackout';
    if (this.blackout !== blackout) {
      this.blackout = blackout;
      this.signage.color.setScalar(blackout ? .32 : 1);
      for (const block of this.blocks) {
        // The red growths still glow when the street grid is down.
        block.light.color.setScalar(blackout && !block.b.nest ? .06 : 1);
        block.wash.visible = block.glowPool.visible = !blackout;
      }
    }
    for (const block of this.blocks) {
      const { root, structure, b, roof, rubble, side, front } = block;
      const dx = Math.abs(player.x - root.position.x) - side, dz = player.z - root.position.z;
      root.visible = dx < 32 && Math.abs(dz) < 30;
      if (!root.visible) continue;
      if (b.hp <= 0) {
        block.fallen = reduced ? 1 : Math.min(1, block.fallen + dt * 1.45);
        const sink = Math.min(1, block.fallen*1.38) ** 2;
        structure.position.y = -sink * (STRUCTURES[b.tier]!.height + .3);
        structure.rotation.z = .088 * sink;
        structure.visible = sink < 1;
        rubble.visible = block.fallen > .25;
        const flight = Math.max(0, (block.fallen-.25)/.75);
        rubble.scale.x = rubble.scale.z = .72 + .28 * flight;
        rubble.position.y = 2.2 * flight * (1-flight);
      }
      const inside = dx < 1.1 && dz > -front - 2.3 && dz < front + .48;
      roof.visible = !inside;
      block.sign.visible = !inside;
      const health = b.hp / b.maxHp;
      block.cracks.visible = health <= .67;
      block.gaps.visible = health <= .33;
      block.stone.emissive.setHex(b.flash > 0 && !reduced ? 0x643c22 : b.hp && health <= .33 ? 0x321008 : 0);
    }
    const used = new Map<CityPoint['role'], number>();
    for (const p of city.points) {
      if (p.completed || Math.abs(p.x-player.x) > 26 || Math.abs(p.z-player.z) > 20) continue;
      if ((p.role === 'cache' || p.role === 'lost') && !city.nav.isExplored(p.gridX,p.gridZ)) continue;
      const idx = used.get(p.role) ?? 0;
      let row = this.sprites.get(p.role);
      if (!row) this.sprites.set(p.role, row = []);
      if (!row[idx]) {
        const prop = pointModel(p.role, this.cube);
        // Street props are pooled lazily after the static buildings are attached.
        this.cutaway.attach(prop);
        row.push(prop);
        this.root.add(prop);
      }
      const prop = row[idx]!;
      used.set(p.role, idx + 1);
      prop.position.set(p.x, 0, p.z);
      prop.visible = true;
      const marker = prop.getObjectByName('ring')!;
      marker.visible = ['work','incident','delivery'].includes(p.role);
      marker.scale.setScalar(1 + Math.sin(time*3)*.1);
    }
    for (const [key, row] of this.sprites) for (let i = used.get(key) ?? 0; i < row.length; i++) row[i]!.visible = false;
    const cart = city.active?.cart;
    this.cart.visible = !!cart;
    const helping = city.care && city.parcel && Math.hypot(player.x - city.parcel.x, player.z - city.parcel.z) <= 12;
    this.ring.visible = !!city.active?.live || !!helping;
    if (cart) {
      this.cart.position.set(cart.x,0,cart.z);
      this.cart.rotation.y = -cart.angle;
    }
    if (helping) {
      this.ring.position.set(city.parcel!.x,.15,city.parcel!.z);
      this.ring.material.color.setHex(city.care!.ready ? 0x72ff96 : 0x94bdff);
      this.ring.scale.setScalar(CARE_RADIUS);
    } else if (cart) {
      this.ring.position.set(cart.x,.15,cart.z);
      this.ring.material.color.setHex(0x7ef4dc);
      this.ring.scale.setScalar(city.active?.silentCart ? 4 : 10);
    } else if (city.active?.live) {
      const p = city.mission!;
      this.ring.position.set(p.x,.13,p.z);
      this.ring.material.color.setHex(city.active.job.work === 'guard' ? 0xffbd54 : 0x82dbc9);
      this.ring.scale.setScalar(city.active.job.work === 'guard' ? GUARD_RADIUS : LISTEN_RADIUS);
    }
    let count = 0;
    for (const drop of city.drops) {
      if (Math.abs(drop.x-player.x)>25 || Math.abs(drop.z-player.z)>22 || count >= 256) continue;
      const size = drop.kind === 'core' ? .56 : drop.kind === 'rare' ? .4 : .31;
      const angle = time * 1.6 + drop.id;
      this.dummy.position.set(drop.x, .42 + size*.5 + Math.sin(angle*2)*.07, drop.z);
      this.dummy.rotation.set(.3, angle, .75);
      this.dummy.scale.set(size, size, size*.46);
      this.dummy.updateMatrix();
      this.items.setMatrixAt(count, this.dummy.matrix);
      this.items.setColorAt(count, this.color.setHex(DROP_COLORS[drop.kind]));
      this.dummy.position.set(drop.x, .25, drop.z);
      this.dummy.rotation.set(-Math.PI/2, 0, 0);
      this.dummy.scale.setScalar(size*1.28);
      this.dummy.updateMatrix();
      this.halos.setMatrixAt(count, this.dummy.matrix);
      this.halos.setColorAt(count, this.color);
      this.dummy.rotation.set(0,0,0);
      this.dummy.position.y = size*1.6 + .1;
      this.dummy.scale.set(size*2.1,size*3.2,size*2.1);
      this.dummy.updateMatrix();
      this.glints.setMatrixAt(count, this.dummy.matrix);
      this.glints.setColorAt(count++, this.color);
    }
    for (const batch of [this.items, this.halos, this.glints]) {
      batch.count = count;
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
    this.rain.visible = !reduced;
    this.rain.material.opacity = city.incident?.type === 'rain' ? .32 : .11;
    this.rain.position.set(player.x, 0, player.z);
    if (!reduced && dt) {
      const xyz = this.rain.geometry.getAttribute('position');
      for (let i=0; i<xyz.count; i+=2) {
        const y = (xyz.getY(i) + 12 - dt * 13) % 12;
        xyz.setY(i,y);
        xyz.setY(i+1,y-.38);
      }
      xyz.needsUpdate = true;
    }
  }
}
