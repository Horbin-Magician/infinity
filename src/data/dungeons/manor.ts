import type { DungeonDef } from '../schemas';

export const MANOR_DUNGEON: DungeonDef = {
  id: 'huaiyin_manor',
  name: '槐阴囍宅',
  subtitle: '中式民俗 · 规则怪谈古宅',
  genreTag: '中式民俗 · 规则怪谈',
  difficultyLabel: '难度 C · 需灵异/火焰破防',
  briefingTeaser:
    '主神警报：子时阴气大盛，此间鬼怪免疫 70% 物理伤害。集齐 3 枚【镇魂铜钱】于正堂香案镇压煞气即可打开生门。谨记宅中红烛规矩。',
  wisdomHint:
    '【智者通讯】普通枪械在此地极度乏力！建议兑换【朱砂附魔左轮】【百年桃木剑】或【茅山散修】血统。听到诡异唢呐铃声且灯火骤暗时，立刻停手站定不动！',
  theme: {
    ambientColor: 0x261014,
    ambientIntensity: 0.34,
    fogColor: 0x0b0507,
    floorPrimary: '#1b1416',
    floorAccent: '#2b1d1e',
    wallColor: 0x3a2826,
    accentLightColor: 0xdc2626,
    dangerLightColor: 0x10b981,
  },
  tileSize: 1.5,
  timeLimitSec: 720,
  extractionHoldSec: 15,
  mainQuest: {
    title: '收集镇魂铜钱并镇压正堂',
    description: '在古宅各厢房集齐 3 枚【镇魂铜钱】，返回正堂香案安放并坚守 15 秒破局撤离。',
    targetCount: 3,
    objectiveKind: 'copper_coins',
    rewardPoints: 1500,
  },
  sideQuests: [
    {
      id: 'manor_red_letters',
      name: '隐藏支线：红妆遗恨',
      description: '在古宅中集齐 3 份残缺冥婚书信，揭示真相并在正堂完成超度（自动触发额外支线嘉奖）。',
      rewardPoints: 1200,
      rewardSideQuest: { rank: 'C', count: 1 },
    },
    {
      id: 'manor_slay_bride',
      name: '隐藏支线：斩煞破阵',
      description: '正面击杀怨灵之主【冥婚新娘】，以雷霆手段强行破除鬼域。',
      rewardPoints: 1800,
      rewardSideQuest: { rank: 'C', count: 1 },
    },
  ],
  ruleIds: ['weak_yang', 'red_candle', 'sanity_erosion'],
  playerSpawn: { gridX: 15, gridZ: 20 },
  layout: [
    '################################', // 0
    '#........#..........#..........#', // 1
    '#..VVVV..#....VV....#..........#', // 2
    '#..VVVV..D....VV....D..........#', // 3
    '#..VVVV..#..........#..........#', // 4
    '#........#..........#..........#', // 5
    '#........#..........#..........#', // 6
    '####D#####....##....#####D######', // 7
    '#........#..........#..........#', // 8
    '#........#...EEEE...#..........#', // 9
    '#........D...EEEE...D..........#', // 10
    '#........D...EEEE...D..........#', // 11
    '#........#...EEEE...#..........#', // 12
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
    { name: '后院荒井', x: 1, z: 1, w: 8, h: 6 },
    { name: '阴煞祠堂', x: 10, z: 1, w: 10, h: 6 },
    { name: '东厢书房', x: 21, z: 1, w: 10, h: 6 },
    { name: '西厢花厅', x: 1, z: 8, w: 8, h: 6 },
    { name: '正堂香案', x: 10, z: 8, w: 10, h: 6 },
    { name: '偏房药阁', x: 21, z: 8, w: 10, h: 6 },
    { name: '门房耳室', x: 1, z: 15, w: 8, h: 8 },
    { name: '青石前院', x: 10, z: 15, w: 10, h: 8 },
    { name: '纸扎库房', x: 21, z: 15, w: 10, h: 8 },
  ],
  interactables: [
    {
      id: 'coin_west',
      kind: 'copper_coin',
      label: '镇魂铜钱（西厢）',
      gridX: 3,
      gridZ: 10,
      roomName: '西厢花厅',
    },
    {
      id: 'coin_east',
      kind: 'copper_coin',
      label: '镇魂铜钱（偏房）',
      gridX: 28,
      gridZ: 10,
      roomName: '偏房药阁',
    },
    {
      id: 'coin_shrine',
      kind: 'copper_coin',
      label: '镇魂铜钱（祠堂）',
      gridX: 15,
      gridZ: 2,
      roomName: '阴煞祠堂',
    },
    {
      id: 'manor_altar',
      kind: 'extraction',
      label: '正堂香案（镇煞开生门）',
      gridX: 15,
      gridZ: 10,
      roomName: '正堂香案',
    },
    {
      id: 'letter_1',
      kind: 'clue_letter',
      label: '残缺书信·壹（井边）',
      gridX: 4,
      gridZ: 3,
      roomName: '后院荒井',
      noteTitle: '湿透的绝命帕',
      noteBody: '“甲子年七月半，沉井配阴亲。红烛燃尽之时，切莫回首，切莫挪步。”',
    },
    {
      id: 'letter_2',
      kind: 'clue_letter',
      label: '残缺书信·贰（书房）',
      gridX: 27,
      gridZ: 3,
      roomName: '东厢书房',
      noteTitle: '族谱撕页',
      noteBody: '“镇魂三钱封其骨，若能齐聚三书以告其名，怨念自散，不必强诛。”',
    },
    {
      id: 'letter_3',
      kind: 'clue_letter',
      label: '残缺书信·叁（库房）',
      gridX: 27,
      gridZ: 20,
      roomName: '纸扎库房',
      noteTitle: '嫁衣清单',
      noteBody: '“新娘本名沈晚晴。凡持镇魂符与朱砂者，可破其阴煞纸阵。”',
    },
    {
      id: 'manor_note_rule',
      kind: 'lore_note',
      label: '门口泛黄告示',
      gridX: 13,
      gridZ: 18,
      roomName: '青石前院',
      noteTitle: '槐阴宅夜行禁忌',
      noteBody:
        '【铁律一】唢呐铃响、红烛骤暗时，切勿移动与开火！违者厉鬼索命（替死纸人可挡一劫）。\n【铁律二】宅中纸人阴侍不惧凡铁子弹（物理减伤 70%），唯火与灵异法器可伤。',
    },
    {
      id: 'manor_crate',
      kind: 'supply_crate',
      label: '道士遗留百宝箱',
      gridX: 4,
      gridZ: 19,
      roomName: '门房耳室',
      lootPoints: 260,
      lootAmmo: 18,
    },
  ],
  spawns: [
    { id: 'mp_w1', enemyId: 'paper_wraith', gridX: 5, gridZ: 11, roomName: '西厢花厅', spawnTrigger: 'initial' },
    { id: 'mp_w2', enemyId: 'paper_wraith', gridX: 25, gridZ: 11, roomName: '偏房药阁', spawnTrigger: 'initial' },
    { id: 'mp_w3', enemyId: 'paper_wraith', gridX: 14, gridZ: 4, roomName: '阴煞祠堂', spawnTrigger: 'initial' },
    { id: 'mp_w4', enemyId: 'paper_wraith', gridX: 25, gridZ: 4, roomName: '东厢书房', spawnTrigger: 'initial' },
    { id: 'mp_w5', enemyId: 'paper_wraith', gridX: 25, gridZ: 19, roomName: '纸扎库房', spawnTrigger: 'initial' },
    { id: 'mp_w6', enemyId: 'paper_wraith', gridX: 5, gridZ: 4, roomName: '后院荒井', spawnTrigger: 'initial' },
    {
      id: 'mp_bride',
      enemyId: 'ghost_bride',
      gridX: 15,
      gridZ: 3,
      roomName: '阴煞祠堂',
      spawnTrigger: 'extraction',
    },
  ],
  ambientLights: [
    { gridX: 15, gridZ: 10, color: 0xdc2626, intensity: 2.2, distance: 12, flicker: true },
    { gridX: 15, gridZ: 20, color: 0xea580c, intensity: 1.8, distance: 10, flicker: true },
    { gridX: 15, gridZ: 2, color: 0x10b981, intensity: 2.0, distance: 10, flicker: true },
    { gridX: 3, gridZ: 10, color: 0xdc2626, intensity: 1.5, distance: 8, flicker: true },
    { gridX: 27, gridZ: 10, color: 0xdc2626, intensity: 1.5, distance: 8, flicker: true },
    { gridX: 4, gridZ: 3, color: 0x10b981, intensity: 1.6, distance: 8, flicker: true },
  ],
};
