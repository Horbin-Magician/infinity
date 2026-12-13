// Isolated, deterministic UI fixtures. Only served by npm run dev:review.
// No persistent saves or fixture commands are exposed by the production entry.
import { startFixture } from '@/tests/startFixture';
import { createRoot } from 'react-dom/client';
import { createEmptyInput } from '@/core/InputState';
import { VALIDATED_DUNGEONS } from '@/data';
import { App } from '@/App';
import { gameWorld as world, useGameStore } from '@/ui/store';
import '@/index.css';

if (import.meta.env.MODE !== 'review') throw new Error('Run npm run dev:review to open UI fixtures.');

function recovered(dungeon: string) {
  startFixture(world, dungeon);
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
    startFixture(world, dungeon, scenario.startsWith('city'));
    if (scenario === 'lost') world.finishRun('timeout');
    else if (scenario === 'echo') world.startEcho();
    else if ((scenario === 'city-shop' || scenario === 'city-lost') && world.city) {
      const point = world.city.points.find(p => scenario === 'city-shop'
        ? p.role === 'shop' && p.building.ward === 4 : p.role === 'lost' && p.building.ward === 3)!;
      Object.assign(world.player!, { x: point.x, z: point.z });
      world.city.interact();
    } else if (scenario !== 'play' && scenario !== 'city') world.togglePause(true);
  }
  useGameStore.getState().syncSnapshot();
  createRoot(document.getElementById('root')!).render(<App />);
}
