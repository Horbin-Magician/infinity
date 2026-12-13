import * as THREE from "three";
import type { DungeonDef } from "@/data/schemas";
import type { GridNav } from "@/core/nav/GridNav";
import { batchDetails, bevelBox, detail, tube } from "./craft";
import { buildVessel, vesselSites } from "./hiveVessel";
import { finishMaterial } from "./surfaceFinish";

function surface(
  color: number,
  finish: "metal" | "stone" | "cloth",
  metalness = 0,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness: finish === "metal" ? 0.57 : 0.88,
  });
  finishMaterial(material, finish);
  return material;
}

/** Fixtures are cutaway wall inserts: the entire mesh remains on the blocked tile. */
export function buildWallFixture(theme: string, variant: number): THREE.Group {
  const g = new THREE.Group();
  const metal = surface(
    theme === "zero_express" ? 0x50655d : 0x4a5b5e,
    "metal",
    0.6,
  );
  const dark = surface(0x151e21, "metal", 0.35);
  const pale = surface(
    theme === "huaiyin_manor" ? 0x9b7150 : 0xa4aaa0,
    "metal",
    0.25,
  );
  const brass = surface(0x9d8050, "metal", 0.65);
  if (theme === "abyss_hive") {
    // Service cabinet and recessed research vessel, alternating along the room perimeter.
    detail(g, bevelBox(1.12, 1.68, 0.32), metal, 0, 1.04, -0.22);
    detail(g, bevelBox(0.91, 1.42, 0.035), dark, 0, 1.08, -0.039);
    if (variant % 2 === 0) {
      for (let row = 0; row < 5; row++) {
        detail(
          g,
          bevelBox(0.82, 0.17, 0.055),
          metal,
          0,
          0.54 + row * 0.25,
          -0.038,
        );
        for (let slot = 0; slot < 7; slot++)
          detail(
            g,
            bevelBox(0.035, 0.1, 0.018),
            dark,
            -0.29 + slot * 0.095,
            0.54 + row * 0.25,
            -0.011,
          );
        detail(
          g,
          bevelBox(0.027, 0.027, 0.02),
          pale,
          0.36,
          0.58 + row * 0.25,
          -0.011,
        );
      }
    } else {
      const glass = new THREE.MeshStandardMaterial({
        color: 0x355d59,
        roughness: 0.25,
        metalness: 0.25,
      });
      detail(g, bevelBox(0.6, 1.12, 0.03), glass, 0, 1.04, -0.018);
      for (const y of [0.46, 1.62])
        detail(g, bevelBox(0.73, 0.1, 0.08), pale, 0, y, -0.045);
      for (const side of [-1, 1])
        detail(g, bevelBox(0.065, 1.08, 0.08), pale, side * 0.36, 1.04, -0.045);
      for (let i = 0; i < 4; i++)
        detail(
          g,
          bevelBox(0.08, 0.015, 0.016),
          pale,
          -0.23,
          0.7 + i * 0.18,
          -0.007,
        );
    }
    tube(
      g,
      [
        [-0.55, 1.9, -0.13],
        [-0.43, 2.12, -0.13],
        [0.48, 2.12, -0.13],
        [0.58, 1.86, -0.13],
      ],
      0.045,
      pale,
    );
  } else if (theme === "huaiyin_manor") {
    const wood = surface(0x542d27, "stone");
    detail(g, bevelBox(1.16, 1.7, 0.22), wood, 0, 1.04, -0.14);
    detail(g, bevelBox(0.94, 1.4, 0.025), dark, 0, 1.08, -0.02);
    for (let row = 0; row < 3; row++) {
      detail(
        g,
        bevelBox(1.04, 0.045, 0.12),
        brass,
        0,
        0.47 + row * 0.46,
        -0.07,
      );
      for (const side of [-1, 1]) {
        const tablet = detail(
          g,
          bevelBox(0.22, 0.31, 0.035),
          wood,
          side * 0.24,
          0.66 + row * 0.46,
          -0.025,
        );
        tablet.rotation.z = side * 0.04;
        for (let line = 0; line < 3; line++)
          detail(
            g,
            bevelBox(0.08, 0.012, 0.015),
            pale,
            side * 0.24,
            0.61 + row * 0.46 + line * 0.05,
            -0.004,
          );
      }
    }
    detail(g, bevelBox(1.25, 0.08, 0.28), wood, 0, 1.93, -0.15);
  } else {
    // Upholstered wall panels, brass luggage rails and a maintenance clock.
    const velvet = surface(0x4e3937, "cloth");
    detail(g, bevelBox(1.18, 1.64, 0.18), brass, 0, 1.03, -0.12);
    detail(g, bevelBox(1.06, 1.45, 0.08), velvet, 0, 1.04, -0.05);
    for (const x of [-0.35, 0, 0.35])
      for (const y of [0.54, 0.94, 1.34])
        detail(g, new THREE.SphereGeometry(0.025, 6, 4), brass, x, y, -0.025);
    const clock = detail(
      g,
      new THREE.CylinderGeometry(0.22, 0.22, 0.035, 24),
      pale,
      0,
      1.65,
      -0.022,
    );
    clock.rotation.x = Math.PI / 2;
    detail(g, bevelBox(0.016, 0.17, 0.012), dark, 0, 1.71, -0.003);
    const hand = detail(
      g,
      bevelBox(0.13, 0.018, 0.012),
      dark,
      0.05,
      1.65,
      -0.003,
    );
    hand.rotation.z = 0.35;
    tube(
      g,
      [
        [-0.57, 1.99, -0.07],
        [-0.45, 2.12, -0.07],
        [0.45, 2.12, -0.07],
        [0.57, 1.99, -0.07],
      ],
      0.025,
      brass,
    );
  }
  batchDetails(g);
  // Even knobs and round joints stay behind the navigation boundary.
  g.position.z = -0.03;
  return g;
}

