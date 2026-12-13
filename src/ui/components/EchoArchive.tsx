import { useState } from 'react';
import { ChevronRight, Radio } from 'lucide-react';
import { ECHO_TITLES, echoProgress, readEchoTape } from '@/core/systems/EchoSystem';
import { ROUTES, VALIDATED_DUNGEONS } from '@/data';
import { audioManager, useGameStore } from '../store';
import { Modal } from './Menu';

export function EchoArchive({ dungeonId, result }: { dungeonId: string; result?: boolean }) {
  const save = useGameStore(s => s.snapshot.save);
  const [open, setOpen] = useState(false);
  const { recovered, total, complete } = echoProgress(save);
  const current = save.dungeonRecords[dungeonId];
  const last = useGameStore(s => s.snapshot.lastRunResult);
  const justCompleted = result && !!last?.echoRewardPoints && complete && current?.echoClears === 1;
  const endings = VALIDATED_DUNGEONS.reduce((count, d) => count + (save.dungeonRecords[d.id]?.routes?.length ?? 0), 0);
  const possible = VALIDATED_DUNGEONS.length * ROUTES.length;
  const justUnlocked = result && last?.newEnding && endings === possible;
  return (
    <>
      <button className="tape-link" onClick={() => {
        audioManager.playUiSound('watch');
        setOpen(true);
      }}>
        <Radio size={16} />
        {!result && <span>回声追迹 · {ECHO_TITLES[dungeonId]}</span>}
        <small>{result ? `结局档案 ${endings}/${possible}` : complete ? '重读尾声' : `回声档案 ${recovered}/${total}`}</small>
        {justCompleted && <small>尾声已解锁</small>}
        {justUnlocked && <small>后记已解锁</small>}
        <ChevronRight size={15} />
      </button>
      {open && <Modal title={`回声档案　${recovered} / ${total}`} onClose={() => setOpen(false)}>
        {complete ? <article className="epilogue">
          <h3>尾声　点名</h3>
          <p>我把三段录音叠在一起。</p>
          <p>广播、唢呐和汽笛，在同一秒停了下来。</p>
          <p>有人在水下敲了敲我的鞋底。</p>
          <p>“七号，别回头。我替你答过到了。”</p>
          <p>我低下头。水面上，六条红围巾正逆风飘着。</p>
        </article> : <p>远征时按 Tab 接取追迹，靠近三处青色信标后完成撤离。集齐全部回声后，即可解锁尾声。</p>}
        <h3>结局档案　{endings} / {possible}</h3>
        {endings === possible ? <article className="epilogue afterword">
          <h3>后记　空座</h3>
          <p>最后一次返程，七号没坐下。</p>
          <p>他把六条腕带解开，一条一条放在座位上。每解开一条，就有人在窗外喊出自己的名字。</p>
          <p>列车进站时，护士收起了点名簿。沈晚晴替她扶着门，K 留在最后数人。</p>
          <p>这次，七号听见自己答了一声“到”。</p>
        </article> : <p>每个位面有三种结局。带回所有结局，解锁后记《空座》。</p>}
        {VALIDATED_DUNGEONS.map(d => {
          if (!ECHO_TITLES[d.id]) return null;
          if (d.id !== dungeonId && !save.dungeonRecords[d.id]) {
            return <article className="tape" key={d.id}><h3>未知位面<span>尚未揭晓</span></h3></article>;
          }
          const tape = readEchoTape(save, d.id);
          return (
            <article className="tape" key={d.id}>
              <h3>{ECHO_TITLES[d.id]}<span>{d.name}　·　{tape.length ? '已收录' : '未带回'}</span></h3>
              {tape.map((line, i) => <p key={i}>{line}</p>)}
              {ROUTES.filter(id => save.dungeonRecords[d.id]?.routes?.includes(id)).map(id =>
                <details key={id} className="ending-entry">
                  <summary>{d.routes[id].name}</summary>
                  <p>{d.routes[id].ending}</p>
                </details>
              )}
            </article>
          );
        })}
      </Modal>}
    </>
  );
}
