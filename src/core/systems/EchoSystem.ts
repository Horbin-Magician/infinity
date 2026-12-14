import type { EventBus } from '../EventBus';
import type { SaveDataV1 } from '@/data';
import { createRng, dist, type Vec2 } from '../math/vec2';
import type { GridNav } from '../nav/GridNav';
import type { EchoStage, EchoState, InteractableEntity } from '../types';
import { INTERACT_RANGE } from './InteractionSystem';

export const ECHO_REWARD = 600;
export const ECHO_DURATION = 75;
export const ECHO_TITLES: Readonly<Record<string, string>> = {
  abyss_hive: '夜班点名',
  huaiyin_manor: '替嫁',
  zero_express: '返程票',
};

// Each beat has its own set of landmarks. Alternate readings should still
// tell a coherent story, without requiring the player to use up any object.
type Beat = ReadonlyArray<readonly [landmarkId: string, fragment: string]>;
const STORIES: Record<string, readonly [Beat, Beat, Beat]> = {
  abyss_hive: [
    [
      ['med_crate', '护士剪下我的腕带，说我三天前就出院了。'],
      ['sec_terminal', '门禁记录上，我今天刷了七次出门卡。'],
      ['south_cache', '休眠舱里有人敲了六下。我鬼使神差地敲了第七下。'],
    ],
    [
      ['gen_west', '走廊里传来点名声。又轮到我了。'],
      ['gen_north', '整层都断了电，广播还在念我的名字。'],
    ],
    [
      ['bio_crate', '培养罐里的七个我，一起答了声“到”。'],
      ['gen_southeast', '第七声“到”落下，我才发觉自己没张嘴。'],
    ],
  ],
  huaiyin_manor: [
    [
      ['manor_crate', '师父收了双份的喜钱，嘱我替他送亲。'],
      ['coin_west', '我来喝喜酒，管家却领我进了梳妆间。'],
    ],
    [
      ['letter_3', '两顶纸轿并排停着，空的那顶还在晃。'],
      ['coin_east', '合卺酒里泡着一张纸，写的是我的生辰。'],
      ['manor_yard', '我掀开茶盏，盏底压着一绺用红线系好的头发。'],
    ],
    [['letter_2', '族谱上，新娘的名字还没干。是我。']],
  ],
  zero_express: [
    [
      ['express_crate_2', '餐车里那人用我的嗓音，叫了两份早餐。'],
      ['brake_2', '对座的人把半张车票推给我，叫我回去找他。'],
    ],
    [['express_crate_1', '我折回客舱。座位上只剩半张返程票。']],
    [
      ['express_black_box_item', '录音里，我正叫自己千万别上车。'],
      ['brake_3', '车窗上映出两个人。只有一个跟我挥手道别。'],
      ['express_deck', '风把另外半张票吹回我手里。两张背面都是我的指印。'],
    ],
  ],
};

export function readEchoTape(save: SaveDataV1, dungeonId: string): string[] {
  const record = save.dungeonRecords[dungeonId];
  if (!record?.echoClears) return [];
  // If a landmark was retired, use the canonical version of that beat.
  return STORIES[dungeonId]?.map((beat, index) =>
    (beat.find(([id]) => id === record.echoTape?.[index]) ?? beat[0]!)[1]
  ) ?? [];
}

export function echoProgress(save: SaveDataV1) {
  const ids = Object.keys(STORIES);
  const recovered = ids.filter(id => save.dungeonRecords[id]?.echoClears).length;
  return { recovered, total: ids.length, complete: recovered === ids.length };
}

export function createEcho(
  dungeonId: string,
  seed: number,
  landmarks: readonly InteractableEntity[],
  nav: GridNav,
  spawn: Vec2
): EchoState | null {
  const story = STORIES[dungeonId];
  const title = ECHO_TITLES[dungeonId];
  if (!story || !title) return null;

  // Independent random stream so the route never perturbs the encounter RNG.
  const rng = createRng(seed ^ 0xec40);
  const stages: EchoStage[] = [];
  for (const beat of story) {
    const candidates: EchoStage[] = [];
    for (const [id, fragment] of beat) {
      const item = landmarks.find((entry) => entry.id === id);
      if (!item || item.requiresFlag) continue;
      const { x, z, label, roomName } = item;
      if (nav.getTileAtWorld(x, z) !== 'floor') continue;
      const from = stages.at(-1) ?? spawn;
      if (!nav.findPath(from.x, from.z, x, z).length) continue;
      candidates.push({ id, x, z, label, roomName, fragment });
    }
    if (!candidates.length) return null;
    stages.push(candidates[Math.floor(rng() * candidates.length)]!);
  }

  return {
    title,
    status: 'available',
    progress: 0,
    durationSec: ECHO_DURATION,
    remainingSec: ECHO_DURATION,
    rewardPoints: ECHO_REWARD,
    stages,
  };
}

export function updateEcho(
  echo: EchoState,
  worldDt: number,
  player: Vec2,
  nav: GridNav,
  events: EventBus,
  alertEnemiesAt: (x: number, z: number, radius: number) => void
): void {
  if (echo.status !== 'active') return;
  echo.remainingSec -= worldDt;
  if (echo.remainingSec <= 1e-8) {
    echo.remainingSec = 0;
    echo.status = 'expired';
    events.emit('echo', { status: echo.status, progress: echo.progress, x: player.x, z: player.z });
    events.emit('toast', { level: 'warning', text: '回声已消散，本次追迹结束。' });
    return;
  }

  const { x, z, fragment } = echo.stages[echo.progress]!;
  if (dist(player.x, player.z, x, z) > INTERACT_RANGE) return;
  if (!nav.hasLineOfSight(player.x, player.z, x, z)) return;

  echo.progress++;
  if (echo.progress === echo.stages.length) echo.status = 'complete';

  // Successive transmissions are louder, even if the player is sneaking.
  const radius = 9 + 3 * echo.progress;
  alertEnemiesAt(x, z, radius);
  events.emit('sound_ripple', { source: 'environment', x, z, radius, intensity: 1 });
  events.emit('echo', { status: echo.status, progress: echo.progress, x, z });
  events.emit('toast', {
    level: echo.status === 'complete' ? 'success' : 'info',
    text: `回声 ${echo.progress}/${echo.stages.length}  ·  ${fragment}`,
  });
}
