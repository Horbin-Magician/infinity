import * as THREE from 'three';
import { finishObject } from './surfaceFinish';
import { batchDetails, bevelBox, detail, tube } from './craft';
import { addBrake, addLiftConsole, addProcessionGong } from './routeProps';
import { manorRoof } from './manorRoof';
import { enrichProp } from './propDetails';
import type { InteractableKind } from '@/data/schemas';
import { createScreenTexture, enableShadows, getSoftGlowTexture } from './materials';

/**
 * Detailed procedural 3D builders for dungeon interactables (with dungeon-theme
 * variants for extraction consoles & doors) plus combat projectiles, grenades, and flares.
 */

export function buildInteractableMesh(kind: InteractableKind, dungeonId?: string): THREE.Group {
  const group = new THREE.Group();

  switch (kind) {
    case 'resonator': {
      const graphite = new THREE.MeshStandardMaterial({ color: 0x23303a, metalness: .55, roughness: .42 });
      const collar = new THREE.MeshStandardMaterial({ color: 0xaa8b5c, metalness: .7, roughness: .37 });
      const amber = new THREE.MeshStandardMaterial({ color: 0xffcb71, emissive: 0xff8a25, emissiveIntensity: 1.45 });
      detail(group, new THREE.CylinderGeometry(.48, .67, .3, 8), graphite, 0, .15, 0);
      for (const y of [.32, 1.65]) {
        detail(group, new THREE.CylinderGeometry(.46, .46, .14, 12), collar, 0, y, 0);
      }
      for (let n = 0; n < 6; n++) {
        const a = n * Math.PI / 3;
        detail(group, bevelBox(.085, 1.28, .085), graphite, Math.cos(a)*.39, 1, Math.sin(a)*.39);
      }
      for (const y of [.56, .98, 1.4]) {
        detail(group, new THREE.CylinderGeometry(.36, .36, .06, 16), collar, 0, y, 0);
      }
      batchDetails(group);
      detail(group, new THREE.CylinderGeometry(.27, .27, 1.35, 16), amber, 0, 1, 0).name = 'status_beacon';
      const crown = detail(group, new THREE.OctahedronGeometry(.26), amber, 0, 1.98, 0);
      crown.name = 'spin_target';
      break;
    }
    case 'generator': {
      const yellowMat = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.45, metalness: 0.55 });
      const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.8 });
      const copperMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.3, metalness: 0.88 });
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.85 });

      // Skid baseplate
      const skid = new THREE.Mesh(bevelBox(1.16, 0.1, 0.82), darkMetal);
      skid.position.y = 0.05;
      group.add(skid);

      // Engine core housing
      const engine = new THREE.Mesh(bevelBox(0.94, 0.62, 0.58), yellowMat);
      engine.position.set(0, 0.42, 0);
      group.add(engine);

      // Side radiator grille ribs
      for (let i = -2; i <= 2; i++) {
        const rib = new THREE.Mesh(bevelBox(0.06, 0.44, 0.62), darkMetal);
        rib.position.set(i * 0.15, 0.42, 0);
        group.add(rib);
      }

      // Top fuel tank & copper induction coils
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 12), darkMetal);
      tank.rotation.z = Math.PI / 2;
      tank.position.set(-0.04, 0.84, -0.1);
      group.add(tank);

      for (const cx of [-0.2, 0.02, 0.24]) {
        const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 10), copperMat);
        coil.position.set(cx, 0.84, 0.16);
        group.add(coil);
      }

      // Twin exhaust pipes
      for (const ez of [-0.14, 0.14]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.48, 8), steelMat);
        pipe.position.set(-0.42, 0.92, ez);
        group.add(pipe);
      }

      // Steel protective roll-cage posts
      for (const px of [-0.52, 0.52]) {
        for (const pz of [-0.34, 0.34]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.94, 8), steelMat);
          post.position.set(px, 0.52, pz);
          group.add(post);
        }
      }

      // Status strobe beacon pole + glowing dome (keeps 'status_beacon')
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.36, 8), darkMetal);
      pole.position.set(0.38, 0.9, 0);
      group.add(pole);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 12),
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 3.4,
          roughness: 0.2,
        })
      );
      beacon.position.set(0.38, 1.14, 0);
      beacon.name = 'status_beacon';
      group.add(beacon);

      enableShadows(group);
      break;
    }

    case 'copper_coin': {
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x2c1b18, roughness: 0.78, metalness: 0.12 });
      const lacquerMat = new THREE.MeshStandardMaterial({ color: 0x6b1818, roughness: 0.48, metalness: 0.2 });
      const goldCoinMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 1.9,
        roughness: 0.24,
        metalness: 0.92,
      });

      // Stepped ancient carved lotus shrine pedestal
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.16, 8), stoneMat);
      base.position.y = 0.08;
      group.add(base);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.46, 8), lacquerMat);
      shaft.position.y = 0.38;
      group.add(shaft);

      const topDish = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.1, 8), stoneMat);
      topDish.position.y = 0.65;
      group.add(topDish);

      // Detailed square-hole ancient Chinese copper coin (spin_target)
      const coinGroup = new THREE.Group();
      coinGroup.position.y = 1.12;
      coinGroup.name = 'spin_target';

      const outerRim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.055, 8, 24), goldCoinMat);
      coinGroup.add(outerRim);

      // Inner disc segments forming iconic square center hole (外圆内方)
      const segA = new THREE.Mesh(bevelBox(0.42, 0.12, 0.045), goldCoinMat);
      segA.position.y = 0.15;
      const segB = segA.clone();
      segB.position.y = -0.15;
      const segC = new THREE.Mesh(bevelBox(0.12, 0.22, 0.045), goldCoinMat);
      segC.position.x = 0.15;
      const segD = segC.clone();
      segD.position.x = -0.15;
      coinGroup.add(segA, segB, segC, segD);

      // Soft golden halo sprite behind coin
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getSoftGlowTexture(),
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.scale.set(0.95, 0.95, 1);
      coinGroup.add(glow);

      group.add(coinGroup);
      enableShadows(group);
      break;
    }

    case 'extraction': {
      // Base holographic extraction zone ring (keeps 'extraction_ring')
      const ringColor =
        dungeonId === 'huaiyin_manor'
          ? 0xdc2626
          : dungeonId === 'zero_express'
            ? 0xf59e0b
            : 0x38bdf8;

      const pad = new THREE.Mesh(
        new THREE.RingGeometry(1.026, 1.108, 48),
        new THREE.MeshBasicMaterial({
          color: ringColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.06;
      pad.name = 'extraction_ring';
      group.add(pad);

      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.6, 0.634, 36),
        new THREE.MeshBasicMaterial({
          color: ringColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.065;
      group.add(innerRing);

      if (dungeonId === 'huaiyin_manor') {
        // Ornate Chinese Incense Altar Table (正堂香案)
        const woodMat = new THREE.MeshStandardMaterial({ color: 0x451212, roughness: 0.45, metalness: 0.2 });
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.88 });
        const candleMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });

        const tableTop = new THREE.Mesh(bevelBox(1.18, 0.1, 0.62), woodMat);
        tableTop.position.y = 0.86;
        group.add(tableTop);

        const apron = new THREE.Mesh(bevelBox(1.06, 0.16, 0.54), woodMat);
        apron.position.y = 0.74;
        group.add(apron);

        for (const lx of [-0.48, 0.48]) {
          for (const lz of [-0.22, 0.22]) {
            const leg = new THREE.Mesh(bevelBox(0.09, 0.84, 0.09), woodMat);
            leg.position.set(lx, 0.42, lz);
            group.add(leg);
          }
        }

        // Scrolled ends and a gilt apron on the incense table.
        for (const side of [-1, 1]) {
          detail(group, new THREE.BoxGeometry(0.072, 0.091, 0.64),
            woodMat, side * 0.581, 0.922, 0).rotation.z = side * 0.24;
          detail(group, new THREE.BoxGeometry(0.06, 0.034, 0.646),
            goldMat, side * 0.571, 0.969, 0);
        }
        detail(group, new THREE.BoxGeometry(1.063, 0.038, 0.553), goldMat, 0, 0.751, 0);
        detail(group, new THREE.BoxGeometry(0.58, 0.049, 0.051),
          goldMat, 0, 0.666, 0.274);

        // Brass incense censer (香炉)
        const censer = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.18, 12), goldMat);
        censer.position.set(0, 1.0, 0.08);
        group.add(censer);

        // Twin red ceremonial candles with flames
        for (const cx of [-0.38, 0.38]) {
          const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.06, 10), goldMat);
          holder.position.set(cx, 0.94, 0.06);
          group.add(holder);
          const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.26, 10), candleMat);
          candle.position.set(cx, 1.1, 0.06);
          group.add(candle);
          const flame = new THREE.Mesh(
            new THREE.ConeGeometry(0.035, 0.1, 8),
            new THREE.MeshBasicMaterial({ color: 0xfef08a })
          );
          flame.position.set(cx, 1.28, 0.06);
          group.add(flame);
        }

        // Glowing spirit tablet / sealing talisman (status_beacon)
        detail(group, bevelBox(0.32, 0.57, 0.098), woodMat, 0, 1.17, -0.185);
        detail(group, new THREE.BoxGeometry(0.35, 0.049, 0.139), goldMat, 0, 1.451, -0.185);
        const tablet = new THREE.Mesh(
          bevelBox(0.12, 0.383, 0.033),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x38bdf8,
            emissiveIntensity: 2.4,
            roughness: 0.3,
          })
        );
        tablet.position.set(0, 1.14, -0.14);
        tablet.name = 'status_beacon';
        group.add(tablet);
      } else if (dungeonId === 'zero_express') {
        // Steampunk Brass Locomotive Helm Console (车头主控驾驶台)
        const ironMat = new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.45, metalness: 0.82 });
        const brassMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.28, metalness: 0.9 });

        const base = new THREE.Mesh(bevelBox(0.96, 0.94, 0.62), ironMat);
        base.position.y = 0.47;
        group.add(base);

        const brassTrim = new THREE.Mesh(bevelBox(1.0, 0.08, 0.66), brassMat);
        brassTrim.position.y = 0.96;
        group.add(brassTrim);

        // Railings and a pair of brass V stripes repeat the locomotive's nose.
        for (const side of [-1, 1]) {
          const stripe = detail(group, new THREE.BoxGeometry(0.494, 0.075, 0.03),
            brassMat, side * 0.219, 0.59, 0.318);
          stripe.rotation.z = side * 0.47;
          tube(group, [[side * 0.39, 0.38, 0.3], [side * 0.52, 0.57, 0.385],
            [side * 0.51, 1.12, 0.27], [side * 0.405, 1.14, -0.24],
            [side * 0.39, 0.911, -0.25]], 0.022, brassMat);
          const meter = detail(group, new THREE.CylinderGeometry(0.116, 0.149, 0.124, 12),
            ironMat, side * 0.269, 1.061, -0.13);
          meter.rotation.x = 0.56;
          detail(group, new THREE.CylinderGeometry(0.085, 0.09, 0.048, 12),
            brassMat, side * 0.269, 1.114, -0.093).rotation.x = 0.56;
        }
        for (let i = -3; i <= 3; i++)
          detail(group, new THREE.BoxGeometry(0.048, 0.204, 0.08), brassMat, i * 0.1, 0.155, 0.307);

        // Twin throttle levers
        for (const lx of [-0.28, 0.28]) {
          const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8), brassMat);
          lever.position.set(lx, 1.12, 0.08);
          lever.rotation.x = 0.32;
          group.add(lever);
          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), ironMat);
          knob.position.set(lx, 1.28, 0.14);
          group.add(knob);
        }

        // Central glowing pressure/nav gauge dome (status_beacon)
        const gaugeFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.14, 14), brassMat);
        gaugeFrame.rotation.x = Math.PI / 3;
        gaugeFrame.position.set(0, 1.1, -0.06);
        group.add(gaugeFrame);

        const beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.16, 14),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x38bdf8,
            emissiveIntensity: 2.8,
          })
        );
        beacon.rotation.x = Math.PI / 3;
        beacon.position.set(0, 1.11, -0.05);
        beacon.name = 'status_beacon';
        group.add(beacon);
      } else {
        addLiftConsole(group);
      }

      batchDetails(group);
      enableShadows(group);
      break;
    }

    case 'challenge':
    case 'escape':
    case 'relay': {
      const manor = dungeonId === 'huaiyin_manor';
      const rail = dungeonId === 'zero_express';
      if (manor) {
        addProcessionGong(group);
      } else {
        const frame = new THREE.MeshStandardMaterial({ color: 0x2a3942, roughness: .55 });
        const trim = new THREE.MeshStandardMaterial({ color: rail ? 0xffbd62 : 0xb2cbd0, metalness: .68 });
        const color = kind === 'challenge' ? 0xff482b : kind === 'escape' ? 0xd8bbff : 0x75cfff;
        const glow = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.7 });
        const base = (w: number, h: number, d: number, y: number) => detail(group, bevelBox(w, h, d), frame, 0, y, 0);
        base(1.22, .12, .72, .06);
        base(0.76, 0.86, 0.56, 0.51);
        for (const sign of [-1, 1]) {
          detail(group, new THREE.CylinderGeometry(0.055, 0.055, 1.12, 10), trim, sign * 0.42, 0.66, 0);
          detail(group, bevelBox(0.1, 0.16, 0.12), glow, sign * 0.42, 1.28, 0);
        }
        for (let i = 0; i < 5; i++) detail(group, bevelBox(0.48, 0.025, 0.05), trim, 0, 0.3 + 0.09 * i, 0.28);
        if (kind === 'escape') {
          detail(group, new THREE.CylinderGeometry(0.05, 0.06, 0.55), trim, 0, 1.16, 0.1).rotation.x = 0.4;
          detail(group, bevelBox(0.52, 0.12, 0.14), glow, 0, 1.42, 0.21).name = 'status_beacon';
        } else {
          base(0.76, 0.4, 0.42, 1.13);
          detail(group, bevelBox(0.61, 0.19, 0.04), glow, 0, 1.14, 0.22).name = 'status_beacon';
          if (kind === 'challenge') {
            detail(group, new THREE.CylinderGeometry(0.12, 0.16, 0.25, 16), glow, 0, 1.48, 0);
            for (let i = -1; i <= 1; i++) detail(group, bevelBox(0.06, 0.21, 0.05), frame, i * 0.18, 1.14, 0.24).rotation.z = -0.4;
          } else if (rail) {
            detail(group, new THREE.CylinderGeometry(0.28, 0.07, 0.48, 16), trim, 0, 1.58, 0).rotation.x = 0.85;
            detail(group, new THREE.CylinderGeometry(0.24, 0.24, 0.02, 16), frame, 0, 1.74, 0.19).rotation.x = 0.85;
          } else {
            for (const y of [1.36, 1.49, 1.62])
              detail(group, new THREE.TorusGeometry(0.24, 0.013, 6, 24), glow, 0, y, 0).rotation.x = Math.PI / 2;
          }
        }
      }
      batchDetails(group);
      enableShadows(group);
      break;
    }

    case 'terminal': {
      const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.75 });
      const midSteel = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.8 });

      const base = new THREE.Mesh(bevelBox(0.84, 0.1, 0.56), darkSteel);
      base.position.y = 0.05;
      group.add(base);

      const cabinet = new THREE.Mesh(bevelBox(0.72, 0.78, 0.44), darkSteel);
      cabinet.position.y = 0.48;
      group.add(cabinet);

      // Sloped keyboard tray
      const keyboard = new THREE.Mesh(bevelBox(0.66, 0.08, 0.24), midSteel);
      keyboard.position.set(0, 0.86, 0.24);
      keyboard.rotation.x = 0.32;
      group.add(keyboard);

      // Monitor hood & bezel
      const hood = new THREE.Mesh(bevelBox(0.74, 0.46, 0.18), midSteel);
      hood.position.set(0, 1.12, -0.04);
      hood.rotation.x = -0.18;
      group.add(hood);

      const screenTex = createScreenTexture('#22d3ee', '#38bdf8');
      const screen = new THREE.Mesh(
        bevelBox(0.64, 0.36, 0.04),
        new THREE.MeshStandardMaterial({
          map: screenTex, emissiveMap: screenTex,
          color: 0x91fff6,
          emissive: 0x06b6d4,
          emissiveIntensity: 2.6,
          roughness: 0.15,
        })
      );
      screen.position.set(0, 1.12, 0.05);
      screen.rotation.x = -0.18;
      screen.name = 'status_beacon';
      group.add(screen);

      enableShadows(group);
      break;
    }

    case 'sample_case': {
      const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.34, metalness: 0.82 });
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.28, metalness: 0.9 });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xd1fae5,
        transparent: true,
        opacity: 0.26,
        roughness: 0.1,
        metalness: 0.1,
      });
      const virusMat = new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x22c55e,
        emissiveIntensity: 3.4,
        roughness: 0.15,
      });

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.62, 8), chassisMat);
      base.position.y = 0.31;
      group.add(base);

      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.1, 8), steelMat);
      capTop.position.y = 1.44;
      group.add(capTop);

      // 4 armored containment struts
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.84, 6), steelMat);
        strut.position.set(Math.cos(a) * 0.3, 1.02, Math.sin(a) * 0.3);
        group.add(strut);
      }

      // Glass chamber
      const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.78, 16), glassMat);
      chamber.position.y = 1.02;
      group.add(chamber);

      // Rotating T-01 Double-Helix Virus Vial (spin_target)
      const vialGroup = new THREE.Group();
      vialGroup.position.y = 1.02;
      vialGroup.name = 'spin_target';

      const vialCore = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.5, 12), virusMat);
      vialGroup.add(vialCore);

      for (const yCap of [-0.27, 0.27]) {
        const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 10), steelMat);
        endCap.position.y = yCap;
        vialGroup.add(endCap);
      }

      // Helical rungs spiraling around vial
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const rung = new THREE.Mesh(bevelBox(0.24, 0.025, 0.025), virusMat);
        rung.position.y = -0.18 + i * 0.09;
        rung.rotation.y = ang;
        vialGroup.add(rung);
      }

      group.add(vialGroup);
      enableShadows(group);
      break;
    }

    case 'supply_crate': {
      const oliveMat = new THREE.MeshStandardMaterial({ color: dungeonId === 'huaiyin_manor' ? 0x733537 : dungeonId === 'zero_express' ? 0x37605d : 0x65735a, roughness: 0.68, metalness: 0.25 });
      const cornerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.78 });
      const latchMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.9 });

      const body = new THREE.Mesh(bevelBox(0.84, 0.44, 0.56), oliveMat);
      body.position.y = 0.22;
      group.add(body);

      const lid = new THREE.Mesh(bevelBox(0.88, 0.12, 0.6), oliveMat);
      lid.position.y = 0.48;
      group.add(lid);

      // Corner reinforcing bumpers
      for (const bx of [-0.41, 0.41]) {
        for (const bz of [-0.27, 0.27]) {
          const bumper = new THREE.Mesh(bevelBox(0.1, 0.56, 0.1), cornerMat);
          bumper.position.set(bx, 0.28, bz);
          group.add(bumper);
        }
      }

      // Front heavy metal latches
      for (const lx of [-0.22, 0.22]) {
        const latch = new THREE.Mesh(bevelBox(0.08, 0.16, 0.05), latchMat);
        latch.position.set(lx, 0.42, 0.3);
        group.add(latch);
      }

      // Top glowing status trim strip (status_beacon)
      const stripe = new THREE.Mesh(
        bevelBox(0.68, 0.04, 0.14),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xeab308,
          emissiveIntensity: 1.8,
        })
      );
      stripe.position.y = 0.55;
      stripe.name = 'status_beacon';
      group.add(stripe);

      enableShadows(group);
      break;
    }

    case 'door': {
      const isManor = dungeonId === 'huaiyin_manor';
      const isExpress = dungeonId === 'zero_express';

      const frameMat = new THREE.MeshStandardMaterial({
        color: isManor ? 0x2b1214 : isExpress ? 0x5c3618 : 0x1e293b,
        roughness: isManor ? 0.65 : 0.4,
        metalness: isManor ? 0.18 : 0.78,
      });
      const panelMat = new THREE.MeshStandardMaterial({
        color: isManor ? 0x6b1d1d : isExpress ? 0x7c4a1d : 0x475569,
        roughness: isManor ? 0.55 : 0.38,
        metalness: isManor ? 0.2 : 0.78,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: isManor ? 0xd97706 : isExpress ? 0xd97706 : 0x94a3b8,
        roughness: 0.3,
        metalness: 0.88,
      });

      // Permanent doorframe (jambs + overhead lintel stays visible when open!)
      for (const sx of [-0.72, 0.72]) {
        const jamb = new THREE.Mesh(bevelBox(0.14, 2.34, 0.34), frameMat);
        jamb.position.set(sx, 1.17, 0);
        group.add(jamb);
      }
      const lintel = new THREE.Mesh(bevelBox(1.58, 0.24, 0.36), frameMat);
      lintel.position.set(0, 2.26, 0);
      group.add(lintel);

      if (isManor) {
        const roof = manorRoof(1.68, 0.77, 'gate');
        roof.position.y = 2.38;
        group.add(roof);
      }
      // Brackets stay on the lintel when the panel retracts.
      for (const s of [-1, 1]) {
        const x = s * 0.708;
        for (const y of [0.15, 2.086])
          detail(group, new THREE.BoxGeometry(0.185, 0.085, 0.397), trimMat, x, y, 0);
        if (isManor) {
          detail(group, new THREE.BoxGeometry(0.33, 0.092, 0.49), frameMat, x * 0.94, 2.17, 0);
          detail(group, new THREE.BoxGeometry(0.053, 0.423, 0.054), trimMat, x * 0.82, 2.054, 0.179)
            .rotation.z = s * 0.74;
          // Narrow hanging scrolls catch the light on each door jamb.
          detail(group, new THREE.BoxGeometry(0.132, 1.48, 0.026), panelMat, x, 1.15, 0.184);
          for (const y of [0.409, 1.89])
            detail(group, new THREE.BoxGeometry(0.155, 0.039, 0.03), trimMat, x, y, 0.188);
        } else {
          const cylinder = detail(group, new THREE.CylinderGeometry(0.074, 0.074, 1.57, 8),
            isExpress ? trimMat : panelMat, 0, 2.42, s * 0.127);
          cylinder.rotation.z = Math.PI / 2;
          detail(group, new THREE.BoxGeometry(0.165, 0.24, 0.435), frameMat, x, 2.398, 0);
          detail(group, new THREE.BoxGeometry(0.063, 0.067, 0.465), trimMat, x, 2.51, 0);
        }
      }

      // Movable door panel group (keeps exact name 'door_panel')
      const panelGroup = new THREE.Group();
      panelGroup.position.y = 1.08;
      panelGroup.name = 'door_panel';

      const mainSlab = new THREE.Mesh(bevelBox(1.32, 2.12, 0.2), panelMat);
      panelGroup.add(mainSlab);

      // Center seam + horizontal reinforcement ribs
      const seam = new THREE.Mesh(bevelBox(0.05, 2.1, 0.23), frameMat);
      panelGroup.add(seam);

      for (const ry of [-0.62, 0, 0.62]) {
        const rib = new THREE.Mesh(bevelBox(1.26, 0.08, 0.24), trimMat);
        rib.position.y = ry;
        panelGroup.add(rib);
      }
      batchDetails(panelGroup);
      group.add(panelGroup);

      // Overhead status LED bar (keeps 'status_beacon')
      const led = new THREE.Mesh(
        bevelBox(0.46, 0.074, isManor ? 0.83 : 0.46),
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 2.6,
        })
      );
      led.position.set(0, 2.26, 0);
      led.name = 'status_beacon';
      group.add(led);
      batchDetails(group);
      enableShadows(group);
      break;
    }

    case 'brake_lock': {
      addBrake(group);
      enableShadows(group);
      break;
    }

    case 'black_box': {
      const orangeMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xc2410c,
        emissiveIntensity: 0.15,
        roughness: 0.32,
        metalness: 0.55,
      });
      const bumperMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5, metalness: 0.7 });
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 3.0,
      });

      const pedestal = new THREE.Mesh(bevelBox(0.62, 0.16, 0.48), bumperMat);
      pedestal.position.y = 0.08;
      group.add(pedestal);

      const boxGroup = new THREE.Group();
      boxGroup.position.y = 0.52;
      boxGroup.name = 'spin_target';

      const casing = new THREE.Mesh(bevelBox(0.54, 0.38, 0.4), orangeMat);
      boxGroup.add(casing);

      // Black protective framing rails
      for (const sx of [-0.26, 0.26]) {
        const rail = new THREE.Mesh(bevelBox(0.06, 0.42, 0.44), bumperMat);
        rail.position.x = sx;
        boxGroup.add(rail);
      }

      // Top carry handle & pulsing locator dome
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 6, 12, Math.PI), bumperMat);
      handle.position.y = 0.2;
      boxGroup.add(handle);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), beaconMat);
      dome.position.set(0.16, 0.21, 0);
      boxGroup.add(dome);

      group.add(boxGroup);
      enableShadows(group);
      break;
    }

    case 'altar': {
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x451212, roughness: 0.5, metalness: 0.2 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.88 });
      const top = new THREE.Mesh(bevelBox(1.0, 0.12, 0.55), woodMat);
      top.position.y = 0.8;
      group.add(top);
      const stand = new THREE.Mesh(bevelBox(0.84, 0.74, 0.44), woodMat);
      stand.position.y = 0.37;
      group.add(stand);
      const censer = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.2, 12), goldMat);
      censer.position.y = 0.96;
      group.add(censer);
      enableShadows(group);
      break;
    }

    default: {
      // Lore note / Clue letter: stylized floating parchment scroll or datapad + soft ground ring
      const isLetter = kind === 'clue_letter' || dungeonId === 'huaiyin_manor';

      const groundGlow = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.34, 24),
        new THREE.MeshBasicMaterial({
          color: isLetter ? 0xfbbf24 : 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        })
      );
      groundGlow.rotation.x = -Math.PI / 2;
      groundGlow.position.y = 0.05;
      group.add(groundGlow);

      const itemGroup = new THREE.Group();
      itemGroup.position.y = 0.54;
      itemGroup.name = 'spin_target';

      if (isLetter) {
        const paper = new THREE.Mesh(
          bevelBox(0.36, 0.03, 0.46),
          new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            emissive: 0xd97706,
            emissiveIntensity: 0.15,
            roughness: 0.7,
          })
        );
        paper.rotation.x = 0.35;
        itemGroup.add(paper);

        const waxSeal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12),
          new THREE.MeshStandardMaterial({
            color: 0xdc2626,
            emissive: 0xef4444,
            emissiveIntensity: 1.6,
          })
        );
        waxSeal.position.set(0, 0.02, 0.04);
        waxSeal.rotation.x = 0.35;
        itemGroup.add(waxSeal);
      } else {
        // Sci-Fi glowing datapad tablet
        const tablet = new THREE.Mesh(
          bevelBox(0.36, 0.04, 0.48),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 })
        );
        tablet.rotation.x = 0.35;
        itemGroup.add(tablet);

        const screen = new THREE.Mesh(
          bevelBox(0.3, 0.048, 0.38),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0ea5e9,
            emissiveIntensity: 2.2,
          })
        );
        screen.rotation.x = 0.35;
        itemGroup.add(screen);
      }

      group.add(itemGroup);
      enableShadows(group);
      break;
    }
  }

  enrichProp(group, kind, dungeonId);
  finishObject(group);
  return group;
}

