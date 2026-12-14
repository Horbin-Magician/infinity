import { lazy, Suspense } from 'react';
import { TitleScreen } from '@/ui/screens/TitleScreen';
import { useGameStore } from '@/ui/store';
import { useGameRuntime } from '@/ui/useGameRuntime';
import { useReducedMotion } from '@/ui/useReducedMotion';

const PlayScreens = lazy(() => import('./ui/PlayScreens'));

export default function App() {
  const { container, phase, travellerView, failed, retry } = useGameRuntime();
  const { reduced } = useReducedMotion();
  const active = useGameStore(({ snapshot: s }) =>
    s.phase === 'dungeon' && !s.watchOpen && !s.activeNoteModal && !s.paused);
  return (
    <div className={`game-shell game-shell--${phase} ${active ? 'cursor-none' : ''}`} data-reduced-motion={reduced}>
      <div ref={container} className={phase === 'hub' ? 'hub-viewport' : 'fixed inset-0 z-0'} />
      {phase === 'title' ? <TitleScreen /> : (
        <Suspense fallback={<div className="scene-error" role="status">正在载入…</div>}>
          <PlayScreens phase={phase} active={active} travellerView={travellerView} />
        </Suspense>
      )}
      {failed && <div className="scene-error" role="alert">
        <p>场景未能加载。请检查浏览器是否启用了 WebGL 2 和硬件加速。</p>
        <button className="action" onClick={retry}>重新加载场景</button>
      </div>}
    </div>
  );
}
