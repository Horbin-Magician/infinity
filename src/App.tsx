import { useEffect, useState } from 'react';
import { DungeonHUD } from '@/ui/hud/DungeonHUD';
import { TacticalCrosshair } from '@/ui/hud/TacticalCrosshair';
import { GodSpaceHub } from '@/ui/hub/GodSpaceHub';
import { RunResultScreen } from '@/ui/screens/RunResultScreen';
import { TitleScreen } from '@/ui/screens/TitleScreen';
import { useGameStore } from '@/ui/store';
import { useGameRuntime } from '@/ui/useGameRuntime';

// Pointer motion should never invalidate the rest of the React scene.
function Reticle({ active }: { active: boolean }) {
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const move = (event: MouseEvent) => setCursor({ x: event.clientX, y: event.clientY });
    window.addEventListener('mousemove', move);
    return () => window.removeEventListener('mousemove', move);
  }, []);
  return active && <TacticalCrosshair cursorPos={cursor} />;
}

export function App() {
  const { container, phase, failed, retry } = useGameRuntime();
  const active = useGameStore(({ snapshot: s }) =>
    s.phase === 'dungeon' && !s.watchOpen && !s.activeNoteModal && !s.paused);
  return (
    <div className={`game-shell game-shell--${phase} ${active ? 'cursor-none' : ''}`}>
      <div ref={container} className={phase === 'hub' ? 'hub-viewport' : 'fixed inset-0 z-0'} />
      {phase === 'title' && <TitleScreen />}
      {phase === 'hub' && <GodSpaceHub />}
      {phase === 'dungeon' && <><DungeonHUD /><Reticle active={active} /></>}
      {phase === 'result' && <RunResultScreen />}
      {failed && <div className="scene-error" role="alert">
        <p>场景未能加载。请检查浏览器是否启用了 WebGL 2 和硬件加速。</p>
        <button className="action" onClick={retry}>重新加载场景</button>
      </div>}
    </div>
  );
}

export default App;
