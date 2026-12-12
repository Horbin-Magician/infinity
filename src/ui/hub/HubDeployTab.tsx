import { EchoArchive } from '../components/EchoArchive';
import { useEffect, useState } from 'react';
import { ArrowRight, Check, Clock3, NotebookText, Radio, Sparkles, Trophy } from 'lucide-react';
import { ECHO_DURATION, ECHO_REWARD, ECHO_TITLES } from '@/core/systems/EchoSystem';
import { SAFE_BOX_CAPACITY } from '@/core/systems/EconomySystem';
import { getDungeon, RULE_MAP, VALIDATED_DUNGEONS, type SaveDataV1 } from '@/data';
import { Modal } from '../components/Menu';
import { RealmArt } from '../components/RealmArt';
import { clockText } from '../hud/navigation';
import { audioManager, useGameStore } from '../store';

const realms = VALIDATED_DUNGEONS;
export function HubDeployTab({ save, selected, select }: {
  save: SaveDataV1; selected: string; select: (id: string) => void;
}) {
  const [brief, showBrief] = useState(false);
  const launch = useGameStore(s => s.startDungeon);
  const dungeon = getDungeon(selected);
  const record = save.dungeonRecords[selected];
  const full = save.safeBoxItemIds.length >= SAFE_BOX_CAPACITY;

  useEffect(() => {
    const navigate = (e: KeyboardEvent) => {
      if (e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey ||
        e.altKey || document.querySelector('dialog[open]')) return;
      if (document.querySelector('.hub-model') && window.matchMedia('(max-width: 850px)').matches) return;
      if (e.key === 'Enter' && (!(document.activeElement instanceof HTMLButtonElement) || document.activeElement.id === 'realm-' + selected)) {
        e.preventDefault();
        launch(selected);
      }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const index = realms.indexOf(dungeon);
      const next = (index + (e.key === 'ArrowLeft' ? -1 : 1) + realms.length) % realms.length;
      select(realms[next]!.id);
      document.getElementById('realm-' + realms[next]!.id)?.focus();
      audioManager.playUiSound('click');
    };
    window.addEventListener('keydown', navigate);
    return () => window.removeEventListener('keydown', navigate);
  }, [selected, dungeon, launch, select]);

  return (
    <div className="deploy">
      <div className="realm-picker" aria-label="选择位面">
        {realms.map(d => (
          <button key={d.id} className="realm" id={'realm-' + d.id} aria-pressed={selected === d.id}
            aria-label={d.name} onClick={() => { select(d.id); audioManager.playUiSound('click'); }}
            onMouseEnter={() => audioManager.playUiSound('hover')}>
            <RealmArt id={d.id} />
            <span className="realm-difficulty">{d.difficultyLabel.split(' · ')[0]}</span>
            {!!save.dungeonRecords[d.id]?.echoClears && <Radio className="realm-cleared" size={19} aria-label="已带回回声" />}
            <strong>{d.name}</strong>
            <small>{d.id === 'abyss_hive' ? '地下研究所' : d.id === 'zero_express' ? '蒸汽列车' : '冥婚古宅'}</small>
          </button>
        ))}
      </div>
      <div className="realm-intel" key={selected} aria-live="polite">
        <div>
          <h2>{dungeon.mainQuest.title}</h2>
          <span title="基础时限，位面异常可能缩短时限"><Clock3 size={15} />{clockText(dungeon.timeLimitSec)}</span>
          <span><Sparkles size={15} />+{dungeon.mainQuest.rewardPoints} 点</span>
        </div>
        <p>{dungeon.mainQuest.description}</p>
        <div className="realm-echo">
          <EchoArchive dungeonId={selected} />
          {record && <span><Trophy size={14} />{clockText(record.bestTimeSec)}</span>}
        </div>
      </div>
      <footer className="deploy-actions">
        <div>
          <button onClick={() => showBrief(true)}><NotebookText size={17} />规则与支线</button>
          {full ? <small className="warn">储物戒已满，无法带回任务物品</small> :
            save.activeTraumas.length ? <small className="warn">尚有 {save.activeTraumas.length} 项创伤未修复</small> :
            <small>{save.runCount === 0 ? '首次远征 · 建议从深渊蜂巢开始' : '位面异常将在降临时揭晓'}</small>}
        </div>
        <button className="action" onClick={() => launch(selected)}>进入位面<ArrowRight size={18} /></button>
      </footer>
      {brief && <Modal title={dungeon.name} onClose={() => showBrief(false)}>
        <p>{dungeon.wisdomHint}</p>
        <h3>位面规则</h3>
        {dungeon.ruleIds.map(id => {
          const rule = RULE_MAP.get(id);
          return rule && <p key={id}><strong className={rule.severity === 'lethal' ? 'warn' : ''}>{rule.name}　</strong>{rule.description}</p>;
        })}
        <h3>支线委托</h3>
        {dungeon.sideQuests.map(q => <p key={q.id}>
          {save.completedSideQuestIds.includes(q.id) && <Check size={15} className="inline" aria-label="历史达成" />}
          <strong>{q.name.replace('隐藏支线：', '')}　+{q.rewardPoints} 点、{q.rewardSideQuest.rank} 级支线 ×{q.rewardSideQuest.count}</strong>
          <br />{q.description}
        </p>)}
        <h3>回声追迹 · {ECHO_TITLES[selected]}</h3>
        <p>启动撤离前按 Tab 接取。{ECHO_DURATION} 秒内依次靠近三处回声，成功撤离多得 {ECHO_REWARD} 点。每次收录都会发出更响的脉冲，引来附近敌人。</p>
        <p>本位面已撤离 {record?.extractions ?? 0} 次，带回回声 {record?.echoClears ?? 0} 次。</p>
        <div className="menu-options"><button className="action" onClick={() => showBrief(false)}>返回选关</button></div>
      </Modal>}
    </div>
  );
}
