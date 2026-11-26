import type { DungeonDef } from '../schemas';

export const EXPRESS_DUNGEON: DungeonDef = {
  id: 'zero_express',
  name: '零号列车',
  subtitle: '失控跨位面蒸汽快车 · 轮回团战',
  genreTag: '蒸汽朋克 · 敌对轮回者入侵',
  difficultyLabel: '难度 B- · 推荐穿甲武器/道具配装',
  briefingTeaser:
    '主神警报：目标蒸汽列车正冲向位面裂隙！请沿线性车厢突破至车头，解除 3 处【紧急制动锁】并接管驾驶台。警告：检测到敌对轮回小队信号同步降临！',
  wisdomHint:
    '【智者通讯】狭长车厢的金属闸门可按 [F] 开关阻断视线。露天连接甲板存在【车顶狂风】侧推力。车头遭遇敌对轮回者【孤狼 K】时，可用【高频震动刀】右键弹反其电磁弹或开启基因锁强攻！',
  theme: {
    ambientColor: 0x241c14,
    ambientIntensity: 0.36,
    fogColor: 0x0b0907,
    floorPrimary: '#1f1914',
    floorAccent: '#382a1e',
    wallColor: 0x4b3828,
    accentLightColor: 0xf59e0b,
    dangerLightColor: 0xef4444,
  },
  tileSize: 1.5,
  timeLimitSec: 660,
  extractionHoldSec: 20,
  mainQuest: {
    title: '解除制动锁并夺取车头控制权',
    description: '沿列车推进，解除 3 处【紧急制动锁】，抵达车头驾驶台接管列车并坚守 20 秒撤离。',
    targetCount: 3,
    objectiveKind: 'brake_locks',
    rewardPoints: 1800,
  },
  sideQuests: [
    {
      id: 'express_black_box',
      name: '隐藏支线：列车黑匣子',
      description: '在重甲货舱夺取加密的【列车黑匣子】并带出副本。',
      rewardPoints: 800,
      rewardSideQuest: { rank: 'D', count: 1 },
    },
    {
      id: 'express_kill_rival',
      name: '隐藏支线：团战猎杀',
      description: '击败降临争夺控制权的敌对轮回者【孤狼·K】，夺取 B 级支线与丰厚奖励点！',
      rewardPoints: 2200,
      rewardSideQuest: { rank: 'B', count: 1 },
    },
  ],
  ruleIds: ['gale_wind', 'rival_invasion'],
  playerSpawn: { gridX: 3, gridZ: 7 },
  layout: [
    '############################################', // 0
    '############################################', // 1
    '####......VVVV......VVVV......VVVV......####', // 2  车顶强风通道(北)
    '####......VVVV......VVVV......VVVV......####', // 3
    '####..###.####..###.####..###.####..###.####', // 4
    '#.......#........#........#........#.......#', // 5
    '#.......#........#........#........#..EEE..#', // 6
    '#.......D........D........D........D..EEE..#', // 7  车厢主轴通道(带可交互门)
    '#.......D........D........D........D..EEE..#', // 8
    '#.......#........#........#........#..EEE..#', // 9
    '#.......#........#........#........#.......#', // 10
    '####..###.####..###.####..###.####..###.####', // 11
    '####......VVVV......VVVV......VVVV......####', // 12 车顶强风通道(南)
    '####......VVVV......VVVV......VVVV......####', // 13
    '############################################', // 14
    '############################################', // 15
  ],
  rooms: [
    { name: '末节守车', x: 1, z: 5, w: 7, h: 6 },
    { name: '二等客舱', x: 9, z: 5, w: 8, h: 6 },
    { name: '蒸汽餐车', x: 18, z: 5, w: 8, h: 6 },
    { name: '重甲货舱', x: 27, z: 5, w: 8, h: 6 },
    { name: '车头控制室', x: 36, z: 5, w: 7, h: 6 },
    { name: '北侧强风甲板', x: 4, z: 2, w: 36, h: 2 },
    { name: '南侧强风甲板', x: 4, z: 12, w: 36, h: 2 },
  ],
  interactables: [
    {
      id: 'brake_1',
      kind: 'brake_lock',
      label: '紧急制动锁 #1（客舱）',
      gridX: 13,
      gridZ: 6,
      roomName: '二等客舱',
    },
    {
      id: 'brake_2',
      kind: 'brake_lock',
      label: '紧急制动锁 #2（餐车）',
      gridX: 22,
      gridZ: 9,
      roomName: '蒸汽餐车',
    },
    {
      id: 'brake_3',
      kind: 'brake_lock',
      label: '紧急制动锁 #3（货舱）',
      gridX: 31,
      gridZ: 6,
      roomName: '重甲货舱',
    },
    {
      id: 'express_console',
      kind: 'extraction',
      label: '车头主控驾驶台',
      gridX: 39,
      gridZ: 7,
      roomName: '车头控制室',
    },
    {
      id: 'express_black_box_item',
      kind: 'black_box',
      label: '加密列车黑匣子',
      gridX: 31,
      gridZ: 10,
      roomName: '重甲货舱',
      setsFlag: 'has_black_box',
    },
    {
      id: 'express_crate_1',
      kind: 'supply_crate',
      label: '列车长军械箱',
      gridX: 11,
      gridZ: 10,
      roomName: '二等客舱',
      lootPoints: 240,
      lootAmmo: 24,
    },
    {
      id: 'express_crate_2',
      kind: 'supply_crate',
      label: '餐车应急补给箱',
      gridX: 22,
      gridZ: 5,
      roomName: '蒸汽餐车',
      lootPoints: 260,
      lootAmmo: 24,
    },
    {
      id: 'express_note_1',
      kind: 'lore_note',
      label: '列车调度紧急电报',
      gridX: 5,
      gridZ: 6,
      roomName: '末节守车',
      noteTitle: '零号列车团战警示',
      noteBody:
        '1. 车厢间金属气密门可按 [F] 开关，用于阻挡追兵或切断敌对狙击视野。\n2. 车厢外侧露天风道刮着烈风，可用于绕后包抄。\n3. 抵达车头启动控制权时，敌对轮回者【孤狼 K】将立即现身拦截——小心他的电磁连射与基因锁爆发！',
    },
  ],
  spawns: [
    { id: 'ex_a1', enemyId: 'steam_automaton', gridX: 12, gridZ: 7, roomName: '二等客舱', spawnTrigger: 'initial' },
    { id: 'ex_a2', enemyId: 'steam_automaton', gridX: 15, gridZ: 9, roomName: '二等客舱', spawnTrigger: 'initial' },
    { id: 'ex_a3', enemyId: 'steam_automaton', gridX: 21, gridZ: 7, roomName: '蒸汽餐车', spawnTrigger: 'initial' },
    { id: 'ex_a4', enemyId: 'zombie_stalker', gridX: 24, gridZ: 2, roomName: '北侧强风甲板', spawnTrigger: 'initial' },
    { id: 'ex_a5', enemyId: 'steam_automaton', gridX: 30, gridZ: 8, roomName: '重甲货舱', spawnTrigger: 'initial' },
    { id: 'ex_a6', enemyId: 'steam_automaton', gridX: 33, gridZ: 6, roomName: '重甲货舱', spawnTrigger: 'initial' },
    {
      id: 'ex_rival_boss',
      enemyId: 'rival_wolf_k',
      gridX: 29,
      gridZ: 7,
      roomName: '重甲货舱',
      spawnTrigger: 'extraction',
    },
    {
      id: 'ex_ext_guard',
      enemyId: 'steam_automaton',
      gridX: 38,
      gridZ: 10,
      roomName: '车头控制室',
      spawnTrigger: 'extraction',
    },
  ],
  ambientLights: [
    { gridX: 4, gridZ: 7, color: 0xf59e0b, intensity: 2.0, distance: 11, flicker: false },
    { gridX: 13, gridZ: 7, color: 0xfbbf24, intensity: 1.8, distance: 11, flicker: true },
    { gridX: 22, gridZ: 7, color: 0xf97316, intensity: 1.9, distance: 11, flicker: true },
    { gridX: 31, gridZ: 7, color: 0xef4444, intensity: 1.8, distance: 11, flicker: true },
    { gridX: 39, gridZ: 7, color: 0x38bdf8, intensity: 2.2, distance: 12, flicker: false },
  ],
};
