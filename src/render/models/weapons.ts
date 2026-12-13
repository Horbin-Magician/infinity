import { buildRelic, relicIds, type RelicId } from './relics';
import * as THREE from 'three';
import { bevelBox, plate, detail, tube, batchDetails } from './craft';
import { enableShadows } from './materials';

export type KnownWeaponId =
  | RelicId
  | 'pistol_9mm'
  | 'shotgun_pump'
  | 'fire_axe'
  | 'vibro_blade'
  | 'cinnabar_revolver'
  | 'peachwood_sword';

function buildPistol9mm(): THREE.Group {
  const g = new THREE.Group();
  const gunmetal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.85 });
  const darkPolymer = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.2 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.92 });
  const laserMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 3.0,
  });

  // Slide
  const slide = new THREE.Mesh(bevelBox(0.36, 0.085, 0.068), gunmetal);
  slide.position.set(0.14, 0.055, 0);
  g.add(slide);

  // Lower receiver rail
  const frame = new THREE.Mesh(bevelBox(0.32, 0.045, 0.06), darkPolymer);
  frame.position.set(0.12, 0.005, 0);
  g.add(frame);

  // Extended suppressor/muzzle barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.18, 10), steel);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0.39, 0.052, 0);
  g.add(barrel);

  // Angled pistol grip
  const grip = new THREE.Mesh(bevelBox(0.085, 0.16, 0.056), darkPolymer);
  grip.position.set(0.01, -0.075, 0);
  grip.rotation.z = 0.24;
  g.add(grip);

  // Underbarrel tactical laser module
  const laserBody = new THREE.Mesh(bevelBox(0.11, 0.036, 0.046), darkPolymer);
  laserBody.position.set(0.24, -0.026, 0);
  g.add(laserBody);

  const laserEmitter = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.02, 8), laserMat);
  laserEmitter.rotation.z = Math.PI / 2;
  laserEmitter.position.set(0.3, -0.026, 0);
  g.add(laserEmitter);

  // Rear glowing tritium sights
  const sight = new THREE.Mesh(bevelBox(0.02, 0.02, 0.048), laserMat);
  sight.position.set(-0.02, 0.105, 0);
  g.add(sight);

  enableShadows(g);
  return g;
}

function buildShotgunPump(): THREE.Group {
  const g = new THREE.Group();
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x3f4956, roughness: 0.35, metalness: 0.85 });
  const receiverMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
  const stockMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.78, metalness: 0.15 });
  const shellRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, metalness: 0.2 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.85 });

  // Heavy stock
  const stock = new THREE.Mesh(bevelBox(0.26, 0.11, 0.068), stockMat);
  stock.position.set(-0.16, -0.02, 0);
  stock.rotation.z = 0.1;
  g.add(stock);

  // Receiver
  const receiver = new THREE.Mesh(bevelBox(0.28, 0.11, 0.085), receiverMat);
  receiver.position.set(0.09, 0.035, 0);
  g.add(receiver);

  // Side shell saddle (4 red shells)
  for (let i = 0; i < 4; i++) {
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.055, 8), shellRed);
    shell.position.set(0.02 + i * 0.04, 0.038, 0.052);
    g.add(shell);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.015, 8), brassMat);
    cap.position.set(0.02 + i * 0.04, 0.068, 0.052);
    g.add(cap);
  }

  // Main upper barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.56, 12), barrelMat);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0.5, 0.068, 0);
  g.add(barrel);

  // Underbarrel tubular magazine
  const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.48, 10), receiverMat);
  magTube.rotation.z = Math.PI / 2;
  magTube.position.set(0.46, 0.012, 0);
  g.add(magTube);

  // Ribbed pump forend
  const forend = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.22, 10), stockMat);
  forend.rotation.z = Math.PI / 2;
  forend.position.set(0.42, 0.012, 0);
  g.add(forend);

  // Front bead sight
  const bead = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 2.2 })
  );
  bead.position.set(0.76, 0.102, 0);
  g.add(bead);

  enableShadows(g);
  return g;
}

