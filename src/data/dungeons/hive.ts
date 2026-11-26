import type { DungeonDef } from '../schemas';

export const HIVE_DUNGEON: DungeonDef = {
  id: 'abyss_hive',
  name: '深渊蜂巢',
  subtitle: 'SECTOR-07 地下生化研究所',
  genreTag: '生化危机 · 暗黑科幻',
  difficultyLabel: '难度 D+ · 推荐新手首刷',
  briefingTeaser:
    '主神警报：目标设施主电网已彻底瘫痪，未知病原体泄露。你必须在抹杀倒计时结束前重启 3 台备用发电机，启动中央撤离电梯并坚守撤离。',
  wisdomHint:
    '【智者通讯】枪声会引来隔壁房间的感染体，建议善用消防斧或 Shift 潜行。西北【保安室】终端似乎存有东区隔离禁区的门禁密钥，里面藏着高价值【T-01 原液样本】（D 级支线）。',
  theme: {
    ambientColor: 0x10202e,
    ambientIntensity: 0.32,
    fogColor: 0x05090e,
    floorPrimary: '#131b24',
    floorAccent: '#1e2c3a',
    wallColor: 0x263240,
    accentLightColor: 0x38bdf8,
    dangerLightColor: 0xef4444,
  },
  tileSize: 1.5,
  timeLimitSec: 600,
  extractionHoldSec: 30,
  mainQuest: {
    title: '重启电力并乘梯撤离',
    description: '找到并重启 3 台备用发电机，随后回到中央撤离电梯激活并坚守 30 秒。',
    targetCount: 3,
    objectiveKind: 'generators',
    rewardPoints: 1200,
  },
  sideQuests: [
    {
      id: 'hive_t01_sample',
      name: '隐藏支线：原始样本',
      description: '在西北保安室终端获取门禁密码，进入东区高危毒气隔离室盗取【T-01 原液样本】并成功带出。',
      rewardPoints: 600,
      rewardSideQuest: { rank: 'D', count: 1 },
    },
    {
      id: 'hive_kill_tyrant',
      name: '隐藏支线：处决暴君',
      description: '电梯启动后【暴君·零号】将苏醒追杀。不要逃避——正面将其击杀！',
      rewardPoints: 1500,
      rewardSideQuest: { rank: 'C', count: 1 },
    },
  ],
  ruleIds: ['power_outage', 'acoustic_horde', 'viral_air'],
  playerSpawn: { gridX: 14, gridZ: 12 },
  layout: [
    '################################', // 0
    '#........#..........#..........#', // 1
    '#........#..........#..........#', // 2
    '#........D..........D..........#', // 3
    '#........#..........#..........#', // 4
    '#........#..........#..........#', // 5
    '#........#..........#..........#', // 6
    '####D#####....##....#####D######', // 7
    '#........#..........#..........#', // 8
    '#........#...EEEE...#..VVVVVV..#', // 9
    '#........D...EEEE...D..VVVVVV..#', // 10
    '#........D...EEEE...D..VVVVVV..#', // 11
    '#........#...EEEE...#..VVVVVV..#', // 12
    '#........#..........#..........#', // 13
    '####D#####....##....#####D######', // 14
    '#........#..........#..........#', // 15
    '#........#..........#..........#', // 16
    '#........D..........D..........#', // 17
    '#........#..........#..........#', // 18
    '#........#..........#..........#', // 19
    '#........#..........#..........#', // 20
    '#........#..........#..........#', // 21
    '#........#..........#..........#', // 22
    '################################', // 23
  ],
  rooms: [
    { name: '保安警卫室', x: 1, z: 1, w: 8, h: 6 },
    { name: '一号发电机房', x: 10, z: 1, w: 10, h: 6 },
    { name: '生化培养室', x: 21, z: 1, w: 10, h: 6 },
    { name: '二号发电机房', x: 1, z: 8, w: 8, h: 6 },
    { name: '中央电梯大厅', x: 10, z: 8, w: 10, h: 6 },
    { name: '高危隔离禁区', x: 21, z: 8, w: 10, h: 6 },
    { name: '医疗储藏间', x: 1, z: 15, w: 8, h: 8 },
    { name: '南区转运走廊', x: 10, z: 15, w: 10, h: 8 },
    { name: '三号发电机房', x: 21, z: 15, w: 10, h: 8 },
  ],
  interactables: [
    {
      id: 'gen_north',
      kind: 'generator',
      label: '备用发电机 #1（北区）',
      gridX: 15,
      gridZ: 2,
      roomName: '一号发电机房',
    },
    {
      id: 'gen_west',
      kind: 'generator',
      label: '备用发电机 #2（西区）',
      gridX: 3,
      gridZ: 10,
      roomName: '二号发电机房',
    },
    {
      id: 'gen_southeast',
      kind: 'generator',
      label: '备用发电机 #3（东南区）',
      gridX: 27,
      gridZ: 20,
      roomName: '三号发电机房',
    },
    {
      id: 'hive_extraction',
      kind: 'extraction',
      label: '中央撤离电梯控制台',
      gridX: 15,
      gridZ: 10,
      roomName: '中央电梯大厅',
    },
    {
      id: 'sec_terminal',
      kind: 'terminal',
      label: '保安室门禁终端',
      gridX: 3,
      gridZ: 2,
      roomName: '保安警卫室',
      setsFlag: 'hive_access_code',
      noteTitle: '高危隔离区授权密钥',
      noteBody: '动态密码 [OMEGA-739] 已同步至主神腕表。东区【高危隔离禁区】保险柜现可解锁，请注意室内弥漫高浓度 T-01 病毒气溶胶。',
    },
    {
      id: 't01_sample_case',
      kind: 'sample_case',
      label: 'T-01 原液样本保险柜',
      gridX: 28,
      gridZ: 10,
      roomName: '高危隔离禁区',
      requiresFlag: 'hive_access_code',
      setsFlag: 'has_t01_sample',
    },
    {
      id: 'med_crate',
      kind: 'supply_crate',
      label: '应急医疗补给箱',
      gridX: 3,
      gridZ: 20,
      roomName: '医疗储藏间',
      lootPoints: 220,
      lootAmmo: 24,
    },
    {
      id: 'bio_crate',
      kind: 'supply_crate',
      label: '战术军械箱',
      gridX: 28,
      gridZ: 2,
      roomName: '生化培养室',
      lootPoints: 180,
      lootAmmo: 18,
    },
    {
      id: 'hive_note_1',
      kind: 'lore_note',
      label: '染血的安保备忘录',
      gridX: 12,
      gridZ: 12,
      roomName: '中央电梯大厅',
      noteTitle: '蜂巢紧急规程 #04',
      noteBody:
        '1. 断电后设施仅剩应急冷光，务必保持手电对准未知区域。\n2. 感染体听觉极其敏锐——霰弹枪的轰鸣会把整层楼的怪物引过来。\n3. 千万不要长时间停留在东区绿色毒雾中，除非你注射过抗病毒血统。',
    },
    {
      id: 'hive_note_2',
      kind: 'lore_note',
      label: '实验员遗留日志',
      gridX: 6,
      gridZ: 18,
      roomName: '医疗储藏间',
      noteTitle: '暴君·零号封存警告',
      noteBody:
        '一旦中央电梯恢复供电，南区休眠舱的【暴君·零号】也会随之解冻。它的装甲能弹开 40% 普通子弹——要么拖延 30 秒撤离，要么开启基因锁用穿甲/爆破武器轰碎它！',
    },
  ],
  spawns: [
    { id: 'sp_z1', enemyId: 'zombie_normal', gridX: 13, gridZ: 4, roomName: '一号发电机房', spawnTrigger: 'initial' },
    { id: 'sp_z2', enemyId: 'zombie_normal', gridX: 17, gridZ: 4, roomName: '一号发电机房', spawnTrigger: 'initial' },
    { id: 'sp_z3', enemyId: 'zombie_normal', gridX: 5, gridZ: 11, roomName: '二号发电机房', spawnTrigger: 'initial' },
    { id: 'sp_z4', enemyId: 'zombie_stalker', gridX: 4, gridZ: 4, roomName: '保安警卫室', spawnTrigger: 'initial' },
    { id: 'sp_z5', enemyId: 'zombie_stalker', gridX: 25, gridZ: 4, roomName: '生化培养室', spawnTrigger: 'initial' },
    { id: 'sp_z6', enemyId: 'zombie_normal', gridX: 24, gridZ: 18, roomName: '三号发电机房', spawnTrigger: 'initial' },
    { id: 'sp_z7', enemyId: 'zombie_stalker', gridX: 28, gridZ: 18, roomName: '三号发电机房', spawnTrigger: 'initial' },
    { id: 'sp_z8', enemyId: 'zombie_normal', gridX: 6, gridZ: 19, roomName: '医疗储藏间', spawnTrigger: 'initial' },
    { id: 'sp_z9', enemyId: 'zombie_normal', gridX: 14, gridZ: 18, roomName: '南区转运走廊', spawnTrigger: 'initial' },
    { id: 'sp_z10', enemyId: 'zombie_normal', gridX: 26, gridZ: 12, roomName: '高危隔离禁区', spawnTrigger: 'initial' },
    {
      id: 'sp_tyrant',
      enemyId: 'tyrant_zero',
      gridX: 15,
      gridZ: 20,
      roomName: '南区转运走廊',
      spawnTrigger: 'extraction',
    },
    {
      id: 'sp_ext_stalker',
      enemyId: 'zombie_stalker',
      gridX: 15,
      gridZ: 5,
      roomName: '一号发电机房',
      spawnTrigger: 'extraction',
    },
  ],
  ambientLights: [
    { gridX: 15, gridZ: 10, color: 0x38bdf8, intensity: 2.0, distance: 12, flicker: false },
    { gridX: 15, gridZ: 2, color: 0x0ea5e9, intensity: 1.5, distance: 9, flicker: true },
    { gridX: 3, gridZ: 10, color: 0x0ea5e9, intensity: 1.5, distance: 9, flicker: true },
    { gridX: 27, gridZ: 20, color: 0x0ea5e9, intensity: 1.5, distance: 9, flicker: true },
    { gridX: 26, gridZ: 10, color: 0x22c55e, intensity: 2.2, distance: 10, flicker: true },
    { gridX: 3, gridZ: 2, color: 0xef4444, intensity: 1.4, distance: 8, flicker: true },
    { gridX: 15, gridZ: 19, color: 0xef4444, intensity: 1.5, distance: 9, flicker: true },
  ],
};
