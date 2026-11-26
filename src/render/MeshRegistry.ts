import * as THREE from 'three';
import type { InteractableKind } from '@/data/schemas';

/**
 * Stylized procedural 3D mesh builders keyed by visualKey.
 * Replacing any entry with a loaded .glb model in Phase 3 requires zero GameCore changes.
 */
export class MeshRegistry {
  createPlayerMesh(): THREE.Group {
    const group = new THREE.Group();

    // Dark tactical body
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.95, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.3 })
    );
    torso.position.y = 0.62;
    torso.castShadow = true;
    torso.receiveShadow = true;
    group.add(torso);

    // Armored shoulder pads
    const shoulderGeo = new THREE.BoxGeometry(0.72, 0.22, 0.32);
    const shoulderMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.45,
    });
    const shoulders = new THREE.Mesh(shoulderGeo, shoulderMat);
    shoulders.position.y = 0.98;
    shoulders.castShadow = true;
    group.add(shoulders);

    // Head
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 })
    );
    head.position.y = 1.28;
    head.castShadow = true;
    group.add(head);

    // Glowing tactical visor (faces +X so rotation.y = -facingAngle aligns cleanly)
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.08, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 2.2,
      })
    );
    visor.position.set(0.16, 1.3, 0);
    visor.name = 'player_visor';
    group.add(visor);

    // Weapon barrel indicator pointing +X
    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.1, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.8 })
    );
    gun.position.set(0.45, 0.92, 0.2);
    gun.name = 'player_weapon';
    group.add(gun);

    // Subtle ground selection ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.5, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    ring.name = 'player_ring';
    group.add(ring);

    return group;
  }

  createEnemyMesh(visualKey: string): THREE.Group {
    const group = new THREE.Group();

    switch (visualKey) {
      case 'enemy_tyrant': {
        // Towering armored Boss
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.52, 0.62, 1.7, 10),
          new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.55, metalness: 0.6 })
        );
        body.position.y = 0.95;
        body.castShadow = true;
        group.add(body);

        const head = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.4, 0.42),
          new THREE.MeshStandardMaterial({ color: 0x3f4754, roughness: 0.5, metalness: 0.5 })
        );
        head.position.set(0.08, 1.98, 0);
        head.castShadow = true;
        group.add(head);

        // Exposed glowing weakpoint heart core
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 10, 10),
          new THREE.MeshStandardMaterial({
            color: 0xff4500,
            emissive: 0xff3b00,
            emissiveIntensity: 3.0,
          })
        );
        core.position.set(0.42, 1.25, 0);
        core.name = 'weakspot';
        group.add(core);

        const clawGeo = new THREE.BoxGeometry(0.75, 0.24, 0.24);
        const clawMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.4 });
        const leftClaw = new THREE.Mesh(clawGeo, clawMat);
        leftClaw.position.set(0.48, 1.15, -0.56);
        const rightClaw = new THREE.Mesh(clawGeo, clawMat);
        rightClaw.position.set(0.48, 1.15, 0.56);
        group.add(leftClaw, rightClaw);
        break;
      }

      case 'enemy_stalker': {
        // Low fast bio-crawler
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.78, 0.36, 0.48),
          new THREE.MeshStandardMaterial({ color: 0x4c1d24, roughness: 0.7 })
        );
        body.position.y = 0.32;
        body.castShadow = true;
        group.add(body);

        const eyes = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.08, 0.26),
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xef4444,
            emissiveIntensity: 3.2,
          })
        );
        eyes.position.set(0.38, 0.4, 0);
        group.add(eyes);
        break;
      }

      case 'enemy_wraith': {
        // Floating pale paper servant
        const robe = new THREE.Mesh(
          new THREE.ConeGeometry(0.36, 1.25, 8),
          new THREE.MeshStandardMaterial({
            color: 0xdbeafe,
            roughness: 0.85,
            emissive: 0x0f766e,
            emissiveIntensity: 0.4,
          })
        );
        robe.position.y = 0.82;
        group.add(robe);

        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 })
        );
        head.position.y = 1.54;
        group.add(head);

        // Eerie red blush spots
        const cheekMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
        const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), cheekMat);
        c1.position.set(0.17, 1.52, 0.09);
        const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), cheekMat);
        c2.position.set(0.17, 1.52, -0.09);
        group.add(c1, c2);
        break;
      }

      case 'enemy_bride': {
        // Floating crimson Ghost Bride Boss
        const dress = new THREE.Mesh(
          new THREE.ConeGeometry(0.55, 1.65, 12),
          new THREE.MeshStandardMaterial({
            color: 0x991b1b,
            emissive: 0x7f1d1d,
            emissiveIntensity: 0.9,
            roughness: 0.5,
          })
        );
        dress.position.y = 1.0;
        group.add(dress);

        const veil = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.3, 0.45, 10),
          new THREE.MeshStandardMaterial({
            color: 0xdc2626,
            emissive: 0xef4444,
            emissiveIntensity: 1.2,
          })
        );
        veil.position.y = 1.95;
        group.add(veil);

        const crown = new THREE.Mesh(
          new THREE.TorusGeometry(0.24, 0.05, 6, 16),
          new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            emissive: 0xf59e0b,
            emissiveIntensity: 1.5,
            metalness: 0.8,
          })
        );
        crown.rotation.x = Math.PI / 2;
        crown.position.y = 2.18;
        group.add(crown);
        break;
      }

      default: {
        // Infected Researcher (zombie_normal)
        const coat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.26, 0.34, 1.0, 8),
          new THREE.MeshStandardMaterial({ color: 0x4b5c50, roughness: 0.85 })
        );
        coat.position.y = 0.6;
        coat.castShadow = true;
        group.add(coat);

        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.21, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0x657c5e, roughness: 0.8 })
        );
        head.position.set(0.08, 1.22, 0);
        head.castShadow = true;
        group.add(head);

        const eyes = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.06, 0.22),
          new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            emissive: 0xfacc15,
            emissiveIntensity: 2.5,
          })
        );
        eyes.position.set(0.24, 1.24, 0);
        group.add(eyes);

        // Outstretched arms
        const armGeo = new THREE.BoxGeometry(0.5, 0.12, 0.12);
        const armMat = new THREE.MeshStandardMaterial({ color: 0x566958, roughness: 0.8 });
        const a1 = new THREE.Mesh(armGeo, armMat);
        a1.position.set(0.32, 0.92, 0.22);
        const a2 = new THREE.Mesh(armGeo, armMat);
        a2.position.set(0.32, 0.92, -0.22);
        group.add(a1, a2);
        break;
      }
    }

    // Floating mini health bar background (shown only when damaged)
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x090d14, side: THREE.DoubleSide })
    );
    hpBg.position.set(0, visualKey === 'enemy_tyrant' || visualKey === 'enemy_bride' ? 2.55 : 1.8, 0);
    hpBg.rotation.x = -Math.PI / 4;
    hpBg.name = 'hp_bg';
    hpBg.visible = false;
    group.add(hpBg);

    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    hpFill.position.set(0, 0, 0.01);
    hpFill.name = 'hp_fill';
    hpBg.add(hpFill);

    return group;
  }

  createInteractableMesh(kind: InteractableKind): THREE.Group {
    const group = new THREE.Group();

    switch (kind) {
      case 'generator': {
        const base = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.85, 0.68),
          new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.5, metalness: 0.4 })
        );
        base.position.y = 0.45;
        base.castShadow = true;
        group.add(base);

        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 10, 10),
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xef4444,
            emissiveIntensity: 3.0,
          })
        );
        beacon.position.y = 1.05;
        beacon.name = 'status_beacon';
        group.add(beacon);
        break;
      }

      case 'copper_coin': {
        const stand = new THREE.Mesh(
          new THREE.CylinderGeometry(0.25, 0.35, 0.65, 8),
          new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 })
        );
        stand.position.y = 0.33;
        group.add(stand);

        const coin = new THREE.Mesh(
          new THREE.TorusGeometry(0.24, 0.07, 8, 20),
          new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            emissive: 0xf59e0b,
            emissiveIntensity: 2.2,
            metalness: 0.85,
          })
        );
        coin.position.y = 1.05;
        coin.name = 'spin_target';
        group.add(coin);
        break;
      }

      case 'extraction': {
        const pad = new THREE.Mesh(
          new THREE.RingGeometry(0.75, 1.05, 32),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85,
          })
        );
        pad.rotation.x = -Math.PI / 2;
        pad.position.y = 0.06;
        pad.name = 'extraction_ring';
        group.add(pad);

        const consoleBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 1.1, 0.45),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 })
        );
        consoleBox.position.y = 0.55;
        group.add(consoleBox);

        const beacon = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.25, 0.1),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x38bdf8,
            emissiveIntensity: 2.5,
          })
        );
        beacon.position.set(0, 1.0, 0.22);
        beacon.name = 'status_beacon';
        group.add(beacon);
        break;
      }

      case 'terminal': {
        const desk = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.95, 0.5),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 })
        );
        desk.position.y = 0.48;
        group.add(desk);

        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.35, 0.08),
          new THREE.MeshStandardMaterial({
            color: 0x22d3ee,
            emissive: 0x06b6d4,
            emissiveIntensity: 2.8,
          })
        );
        screen.position.set(0, 1.02, 0);
        screen.name = 'status_beacon';
        group.add(screen);
        break;
      }

      case 'sample_case': {
        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.36, 0.42, 0.7, 10),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
        );
        pedestal.position.y = 0.35;
        group.add(pedestal);

        const vial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.55, 12),
          new THREE.MeshStandardMaterial({
            color: 0x4ade80,
            emissive: 0x22c55e,
            emissiveIntensity: 3.0,
          })
        );
        vial.position.y = 1.0;
        vial.name = 'spin_target';
        group.add(vial);
        break;
      }

      case 'supply_crate': {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 0.52, 0.55),
          new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.65, metalness: 0.3 })
        );
        box.position.y = 0.26;
        box.castShadow = true;
        group.add(box);

        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.77, 0.1, 0.14),
          new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            emissive: 0xeab308,
            emissiveIntensity: 1.2,
          })
        );
        stripe.position.y = 0.52;
        stripe.name = 'status_beacon';
        group.add(stripe);
        break;
      }

      default: {
        // Lore note / Clue letter
        const page = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.05, 0.46),
          new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            emissive: 0xf59e0b,
            emissiveIntensity: 1.5,
          })
        );
        page.position.y = 0.22;
        page.name = 'spin_target';
        group.add(page);
        break;
      }
    }

    return group;
  }

  /**
   * Builds the iconic Main God's Space 3D diorama:
   * A vast dark void plaza dominated by the levitating luminous Main God Light Sphere.
   */
  createGodSpaceDiorama(): THREE.Group {
    const group = new THREE.Group();

    // Infinite dark reflective floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(42, 64),
      new THREE.MeshStandardMaterial({
        color: 0x090d16,
        roughness: 0.25,
        metalness: 0.75,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    // Subtle sacred grid
    const grid = new THREE.GridHelper(60, 40, 0x38bdf8, 0x172538);
    grid.position.y = 0.02;
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    for (const m of gridMats) {
      m.transparent = true;
      m.opacity = 0.35;
    }
    group.add(grid);

    // Central raised ritual platform
    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(4.8, 5.4, 0.35, 32),
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.35,
        metalness: 0.65,
      })
    );
    platform.position.y = 0.17;
    group.add(platform);

    const platformRing = new THREE.Mesh(
      new THREE.RingGeometry(4.65, 4.88, 48),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      })
    );
    platformRing.rotation.x = -Math.PI / 2;
    platformRing.position.y = 0.36;
    group.add(platformRing);

    // The Main God Light Sphere (主神光球)
    const sphereCore = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    sphereCore.position.set(0, 5.2, 0);
    sphereCore.name = 'god_sphere_core';
    group.add(sphereCore);

    const sphereHalo = new THREE.Mesh(
      new THREE.SphereGeometry(2.65, 32, 32),
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.24,
        side: THREE.BackSide,
      })
    );
    sphereHalo.position.set(0, 5.2, 0);
    sphereHalo.name = 'god_sphere_halo';
    group.add(sphereHalo);

    // Orbiting rings around the Main God Sphere
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.04, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 })
    );
    ring1.position.set(0, 5.2, 0);
    ring1.name = 'god_ring_1';
    group.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(4.1, 0.03, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.45 })
    );
    ring2.position.set(0, 5.2, 0);
    ring2.rotation.x = Math.PI / 3;
    ring2.name = 'god_ring_2';
    group.add(ring2);

    // Standing reincarnator silhouette facing the Main God Sphere
    const player = this.createPlayerMesh();
    player.position.set(0, 0.35, 3.2);
    player.rotation.y = Math.PI / 2;
    player.name = 'hub_player';
    group.add(player);

    // Light sources
    const mainLight = new THREE.PointLight(0xe0f2fe, 12, 36, 1.4);
    mainLight.position.set(0, 5.2, 0);
    group.add(mainLight);

    const ambient = new THREE.AmbientLight(0x1e293b, 0.9);
    group.add(ambient);

    return group;
  }
}
