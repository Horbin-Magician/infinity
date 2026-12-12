import { useEffect, useRef, useState } from 'react';
import { BookOpen, Settings2 } from 'lucide-react';
import { FullscreenButton, Guide, MuteButton, Settings } from '../components/Menu';
import { audioManager, gameWorld, useGameStore } from '../store';
import './title.css';

export function TitleScreen() {
  const [panel, show] = useState<'guide' | 'settings' | null>(null);
  const menu = useRef<HTMLElement>(null);
  const enterHub = useGameStore(s => s.enterHub);
  const hasSave = gameWorld.hasExistingSave() || gameWorld.save.runCount > 0;
  useEffect(() => {
    if (panel) return;
    const navigate = (e: KeyboardEvent) => {
      if (e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const buttons = Array.from(menu.current!.querySelectorAll('button'));
      const index = buttons.findIndex(b => b === document.activeElement);
      if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) {
        e.preventDefault();
        buttons[0]!.click();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = index < 0 ? 0 : (index + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next]!.focus();
        audioManager.playUiSound('hover');
      }
    };
    window.addEventListener('keydown', navigate);
    return () => window.removeEventListener('keydown', navigate);
  }, [panel]);

  return (
    <main className="title-screen">
      <div className="cinders" aria-hidden="true">
        {Array.from({ length: 22 }, (_, i) => <i key={i} style={{
          left: (i * 29 % 99) + '%', bottom: (i * 7 % 55) + '%',
          animationDuration: (6 + i % 6) + 's', animationDelay: -(i * 1.27) + 's',
        }} />)}
      </div>
      <div className="title-lockup">
        <h1><img src="/assets/art/infinity.webp" alt="无限" draggable="false" /></h1>
        <div className="title-translation">Project Infinity</div>
        <nav ref={menu} aria-label="主菜单" onMouseOver={e => {
          if (e.target instanceof HTMLButtonElement) audioManager.playUiSound('hover');
        }}>
          <button className="title-start" onClick={() => enterHub()}>
            <span>{hasSave ? '继续轮回' : '开始轮回'}</span>
          </button>
          <button onClick={() => show('guide')}><BookOpen size={18} />轮回指南</button>
          <button onClick={() => show('settings')}><Settings2 size={18} />游戏设置</button>
        </nav>
      </div>
      <footer>
        <div><img alt="" src="/eclipse.svg" /> 回声追迹 <samp>v0.3.0</samp></div>
        <div><MuteButton /><FullscreenButton /></div>
      </footer>
      {panel === 'guide' && <Guide onClose={() => show(null)} />}
      {panel === 'settings' && <Settings onClose={() => show(null)} />}
    </main>
  );
}