/**
 * Sleek elongated electromagnetic plasma bolt for rival/enemy ranged attacks.
 */
export function createEnemyProjectileMesh(reflected: boolean): THREE.Group {
  const g = new THREE.Group();
  const hex = reflected ? 0x38bdf8 : 0xf43f5e;

  const core = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.065, 0.36, 6, 10),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  core.rotation.z = Math.PI / 2;
  g.add(core);

  const jacket = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, 0.44, 6, 10),
    new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  jacket.rotation.z = Math.PI / 2;
  jacket.name = 'proj_jacket';
  g.add(jacket);

  return g;
}

/**
 * Detailed tactical fragmentation/incendiary grenade with armed LED ring.
 */
export function createGrenadeMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.78 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xef4444,
    emissiveIntensity: 3.4,
  });

  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), bodyMat);
  body.scale.set(0.95, 1.15, 0.95);
  g.add(body);

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.025, 6, 14), glowMat);
  band.rotation.x = Math.PI / 2;
  g.add(band);

  const fuseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.08, 8), bodyMat);
  fuseCap.position.y = 0.19;
  g.add(fuseCap);

  return g;
}

/**
 * Detailed burning tactical magnesium flare canister with additive spark glow.
 */
export function createFlareMesh(lightRadius: number): THREE.Group {
  const g = new THREE.Group();

  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.36, 10),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.4 })
  );
  tube.rotation.z = Math.PI / 2;
  tube.position.y = 0.08;
  g.add(tube);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 })
  );
  cap.rotation.z = Math.PI / 2;
  cap.position.set(-0.18, 0.08, 0);
  g.add(cap);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.09, 0.24, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
  );
  flame.rotation.z = -Math.PI / 2;
  flame.position.set(0.28, 0.1, 0);
  flame.name = 'flare_flame';
  g.add(flame);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getSoftGlowTexture(),
      color: 0xfef08a,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glow.position.set(0.26, 0.18, 0);
  glow.scale.set(1.25, 1.25, 1);
  glow.name = 'flare_glow';
  g.add(glow);

  const light = new THREE.PointLight(0xfef08a, 10, lightRadius * 1.9, 1.35);
  light.position.y = 0.95;
  g.add(light);

  return g;
}
