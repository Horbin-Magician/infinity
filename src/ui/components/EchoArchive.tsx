import { useState } from 'react';
import { ChevronRight, Radio } from 'lucide-react';
import { ECHO_TITLES, echoProgress, readEchoTape } from '@/core/systems/EchoSystem';
import { VALIDATED_DUNGEONS } from '@/data';
import { audioManager, useGameStore } from '../store';
import { Modal } from './Menu';

export function EchoArchive({ dungeonId, result }: { dungeonId: string; result?: boolean }) {
  const save = useGameStore(s => s.snapshot.save);
  const [open, setOpen] = useState(false);
  const { recovered, total, complete } = echoProgress(save);
  const current = save.dungeonRecords[dungeonId];
  const justCompleted = result && complete && current?.echoClears === 1;
  return (
    <>
      <button className="tape-link" onClick={() => {
        audioManager.playUiSound('watch');
        setOpen(true);
      }}>
        <Radio size={16} />
        {!result && <span>回声追迹 · {ECHO_TITLES[dungeonId]}</span>}
        <small>{justCompleted ? '尾声已解锁' : complete ? '重读尾声' : `回声档案 ${recovered}/${total}`}</small>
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
        </article> : <p>远征时按 Tab 接取追迹，靠近三处青色信标后完成撤离。三个不同位面的回声都带回后，即可解锁尾声。</p>}
        <p>这里留着每个位面第一次带回的声音。</p>
        {VALIDATED_DUNGEONS.map(d => {
          const tape = readEchoTape(save, d.id);
          return (
            <article className="tape" key={d.id}>
              <h3>{ECHO_TITLES[d.id]}<span>{d.name}　·　{tape.length ? '已收录' : '未带回'}</span></h3>
              {tape.map((line, i) => <p key={i}>{line}</p>)}
            </article>
          );
        })}
      </Modal>}
    </>
  );
}