function buildFireAxe(): THREE.Group {
  const g = new THREE.Group();
  const haftMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.58, metalness: 0.15 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85, metalness: 0.1 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.88 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.96 });

  // Long haft extending forward along +X
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.96, 10), haftMat);
  haft.rotation.z = Math.PI / 2;
  haft.position.set(0.32, 0.02, 0);
  g.add(haft);

  // Black rubberized grip wrap
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.036, 0.28, 10), gripMat);
  grip.rotation.z = Math.PI / 2;
  grip.position.set(-0.02, 0.02, 0);
  g.add(grip);

  // Steel collar
  const collar = new THREE.Mesh(bevelBox(0.11, 0.1, 0.085), headMat);
  collar.position.set(0.72, 0.02, 0);
  g.add(collar);

  // Heavy painted red/steel axe blade flaring downward/sideways for top-down readability
  const bladeBody = new THREE.Mesh(
    plate([[-0.08,-0.12],[0.06,-0.1],[0.14,0.13],[0.07,0.16],[-0.12,0.12]],0.045).rotateX(Math.PI/2),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.65 })
  );
  bladeBody.position.set(0.74, 0.02, 0.14);
  bladeBody.rotation.y = 0.12;
  g.add(bladeBody);

  // Gleaming forged cutting bevel
  const bevel = new THREE.Mesh(plate([[-0.12,-0.035],[0.14,-0.025],[0.12,0.035],[-0.13,0.025]],0.018).rotateX(Math.PI/2), edgeMat);
  bevel.position.set(0.75, 0.02, 0.27);
  bevel.rotation.y = 0.14;
  g.add(bevel);

  // Rear breach pick spike
  const pick = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.22, 6), headMat);
  pick.rotation.x = -Math.PI / 2;
  pick.position.set(0.72, 0.02, -0.15);
  g.add(pick);

  enableShadows(g);
  return g;
}

function buildVibroBlade(): THREE.Group {
  const g = new THREE.Group();
  const hiltMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.7 });
  const spineMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.92 });
  const energyMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 3.4,
    roughness: 0.15,
    metalness: 0.4,
  });

  // Cybernetic grip
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.26, 10), hiltMat);
  hilt.rotation.z = Math.PI / 2;
  hilt.position.set(-0.04, 0.02, 0);
  g.add(hilt);

  // Angular crossguard
  const guard = new THREE.Mesh(bevelBox(0.06, 0.14, 0.18), spineMat);
  guard.position.set(0.11, 0.02, 0);
  g.add(guard);

  // High-frequency oscillator cell on guard
  const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 8), energyMat);
  cell.rotation.z = Math.PI / 2;
  cell.position.set(0.2, 0.055, 0);
  g.add(cell);

  // Heavy dark alloy blade spine
  const spine = new THREE.Mesh(plate([[-0.42,-0.04],[0.32,-0.04],[0.51,0.015],[0.32,0.04],[-0.42,0.04]],0.028).rotateX(Math.PI/2), spineMat);
  spine.position.set(0.54, 0.02, -0.015);
  g.add(spine);

  // Glowing cyan vibro-plasma cutting edge
  const edge = new THREE.Mesh(bevelBox(0.86, 0.018, 0.048), energyMat);
  edge.position.set(0.56, 0.02, 0.04);
  g.add(edge);

  // Tapered tanto tip
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.2, 4), energyMat);
  tip.rotation.z = -Math.PI / 2;
  tip.rotation.x = Math.PI / 4;
  tip.scale.set(0.35, 1, 1);
  tip.position.set(1.06, 0.02, 0.015);
  g.add(tip);

  enableShadows(g);
  return g;
}

