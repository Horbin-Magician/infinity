import { startFixture } from '@/tests/startFixture';
import { describe, expect, it } from 'vitest';
import { GameWorld } from '@/core/GameWorld';
import { clockText, measure, milestones, missionCopy, planRoute, waypointAt } from './navigation';

function setup(id: string) {
  const world = new GameWorld({ seed: 42, storage: null });
  startFixture(world, id);
  const plan = (pin: string | null = null) => planRoute(
    world.nav!, world.dungeon!, world.player!, milestones(world.interactables, world.echo, world.quest!),
    world.quest!.mainReadyToExtract, pin
  );
  return { world, plan };
}

describe('远征导航', () => {
  it('自定路标能引向甲板，不指向墙或关闭的门', () => {
    const { world } = setup('zero_express');
    const nav = world.nav!, dungeon = world.dungeon!;
    const mark = (gx: number, gz: number) => {
      const dot = nav.gridToWorldCenter(gx, gz);
      return waypointAt(nav, dungeon, dot.x - 0.2, dot.z + 0.1);
    };
    expect(mark(0, 0)).toBeNull();
    nav.setDoorClosed(9, 8, true);
    expect(mark(9, 8)).toBeNull();
    const point = mark(23, 16)!;
    expect(point).toMatchObject({ ...nav.gridToWorldCenter(23, 16), roomName: '南侧强风甲板' });
    const goals = milestones(world.interactables, world.echo, world.quest!);
    const route = planRoute(nav, dungeon, world.player!, [...goals, point], false, point.id);
    expect(route!.target).toBe(point);
    expect(route!.path.at(-1)).toEqual(nav.gridToWorldCenter(23, 16));
  });

  it('锁定广播后自动导航优先回守车，手动标记仍有效', () => {
    const { world, plan } = setup('zero_express');
    world.startEcho();
    const echo = plan()!.target;
    world.quest!.committedRoute = 'alternate';
    world.quest!.flags.broadcasting = true;
    expect(plan()?.target.id).toBe('express_escape');
    expect(plan(echo.id)?.target.type).toBe('echo');
  });
  it.each(['abyss_hive', 'huaiyin_manor', 'zero_express'])('%s 同步主线、回声与撤离', id => {
    const { world, plan } = setup(id);
    const mainTargets = milestones(world.interactables, world.echo, world.quest!).filter(t => t.type === 'main');
    expect(mainTargets).toHaveLength(world.quest!.mainObjectiveTarget);
    expect(plan()?.target.type).toBe('main');
    expect(world.startEcho()).toBe(true);
    expect(plan()?.target.type).toBe('echo');
    const target = mainTargets[1]!;
    expect(plan(target.id)?.target.id).toBe(target.id);
    world.interactables.find(t => t.id === target.id)!.completed = true;
    expect(plan(target.id)?.target.type).toBe('echo');
    world.echo!.progress++;
    expect(plan()?.target.roomName).toBe(world.echo!.stages[1]?.roomName);
    world.echo!.status = 'expired';
    expect(plan()?.target.type).toBe('main');
    for (const item of world.interactables)
      if (mainTargets.some(t => t.id === item.id)) item.completed = true;
    world.quest!.mainReadyToExtract = true;
    expect(plan()?.target.type).toBe('exit');
  });

  it('关闭房门后提示开门，规划导航不修改门状态', () => {
    const { world, plan } = setup('abyss_hive');
    const grid = world.nav!;
    Object.assign(world.player!, grid.gridToWorldCenter(3, 3));
    grid.setDoorClosed(4, 7, true);
    grid.setDoorClosed(9, 3, true);
    const sealed = plan();
    expect(sealed?.viaClosedDoor).toBe(true);
    expect(grid.isDoorClosed(4, 7)).toBe(true);
    expect(grid.isDoorClosed(9, 3)).toBe(true);
    grid.setDoorClosed(9, 3, false);
    expect(plan()?.viaClosedDoor).toBe(false);
  });

  it('倒计时向上取整并钳制到零', () => {
    expect(clockText(59.1)).toBe('01:00');
    expect(clockText(-0.1)).toBe('00:00');
  });

  it('移动时按路径更新剩余距离，不把障碍物间的直线当成路线', () => {
    const { world, plan } = setup('abyss_hive');
    const player = world.player!;
    const route = plan('gen_north')!;
    const direct = Math.hypot(route.target.x - player.x, route.target.z - player.z);
    expect(route.distance).toBeGreaterThan(direct);
    expect(measure(route.path[0]!, route.path)).toBeLessThan(route.distance);
  });

  it('超度分支按真实剩余时间指引撤离', () => {
    const { world } = setup('huaiyin_manor');
    const quest = world.quest!;
    const mission = () => missionCopy(world.dungeon!, quest);
    quest.flags.manor_truth_revealed = true;
    quest.mainReadyToExtract = true;
    expect(mission().description).toContain('超度');
    quest.extractionActive = true;
    quest.extractionRemainingSec = 8;
    expect(mission().description).toContain('00:08');
    quest.extractionRemainingSec = 0;
    expect(mission().title).toContain('撤离');
  });
});
