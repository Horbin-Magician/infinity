// Real gameplay renderer with deterministic actors and controls; no simulation or saves.
import { startFixture } from '@/tests/startFixture';
import { GameWorld } from '@/core/GameWorld';
import { BOSS_WARNING } from '@/core/systems/EnemyAISystem';
import { ThreeViewport } from '@/render/ThreeViewport';
import { addCandidatePicker, addCastPicker } from './review-candidate';
import {
  VALIDATED_DUNGEONS,
  VALIDATED_ENEMIES,
  VALIDATED_WEAPONS,
  getEnemy,
} from '@/data';

export function mountArtReview(): void {
  const world = new GameWorld({ storage: null, seed: 42 });
  const host = document.getElementById('root')!;
  host.style.cssText = 'position:fixed;inset:0';
  const viewport = new ThreeViewport(host);
  viewport.bindWorld(world);
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;top:12px;left:12px;z-index:50;background:#101820eb;padding:12px;color:#dce5df;font:12px monospace;display:flex;gap:8px;flex-wrap:wrap;max-width:calc(100% - 24px)';
  const select = (label: string, options: Array<[string, string]>) => {
    const el = document.createElement('select');
    el.setAttribute('aria-label', label);
    for (const [value, text] of options) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      el.add(option);
    }
    panel.append(el);
    return el;
  };
  const theme = select(
    '副本',
    VALIDATED_DUNGEONS.map((d) => [d.id, d.name]),
  );
  const pose = select('动作', [
    ['idle', '待机'],
    ['walk', '移动'],
    ['sneak', '潜行'],
    ['turn', '转身'],
    ['aim', '瞄准 / 格挡'],
    ['swing', '连续出招'],
    ['attack', '攻击蓄力'],
    ['special', '首领特殊技'],
    ['hit', '受击'],
    ['slow', '霜冻减速'],
    ['reload', '换弹'],
  ]);
  const weapon = select(
    '武器',
    VALIDATED_WEAPONS.map((w) => [w.id, w.name]),
  );
  const effect = select('效果', [
    ['normal', '正常光照'],
    ['shield', '护盾'],
    ['gene', '基因锁'],
    ['candle', '红烛暗场'],
    ['seal', '符印'],
    ['parry', '弹反'],
    ['blast', '爆发'],
  ]);
  const count = select('敌人数', [
    ['8', '8 名敌人'],
    ['16', '16 名敌人'],
    ['boss', '本关首领'],
    ['0', '无敌人'],
  ]);
  addCandidatePicker(panel, { theme, pose, weapon, effect, count });
  addCastPicker(panel, { theme, pose, weapon, effect, count });
  const stats = document.createElement('output');
  stats.setAttribute('aria-label', '渲染统计');
  stats.style.width = '100%';
  panel.append(stats);
  const die = document.createElement('button');
  die.textContent = '敌人死亡';
  panel.append(die);
  const reset = document.createElement('button');
  reset.textContent = '重置场景';
  panel.append(reset);
  const pause = document.createElement('button');
  const step = document.createElement('button');
  const speed = select('播放速度', [['1', '原速'], ['.25', '四分之一速']]);
  pause.textContent = '定格';
  step.textContent = '下一帧';
  panel.append(pause, step);
  let time = 0, nextStrike = 0, nextEffect = 0, stepping = false;
  pause.onclick = () => {
    world.paused = !world.paused;
    pause.textContent = world.paused ? '继续' : '定格';
  };
  step.onclick = () => {
    if (!world.paused) pause.click();
    stepping = true;
  };
  const rewind = () => {
    if (world.paused) pause.click();
    viewport.clearTransientEffects();
    time = nextStrike = nextEffect = 0;
    warmup = 60;
    samples.length = 0;
  };
  const samples: number[] = [];
  let warmup = 60,
    last = performance.now(),
    frame = 0,
    run = 0;
  function resetScene() {
    world.enterHub();
    viewport.render(world, 0); // Exercise the same viewport and disposal path across dungeon visits.
    startFixture(world, theme.value);
    world.paused = false;
    const nav = world.nav!,
      p = world.player!;
    // Place the inspection group in a wide authored room, avoiding walls and doors.
    const room = world.dungeon!.rooms[theme.value === 'zero_express' ? 1 : 4]!;
    const center = nav.gridToWorldCenter(
      room.x + Math.floor(room.w / 2),
      room.z + Math.floor(room.h / 2),
    );
    p.x = center.x + (theme.value === 'zero_express' ? -nav.tileSize :
      theme.value === 'abyss_hive' ? nav.tileSize : 0);
    p.z = center.z + (theme.value === 'zero_express' ? 0 : 1.5);
    p.facingAngle = -Math.PI / 2;
    const prototype = world.enemies[0]!;
    const tiles: Array<{ x: number; z: number }> = [];
    for (let z = room.z; z < room.z + room.h; z++)
      for (let x = room.x; x < room.x + room.w; x++) {
        const point = nav.gridToWorldCenter(x, z);
        if (
          nav.isWalkable(x, z) &&
          world.interactables.every(
            (item) => Math.hypot(item.x - point.x, item.z - point.z) > 1.1,
          ) &&
          Math.hypot(point.x - p.x, point.z - p.z) > 1.2 &&
          Math.hypot(point.x - p.x, point.z - p.z) < 6
        )
          tiles.push(point);
      }
    tiles.sort((a, b) => a.z - b.z || a.x - b.x);
    const single = count.value === 'boss';
    const selected = theme.value === 'zero_express' ? 'rival_wolf_k' :
      theme.value === 'huaiyin_manor' ? 'ghost_bride' : 'tyrant_zero';
    const size = single ? 1 : Number(count.value);
    if (single) {
      const score = (t: typeof tiles[number]) => Math.hypot(t.x - p.x - 2, t.z - p.z + 4.2);
      tiles.sort((a, b) => score(a) - score(b));
    }
    world.enemies = Array.from({ length: size }, (_, i) => {
      const def = single ? getEnemy(selected) : VALIDATED_ENEMIES[i % VALIDATED_ENEMIES.length]!;
      const point = tiles[Math.floor(i * tiles.length / size)]!;
      return {
        ...prototype,
        ...point,
        id: `review-${run}-${i}`,
        defId: def.id,
        radius: def.radius,
        hp: 100,
        maxHp: 100,
        vx: 0,
        vz: 0,
        facingAngle: Math.PI / 2,
        visibleToPlayer: true,
        path: [],
      };
    });
    for (let z = 0; z < nav.height; z++)
      for (let x = 0; x < nav.width; x++) nav.markExplored(x, z);
    run++;
    pause.textContent = '定格';
    rewind();
  }
  theme.onchange = count.onchange = resetScene;
  pose.onchange = weapon.onchange = effect.onchange = rewind;
  reset.onclick = resetScene;
  die.onclick = () => {
    world.enemies = [];
  };
  resetScene();
  document.body.append(panel);
  const loop = (now: number) => {
    const dt = stepping ? 1 / 60 : world.paused ? 0 : Math.min((now - last) / 1000, 0.05) * Number(speed.value),
      interval = now - last;
    last = now;
    time += dt;
    const p = world.player!;
    p.weapons[0] = { weaponId: weapon.value, ammoInMag: 12, reserveAmmo: 48 };
    p.activeWeaponSlot = 0;
    const def = VALIDATED_WEAPONS[weapon.selectedIndex]!;
    p.facingAngle = pose.value === 'turn' ? time * 2.3 : -Math.PI / 2;
    p.isSneaking = pose.value === 'sneak';
    p.isAiming = pose.value === 'aim' && def.slotType !== 'melee';
    p.isBlocking = pose.value === 'aim' && !p.isAiming;
    p.vx = pose.value === 'walk' ? 4.6 : p.isSneaking ? 2.53 : 0;
    p.isMoving = p.vx !== 0;
    p.reloadTimer = pose.value === 'reload' ? 2 - (time % 2) : 0;
    p.reloadDuration = 2;
    const attackPeriod = 1 / def.fireRate;
    if (pose.value === 'swing' && time >= nextStrike) {
      nextStrike += attackPeriod;
      const base = { x: p.x, z: p.z, weaponId: def.id, damageType: def.damageType };
      if (def.slotType === 'melee') {
        world.events.emit('melee_swing', { ...base, arcDeg: def.meleeArcDeg!, range: def.range, angle: p.facingAngle, contacts: 0 });
      } else {
        for (let i = 0; i < def.pellets; i++) {
          const a = p.facingAngle + (i - (def.pellets - 1) / 2) * .065;
          const end = world.nav!.raycastWall(p.x, p.z, Math.cos(a), Math.sin(a), def.range);
          world.events.emit('fire', { ...base, endX: end.x, endZ: end.z, ray: i ? 'extra' : 'primary', isCrit: false });
        }
      }
    }
    p.fireCooldown = pose.value === 'swing' ? nextStrike - time :
      pose.value === 'attack' ? attackPeriod - (time % attackPeriod) : 0;
    p.hp = pose.value === 'hit' ? 100 - (Math.floor(time * 2) % 20) : 100;
    if (time >= nextEffect) {
      nextEffect += 1.4;
      const origin = { x: p.x, z: p.z };
      if (effect.value === 'seal') world.events.emit('seal_cast', { ...origin, radius: 3 });
      if (effect.value === 'parry') world.events.emit('parry', { ...origin, reflected: true });
      if (effect.value === 'blast') world.events.emit('explosion', { ...origin, radius: 2.8 });
    }
    p.shield = effect.value === 'shield' ? 100 : 0;
    p.geneActiveTimer = effect.value === 'gene' ? 10 : 0;
    if (world.rules)
      world.rules.redCandle.phase =
        effect.value === 'candle' ? 'active' : 'calm';
    for (const e of world.enemies) {
      e.vx = p.vx;
      const def = getEnemy(e.defId);
      const span = def.tier === 'boss' ? .42 : .28;
      const phase = time % (span + .6);
      e.windupTimer = Math.max(0, span - phase);
      e.state =
        pose.value === 'attack' && phase < span
          ? 'windup'
          : pose.value === 'hit'
            ? 'stunned'
            : 'idle';
      e.stunTimer = pose.value === 'hit' ? 0.2 : 0;
      e.slowTimer = pose.value === 'slow' ? 1.4 : 0;
      e.hitFlashTimer = pose.value === 'hit' && phase < .12 ? .08 : 0;
      e.facingAngle = Math.PI / 2;
      e.tell = undefined;
      if (pose.value === 'special' && def.tier === 'boss') {
        const kind = def.aiBehavior === 'tyrant' ? 'rush' : def.aiBehavior === 'bride_boss' ? 'blink' : 'shot';
        const duration = BOSS_WARNING[kind];
        const progress = time % (duration + .52);
        const x = p.x - (kind === 'blink' ? 2 : 0), z = p.z + (kind === 'blink' ? 1 : 0);
        e.facingAngle = Math.atan2(z - e.z, x - e.x);
        if (progress < duration)
          e.tell = { kind, duration, remaining: duration - progress, x, z };
      }
    }
    if (stepping) world.paused = false;
    viewport.render(world, dt);
    if (stepping) {
      world.paused = true;
      stepping = false;
    }
    if (!world.paused && warmup > 0) warmup--;
    else if (!world.paused) {
      samples.push(interval);
      if (samples.length > 240) samples.shift();
    }
    if (frame++ % 30 === 0) {
      const canvas = host.querySelector('canvas')!,
        data = canvas.dataset;
      const sorted = [...samples].sort((a, b) => a - b),
        avg = samples.reduce((a, b) => a + b, 0) / Math.max(1, samples.length);
      stats.textContent = `${canvas.width}×${canvas.height} · ${data.visibleEnemies} enemies · ${data.drawCalls} draws · ${data.triangles} triangles · ${data.resources} · ${samples.length} samples · mean ${avg.toFixed(1)} ms / p95 ${(sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(1)} ms · visit ${run} · models ${data.playerModel} · errors ${data.modelErrors || 'none'}`;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  window.addEventListener('pagehide', () => viewport.dispose(), { once: true });
}