function buildCinnabarRevolver(): THREE.Group {
  const g = new THREE.Group();
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.32, metalness: 0.88 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.9 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5c1d1d, roughness: 0.65, metalness: 0.15 });
  const cinnabar = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 3.0,
    roughness: 0.25,
  });

  // Curved rosewood grip
  const grip = new THREE.Mesh(bevelBox(0.095, 0.17, 0.058), wood);
  grip.position.set(-0.02, -0.075, 0);
  grip.rotation.z = 0.34;
  g.add(grip);

  // Frame
  const frame = new THREE.Mesh(bevelBox(0.24, 0.1, 0.062), darkIron);
  frame.position.set(0.12, 0.035, 0);
  g.add(frame);

  // Fluted 6-chamber revolving cylinder
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.12, 12), brass);
  cylinder.rotation.z = Math.PI / 2;
  cylinder.position.set(0.13, 0.045, 0);
  g.add(cylinder);

  // Glowing cinnabar rune ring around cylinder
  const runeRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.01, 6, 16), cinnabar);
  runeRing.rotation.y = Math.PI / 2;
  runeRing.position.set(0.13, 0.045, 0);
  g.add(runeRing);

  // Elongated octagonal barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.38, 8), darkIron);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0.4, 0.065, 0);
  g.add(barrel);

  // Glowing cinnabar inlay rib along top of barrel
  const rib = new THREE.Mesh(bevelBox(0.35, 0.018, 0.022), cinnabar);
  rib.position.set(0.39, 0.096, 0);
  g.add(rib);

  // Brass muzzle crown
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.04, 10), brass);
  muzzle.rotation.z = Math.PI / 2;
  muzzle.position.set(0.59, 0.065, 0);
  g.add(muzzle);

  // Hanging red talisman charm under barrel
  const charm = new THREE.Mesh(bevelBox(0.035, 0.12, 0.012), cinnabar);
  charm.position.set(0.45, -0.02, 0);
  charm.rotation.z = -0.18;
  g.add(charm);

  enableShadows(g);
  return g;
}

function buildPeachwoodSword(): THREE.Group {
  const g = new THREE.Group();
  const peachwood = new THREE.MeshStandardMaterial({ color: 0x9a4b1f, roughness: 0.52, metalness: 0.12 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.88 });
  const cord = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.78, metalness: 0.1 });
  const jadeGlow = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });

  // Cord-wrapped hilt
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.25, 10), cord);
  hilt.rotation.z = Math.PI / 2;
  hilt.position.set(-0.05, 0.02, 0);
  g.add(hilt);

  // Brass pommel + red tassel
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), brass);
  pommel.position.set(-0.2, 0.02, 0);
  g.add(pommel);

  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.18, 6), cord);
  tassel.rotation.z = 0.65;
  tassel.position.set(-0.29, -0.05, 0);
  g.add(tassel);

  // Ornate Daoist cloud-scroll brass crossguard
  const guardMain = new THREE.Mesh(bevelBox(0.065, 0.055, 0.24), brass);
  guardMain.position.set(0.1, 0.02, 0);
  g.add(guardMain);

  const guardGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), jadeGlow);
  guardGem.position.set(0.11, 0.05, 0);
  g.add(guardGem);

  // Carved double-edged peachwood jian blade
  const blade = new THREE.Mesh(plate([[-0.46,-0.045],[0.29,-0.035],[0.56,0],[0.29,0.035],[-0.46,0.045]],0.024).rotateX(Math.PI/2), peachwood);
  blade.position.set(0.58, 0.02, 0);
  g.add(blade);

  // Glowing inlaid jade thunder-talisman rune strip down center ridge
  const runeLine = new THREE.Mesh(bevelBox(0.84, 0.03, 0.026), jadeGlow);
  runeLine.position.set(0.56, 0.02, 0);
  g.add(runeLine);

  // Leaf-shaped sword point
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), peachwood);
  tip.rotation.z = -Math.PI / 2;
  tip.scale.set(0.32, 1, 1);
  tip.position.set(1.14, 0.02, 0);
  g.add(tip);

  enableShadows(g);
  return g;
}

/**
 * Creates a container group holding all distinct weapon models so weapon switching
 * is instant with zero GC / geometry allocation at runtime.
 */
export function createWeaponMount(): THREE.Group {
  const mount = new THREE.Group();
  mount.name = 'player_weapon';

  const builders: Record<Exclude<KnownWeaponId, RelicId>, () => THREE.Group> = {
    pistol_9mm: buildPistol9mm,
    shotgun_pump: buildShotgunPump,
    fire_axe: buildFireAxe,
    vibro_blade: buildVibroBlade,
    cinnabar_revolver: buildCinnabarRevolver,
    peachwood_sword: buildPeachwoodSword,
  };

  for (const [id, fn] of Object.entries(builders)) {
    const wep = fn();
    enrichWeapon(wep, id);
    wep.name = `weapon_model_${id}`;
    wep.visible = id === 'pistol_9mm';
    mount.add(wep);
  }

  for (const id of relicIds) {
    const model = buildRelic(id);
    model.name = 'weapon_model_' + id;
    model.visible = false;
    mount.add(model);
  }
  mount.userData.activeWeaponId = 'pistol_9mm';
  return mount;
}