/** A double-happiness seal cut from straight strokes so the print is independent of installed fonts. */
function weddingSeal(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.translate(256, 238);
  ctx.fillStyle = "rgba(164,37,27,.35)";
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 4;
  for (const radius of [65, 73]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(23 * side, 0);
    ctx.fillRect(-22, -34, 44, 5);
    ctx.fillRect(-3, -41, 6, 19);
    ctx.fillRect(-17, -24, 34, 5);
    ctx.strokeRect(-15, -14, 30, 11);
    ctx.fillRect(-13, -1, 5, 9);
    ctx.fillRect(8, -1, 5, 9);
    ctx.fillRect(-23, 8, 46, 5);
    ctx.strokeRect(-16, 19, 32, 16);
    ctx.restore();
  }
  ctx.restore();
}

function floorArtwork(
  def: DungeonDef,
  room: DungeonDef["rooms"][number],
  index: number,
): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  if (def.id === "zero_express" && room.w > room.h * 4) return null; // Exposed decks have no carpet.
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const manor = def.id === "huaiyin_manor",
    train = def.id === "zero_express";
  let seed = (index + 1) * 713;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.strokeStyle = manor
    ? "rgba(131,99,65,.42)"
    : train
      ? "rgba(165,136,79,.52)"
      : "rgba(174,166,111,.52)";
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 468);
  if (train) {
    // The aisle runs along X, through the double doors at either end of the carriage.
    ctx.fillStyle = "rgba(83,26,25,.75)";
    ctx.fillRect(0, 150, 512, 212);
    ctx.fillStyle = "rgba(34,18,17,.56)";
    ctx.fillRect(0, 166, 512, 180);
    ctx.strokeStyle = "rgba(192,146,80,.64)";
    ctx.lineWidth = 2;
    for (const y of [159, 169, 344, 354]) ctx.strokeRect(-4, y, 520, 1);
    for (let x = 0; x < 512; x += 64) {
      ctx.save();
      ctx.translate(x, 256);
      ctx.scale(room.h / room.w, 1);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = "rgba(180,132,71,.39)";
      ctx.strokeRect(-12, -12, 24, 24);
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.restore();
      for (const y of [183, 329]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 27, y);
        ctx.lineTo(x + 32, y + (y < 256 ? 7 : -7));
        ctx.lineTo(x + 37, y);
        ctx.lineTo(x + 64, y);
        ctx.stroke();
      }
    }
  } else if (manor) {
    // Woodcut corners, curved rain cracks and scattered blossom petals on slate.
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      ctx.save();
      ctx.translate(256, 256);
      ctx.scale(sx, sy);
      ctx.translate(-234, -234);
      ctx.strokeStyle = "rgba(180,121,61,.52)";
      ctx.lineWidth = 2;
      ctx.strokeRect(9, 9, 38, 38);
      ctx.strokeRect(18, 18, 16, 16);
      ctx.strokeRect(0, 26, 26, 38);
      ctx.strokeRect(26, 0, 38, 26);
      ctx.restore();
    }
    if (room.w >= room.h * 0.75 && (index === 3 || index >= 6)) {
      ctx.save();
      ctx.translate(256, 0);
      ctx.scale(room.h / room.w, 1);
      ctx.translate(-256, 0);
      weddingSeal(ctx);
      ctx.restore();
    }
    for (let i = 0; i < 88; i++) {
      const side = i % 2 ? 1 : -1;
      const x = 256 + side * (192 + 35 * Math.sin(i * 0.4) + 16 * random());
      ctx.fillStyle = i % 3 ? "rgba(168,35,27,.72)" : "rgba(240,103,53,.52)";
      ctx.beginPath();
      ctx.ellipse(x, 42 + random() * 420, random() * 3 + 1, 1.65, random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(55,35,28,.7)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 16; i++) {
      let x = random() * 512,
        y = random() * 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 4; j++) {
        x += random() * 30 - 15;
        y += random() * 28;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else {
    // Directional markings and a quiet central service zone replace a uniform vent grid.
    ctx.fillStyle = "rgba(155,149,102,.48)";
    for (let y = 68; y < 460; y += 86) {
      ctx.beginPath();
      ctx.moveTo(42, y);
      ctx.lineTo(52, y - 12);
      ctx.lineTo(62, y);
      ctx.lineTo(52, y - 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.lineWidth = 2;
    ctx.setLineDash([9, 7]);
    ctx.strokeRect(155, 160, 202, 190);
    ctx.setLineDash([]);
    ctx.font = "bold 36px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`S${String(index + 1).padStart(2, "0")}`, 42, 57);
    ctx.font = "16px sans-serif";
    ctx.fillText(room.name, 42, 82);
  }
  // Thin, irregular scratches break up the ink and stencilled paint inside each decal.
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 520; i++) {
    ctx.fillStyle = "rgba(0,0,0,.46)";
    ctx.fillRect(random() * 512, random() * 512, 1 + random() * 16, 0.5 + random() * 1.3);
  }
  ctx.restore();
  // Localised stains, scuffs and paper ash; generated once, never randomised per frame.
  for (let i = 0; i < 70; i++) {
    const x = random() * 512,
      y = random() * 512,
      r = random() * 20 + 3;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(
      0,
      manor ? "rgba(23,14,13,.24)" : "rgba(12,19,17,.24)",
    );
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = manor ? "rgba(179,163,126,.35)" : "rgba(178,183,169,.12)";
    ctx.fillRect(random() * 512, random() * 512, random() * 9 + 1, 1);
  }
  // Each room carries traces of the last evacuation, procession or journey.
  const origin = 62 + random()*330;
  for (let i = 0; i < 14; i++) {
    ctx.save();
    if (manor) {
      ctx.translate(origin + random()*95, 30 + random()*445);
      ctx.rotate(random()*Math.PI);
      ctx.fillStyle = i % 3 ? "#a73723bd" : "#f9c47670";
      ctx.fillRect(-2, -6, 4, 12);
    } else if (train) {
      // Loose punched tickets beside the aisle.
      ctx.translate(24 + random() * 464, (i % 2 ? 143 : 369) + random() * 55 - 27);
      ctx.rotate(random()*Math.PI);
      ctx.fillStyle = "#d1ae7159";
      ctx.fillRect(-7,-3,14,6);
      ctx.fillStyle = "#3d2918ab";
      ctx.fillRect(2,-3,1,6);
    } else {
      // Paired boot prints fading to the edge of the service corridor.
      ctx.translate(origin+Math.sin(i*0.24)*30+(i%2)*9, 112+18*i);
      ctx.rotate(-Math.sin(i*0.24)*0.4+(i%2?0.17:-0.17));
      ctx.globalAlpha = 0.65-i*0.038;
      ctx.fillStyle = "#814336";
      ctx.fillRect(-3,-6,6,8);
      ctx.fillRect(-3,4,6,3);
    }
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Room storytelling uses decals and wall-space furniture, never invisible collision. */
export function buildRoomDressing(def: DungeonDef, nav: GridNav): THREE.Group {
  const root = new THREE.Group();
  root.name = "room_dressing";
  const fixtureFaces: string[] = [];
  root.userData.fixtureFaces = fixtureFaces;
  const dummy = new THREE.Object3D();
  const matrices: THREE.Matrix4[][] = [[], [], []];
  const vessels = def.id === "abyss_hive" ? vesselSites(nav) : new Set<string>();
  root.userData.vesselTiles = vessels;
  for (const cell of vessels) {
    const [gx, gz] = cell.split(",").map(Number);
    const center = nav.gridToWorldCenter(gx!, gz!);
    matrices[2]!.push(new THREE.Matrix4().makeTranslation(center.x, 0, center.z));
    for (const face of ["0,1", "0,-1", "1,0", "-1,0"])
      fixtureFaces.push(`${cell},${face}`);
  }
  def.rooms.forEach((room, index) => {
    const map = floorArtwork(def, room, index);
    if (map) {
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(
          room.w * nav.tileSize - 0.3,
          room.h * nav.tileSize - 0.3,
        ),
        new THREE.MeshStandardMaterial({
          map,
          transparent: true,
          depthWrite: false,
          roughness: 0.93,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      decal.rotation.x = -Math.PI / 2;
      decal.position.set(
        (room.x + room.w / 2) * nav.tileSize,
        0.018,
        (room.z + room.h / 2) * nav.tileSize,
      );
      decal.receiveShadow = true;
      root.add(decal);
    }
    const placements: Array<[number, number, number, number]> = [
      [room.x + 1, room.z - 1, 0, 1],
      [room.x + room.w - 2, room.z - 1, 0, 1],
      [room.x - 1, room.z + room.h - 2, Math.PI / 2, 0],
    ];
    placements.forEach(([gx, gz, angle, normalZ], i) => {
      if (!nav.inBounds(gx, gz) || nav.getTile(gx, gz) !== "wall") return;
      if (vessels.has(`${gx},${gz}`)) return;
      fixtureFaces.push(`${gx},${gz},${normalZ ? 0 : 1},${normalZ ? 1 : 0}`);
      const p = nav.gridToWorldCenter(gx, gz);
      dummy.position.set(
        p.x + (normalZ ? 0 : nav.tileSize / 2),
        0,
        p.z + (normalZ ? nav.tileSize / 2 : 0),
      );
      dummy.rotation.set(0, angle, 0);
      dummy.updateMatrix();
      // The manor and carriage inserts have a single shared kit.
      const variant = def.id === "abyss_hive" ? (index + i) % 2 : 0;
      matrices[variant]!.push(dummy.matrix.clone());
    });
  });
  for (let variant = 0; variant < matrices.length; variant++) {
    if (!matrices[variant]!.length) continue;
    const kit = variant === 2 ? buildVessel() : buildWallFixture(def.id, variant);
    kit.updateMatrix();
    for (const child of kit.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      child.updateMatrix();
      child.geometry.applyMatrix4(kit.matrix.clone().multiply(child.matrix));
      const instances = new THREE.InstancedMesh(
        child.geometry,
        child.material,
        matrices[variant]!.length,
      );
      matrices[variant]!.forEach((matrix, i) =>
        instances.setMatrixAt(i, matrix),
      );
      if (variant === 2) instances.name = "hive_vessel";
      instances.castShadow = variant === 2 && child.material instanceof THREE.MeshStandardMaterial;
      instances.receiveShadow = true;
      root.add(instances);
    }
  }
  return root;
}
