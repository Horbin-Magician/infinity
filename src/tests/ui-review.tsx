// Isolated, deterministic UI fixtures. Only served by npm run dev:review.
// No persistent saves or fixture commands are exposed by the production entry.
import { createRoot } from 'react-dom/client';
import { createEmptyInput } from '@/core/InputState';
import { VALIDATED_DUNGEONS } from '@/data';
import { App } from '@/App';
import { gameWorld as world, useGameStore } from '@/ui/store';
import '@/index.css';

if (import.meta.env.MODE !== 'review') throw new Error('Run npm run dev:review to open UI fixtures.');

function recovered(dungeon: string) {
  world.startDungeon(dungeon);
  world.enemies = [];
  world.startEcho();
  for (const stage of world.echo!.stages) {
    Object.assign(world.player!, { x: stage.x, z: stage.z });
    world.tick(0.05, createEmptyInput());
  }
  world.finishRun('extracted');
}

const query = new URLSearchParams(location.search);
const scenario = query.get('state') ?? 'pause';
const dungeon = query.get('dungeon') ?? 'abyss_hive';
if (scenario === 'art') {
  const { mountArtReview } = await import('./art-review');
  mountArtReview();
} else {
  if (scenario === 'hub') {
    world.enterHub();
  } else if (scenario === 'archive') {
    for (const map of VALIDATED_DUNGEONS) recovered(map.id);
    world.returnToHub();
  } else if (scenario === 'result') {
    recovered(dungeon);
  } else if (scenario !== 'title') {
    world.startDungeon(dungeon);
    if (scenario === 'lost') world.finishRun('timeout');
    else if (scenario === 'echo') world.startEcho();
    else if (scenario !== 'play') world.togglePause(true);
  }
  useGameStore.getState().syncSnapshot();
  createRoot(document.getElementById('root')!).render(<App />);
}
