import { startFixture } from '@/tests/startFixture';
// Real gameplay renderer with deterministic actors and controls; no simulation or saves.
import { GameWorld } from '@/core/GameWorld';
import { ThreeViewport } from '@/render/ThreeViewport';
import { addCandidatePicker, addCastPicker } from './review-candidate';
import {
  VALIDATED_DUNGEONS,
  VALIDATED_ENEMIES,
  VALIDATED_WEAPONS,
} from '@/data';

export function mountArtReview(): void {
  const world = new GameWorld({ storage: null, seed: 42 });
  const host = document.getElementById('root')!;
  host.style.cssText = 'position:fixed;inset:0';
  const viewport = new ThreeViewport(host);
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
    ['attack', '攻击蓄力'],
    ['hit', '受击'],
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
  ]);
  const count = select('敌人数', [
    ['8', '8 名敌人'],
    ['16', '16 名敌人'],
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
    p.x = center.x;
    p.z = center.z + 1.5;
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
    world.enemies = Array.from({ length: Number(count.value) }, (_, i) => {
      const def = VALIDATED_ENEMIES[i % VALIDATED_ENEMIES.length]!;
      const point =
        tiles[Math.floor((i * tiles.length) / Number(count.value))]!;
      return {
        ...prototype,
        ...point,
        id: `review-${run}-${i}`,
        defId: def.id,
        hp: 100,
        maxHp: 100,
        vx: 0,
        vz: 0,
        facingAngle: Math.PI / 2,
        visibleToPlayer: true,
        path: [],
      };
    });
    nav.explored.fill(1);
    run++;
    warmup = 60;
    samples.length = 0;
  }
  theme.onchange = count.onchange = resetScene;
  pose.onchange = weapon.onchange = effect.onchange = () => {
    warmup = 60;
    samples.length = 0;
  };
  reset.onclick = resetScene;
  die.onclick = () => {
    world.enemies = [];
  };
  resetScene();
  document.body.append(panel);
  const loop = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05),
      interval = now - last;
    last = now;
    const p = world.player!;
    p.weapons[0] = { weaponId: weapon.value, ammoInMag: 12, reserveAmmo: 48 };
    p.activeWeaponSlot = 0;
    p.vx = pose.value === 'walk' ? 3 : 0;
    p.isMoving = p.vx !== 0;
    p.reloadTimer = pose.value === 'reload' ? 2 - ((now / 1000) % 2) : 0;
    p.reloadDuration = 2;
    const attackPeriod = 1 / VALIDATED_WEAPONS[weapon.selectedIndex]!.fireRate;
    p.fireCooldown = pose.value === 'attack' ? attackPeriod - ((now / 1000) % attackPeriod) : 0;
    p.hp = pose.value === 'hit' ? 100 - (Math.floor(now / 500) % 20) : 100;
    p.shield = effect.value === 'shield' ? 100 : 0;
    p.geneActiveTimer = effect.value === 'gene' ? 10 : 0;
    if (world.rules)
      world.rules.redCandle.phase =
        effect.value === 'candle' ? 'active' : 'calm';
    for (const [i, e] of world.enemies.entries()) {
      e.vx = p.vx;
      const span = VALIDATED_ENEMIES[i % VALIDATED_ENEMIES.length]!.tier === 'boss' ? .42 : .28;
      const phase = now / 1000 % (span + .6);
      e.windupTimer = Math.max(0, span - phase);
      e.state =
        pose.value === 'attack' && phase < span
          ? 'windup'
          : pose.value === 'hit'
            ? 'stunned'
            : 'idle';
      e.stunTimer = pose.value === 'hit' ? 0.2 : 0;
      e.hitFlashTimer = pose.value === 'hit' && phase < .12 ? .08 : 0;
    }
    viewport.render(world, dt);
    if (warmup > 0) warmup--;
    else {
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
