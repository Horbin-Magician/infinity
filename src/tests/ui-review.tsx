// Isolated, deterministic UI fixtures. Only served by `npm run dev:review`;
// this entry is not part of the production build and never writes a user save.
import { createRoot } from 'react-dom/client';
import { App } from '@/App';
import { gameWorld, useGameStore } from '@/ui/store';
import '@/index.css';

if (import.meta.env.MODE !== 'review')
  throw new Error('Run npm run dev:review to open UI fixtures.');
const scenario = new URLSearchParams(location.search).get('state') ?? 'pause';
if (scenario === 'art') {
  const { mountArtReview } = await import('./art-review');
  mountArtReview();
} else {
  if (scenario === 'hub') {
    gameWorld.enterHub();
  } else {
    const dungeon =
      new URLSearchParams(location.search).get('dungeon') ?? 'abyss_hive';
    gameWorld.startDungeon(dungeon);
    if (scenario === 'result') {
      gameWorld.finishRun('extracted');
    } else {
      gameWorld.togglePause(true);
    }
  }
  useGameStore.getState().syncSnapshot();
  createRoot(document.getElementById('root')!).render(<App />);
}