export function setActiveWeaponModel(playerGroup: THREE.Group, weaponId: string): void {
  const mount = playerGroup.getObjectByName('player_weapon');
  if (!mount) return;
  if (mount.userData.activeWeaponId === weaponId) return;

  const targetName = `weapon_model_${weaponId}`;
  let matched = false;
  for (const child of mount.children) {
    const isTarget = child.name === targetName;
    child.visible = isTarget;
    if (isTarget) matched = true;
  }
  if (!matched) {
    const fallback = mount.getObjectByName('weapon_model_pistol_9mm');
    if (fallback) fallback.visible = true;
  }
  mount.userData.activeWeaponId = weaponId;
}

/** Functional silhouette details survive beveling and distinguish the six loadouts. */
function enrichWeapon(weapon: THREE.Group, id: string): void {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x101b22, roughness: 0.8 });
  const steel = new THREE.MeshStandardMaterial({
    color: 0x9faeac,
    roughness: 0.4,
    metalness: 0.65,
  });
  const gold = new THREE.MeshStandardMaterial({ color: 0xbba06c, roughness: 0.45, metalness: 0.7 });
  if (id === 'pistol_9mm' || id === 'cinnabar_revolver' || id === 'shotgun_pump') {
    const shotgun = id === 'shotgun_pump',
      revolver = id === 'cinnabar_revolver';
    const x = shotgun ? 0.785 : revolver ? 0.615 : 0.485,
      y = shotgun ? 0.068 : revolver ? 0.065 : 0.052;
    const bore = detail(g, new THREE.CircleGeometry(shotgun ? 0.021 : 0.017, 12), dark, x, y, 0);
    bore.rotation.y = Math.PI / 2;
    tube(
      g,
      [
        [0.03, -0.03, -0.032],
        [0.06, -0.1, -0.032],
        [0.16, -0.1, -0.032],
        [0.2, -0.02, -0.032],
      ],
      0.009,
      revolver ? gold : steel
    );
    for (let i = 0; i < 5; i++) {
      if (shotgun) {
        const rib = detail(
          g,
          new THREE.TorusGeometry(0.043, 0.005, 4, 10),
          steel,
          0.34 + i * 0.04,
          0.012,
          0
        );
        rib.rotation.y = Math.PI / 2;
      } else
        for (const side of [-1, 1])
          detail(
            g,
            bevelBox(0.01, 0.05, 0.006),
            revolver ? gold : steel,
            0.015 + i * 0.024,
            0.055,
            side * 0.037
          );
    }
    if (revolver)
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        detail(
          g,
          bevelBox(0.08, 0.014, 0.014),
          dark,
          0.13,
          0.045 + Math.cos(a) * 0.055,
          Math.sin(a) * 0.055
        );
      }
  } else {
    for (let i = 0; i < 7; i++) {
      const wrap = detail(
        g,
        new THREE.TorusGeometry(0.033, 0.005, 4, 8),
        id === 'peachwood_sword' ? gold : steel,
        -0.14 + i * 0.032,
        0.02,
        0
      );
      wrap.rotation.y = Math.PI / 2;
    }
    if (id === 'peachwood_sword')
      for (let i = 0; i < 5; i++) {
        const rune = detail(g, bevelBox(0.018, 0.008, 0.06), gold, 0.3 + i * 0.115, 0.04, 0);
        rune.rotation.y = (i % 2 ? 1 : -1) * 0.3;
      }
    if (id === 'vibro_blade')
      for (let i = 0; i < 5; i++)
        detail(g, bevelBox(0.05, 0.008, 0.015), steel, 0.25 + i * 0.12, 0.041, -0.02);
  }
  batchDetails(g);
  enableShadows(g);
  weapon.add(g);
}
