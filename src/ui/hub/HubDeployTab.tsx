import { EchoArchive } from '../components/EchoArchive';
import { useEffect, useState } from 'react';
import { ArrowRight, Check, Clock3, NotebookText, Radio, Sparkles, Trophy } from 'lucide-react';
import { ECHO_DURATION, ECHO_REWARD, ECHO_TITLES } from '@/core/systems/EchoSystem';
import { SAFE_BOX_CAPACITY } from '@/core/systems/EconomySystem';
import { DUNGEON_MAP, ROUTES, RULE_MAP, type SaveDataV1 } from '@/data';
import { Modal } from '../components/Menu';
import { RealmArt } from '../components/RealmArt';
import { clockText } from '../hud/navigation';
import { MAX_DIFFICULTY } from '@/core/systems/CycleSystem';
import { routeBriefing } from '@/core/systems/RouteSystem';
import { useGameStore } from '../store';

export function HubDeployTab({ save }: { save: SaveDataV1 }) {
  const [brief, showBrief] = useState(false);
  const launch = useGameStore(s => s.startDungeon);
  const dungeon = DUNGEON_MAP.get(save.cycle.dungeonId!);
  const full = save.safeBoxItemIds.length >= SAFE_BOX_CAPACITY;

  useEffect(() => {
    const navigate = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey ||
        e.altKey || document.activeElement instanceof HTMLButtonElement ||
        document.querySelector('dialog[open], .hub-model')) return;
      e.preventDefault();
      launch();
    };
    window.addEventListener('keydown', navigate);
    return () => window.removeEventListener('keydown', navigate);
  }, [launch]);

  if (!dungeon) return null;
  const record = save.dungeonRecords[dungeon.id];
  return (
    <div className="deploy">
      <section className="realm" aria-label="当前位面">
        <RealmArt id={dungeon.id} />
        <span className="realm-difficulty">难度 {dungeon.difficulty} / {MAX_DIFFICULTY}</span>
        <strong>{dungeon.name}</strong>
        <small>{dungeon.subtitle}</small>
        {!!record?.echoClears && <Radio className="realm-cleared" size={19} aria-label="已带回回声" />}
      </section>
      <div className="realm-intel">
        <div>
          <h2>{dungeon.mainQuest.title}</h2>
          <span title="基础时限，位面异常可能缩短时限"><Clock3 size={15} />{clockText(dungeon.timeLimitSec)}</span>
          <span><Sparkles size={15} />+{dungeon.mainQuest.rewardPoints} 点</span>
        </div>
        <p>{dungeon.id === 'abyss_hive' ? dungeon.briefingTeaser : dungeon.mainQuest.description}</p>
        <div className="realm-echo">
          <EchoArchive dungeonId={dungeon.id} />
          {record && <span><Trophy size={14} />{clockText(record.bestTimeSec)}</span>}
        </div>
      </div>
      <footer className="deploy-actions">
        <div>
          <button onClick={() => showBrief(true)}><NotebookText size={17} />路线与规则　{record?.routes?.length ?? 0}/3</button>
          {full ? <small className="warn">储物戒已满，无法带回任务物品</small> :
            save.activeTraumas.length ? <small className="warn">尚有 {save.activeTraumas.length} 项创伤未修复</small> :
            <small>{dungeon.difficulty === MAX_DIFFICULTY ? '最终位面 · 撤离后进入下一轮' : '成功撤离后揭晓下一个位面'}</small>}
        </div>
        <button className="action" onClick={launch}>进入位面<ArrowRight size={18} /></button>
      </footer>
      {brief && <Modal title={dungeon.name} onClose={() => showBrief(false)}>
        <p className="invitation">{routeBriefing(dungeon, save)}</p>
        {dungeon.id === 'abyss_hive' && <>
          <h3>地面 · 临湾市</h3>
          <p>接听公用电话，帮值夜人完成委托。七份署名可走钟楼地铁。拿到六份署名后，也能通过送药或回收巢核打开另一条通道。地下才是最后的撤离点。</p>
        </>}
        <h3>{dungeon.id === 'abyss_hive' ? '地下 · 蜂巢' : '通关路线'}</h3>
        {dungeon.id === 'abyss_hive' && <p>把消杀引向共振柱。任选两座过载就能撤离，第三座过载会让消杀系统彻底停机。</p>}
        {ROUTES.map(id => <p key={id}>
          {record?.routes?.includes(id) && <Check size={15} className="inline" aria-label="已通关" />}
          <strong>{dungeon.routes[id].name}　</strong>{dungeon.routes[id].description}
        </p>)}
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
        <h3>回声追迹 · {ECHO_TITLES[dungeon.id]}</h3>
        <p>{dungeon.id === 'abyss_hive' && '进入地下后，'}锁定路线前按 Tab 接取。{ECHO_DURATION} 秒内依次靠近三处回声，成功撤离多得 {ECHO_REWARD} 点和一枚 D 级支线。每次收录都会发出更响的脉冲，引来附近敌人。</p>
        <p>本位面已撤离 {record?.extractions ?? 0} 次，带回回声 {record?.echoClears ?? 0} 次。</p>
        <div className="menu-options"><button className="action" onClick={() => showBrief(false)}>返回简报</button></div>
      </Modal>}
    </div>
  );
}
