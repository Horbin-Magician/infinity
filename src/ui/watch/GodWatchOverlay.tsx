import { useState } from 'react';
import { Check, Clock3, Compass, HeartPulse, Pause, Pin, Radio, X } from 'lucide-react';
import type { EchoState } from '@/core/types';
import { BLOODLINE_MAP, getDungeon, RULE_MAP, WEAPON_MAP } from '@/data/index';
import { audioManager, gameWorld, useGameStore } from '../store';
import { togglePause } from '../hud/ExpeditionOverlay';
import { FieldDialog } from '../hud/FieldDialog';
import { MiniRadar, RouteLabel, type Navigation } from '../hud/MiniRadar';
import { clockText, missionCopy } from '../hud/navigation';

function EchoLog({ echo, closed, start }: { echo: EchoState; closed: boolean; start: () => void }) {
  const status = {
    available: closed ? '撤离已启动，本次信号关闭' : '可接取',
    active: '追迹中 ' + clockText(echo.remainingSec),
    complete: '已收录 · 等待撤离',
    expired: '信号已消散',
  };
  return (
    <>
      <h3 className="field-echo"><Radio size={17} /> {echo.title}<span>{status[echo.status]}</span></h3>
      <p>在 {echo.durationSec} 秒内依次靠近 {echo.stages.length} 处青色信标，自动收录回声。每次收录都会惊动附近敌人。</p>
      <p>每局限一次，全部收录并成功撤离可额外获得 {echo.rewardPoints} 点。</p>
      {echo.stages.map((stage, i) => (
        <article key={stage.id}>
          <h4>{i + 1}　{stage.roomName}
            <span>{i < echo.progress ? '已收录' : stage.label}</span>
          </h4>
          {i < echo.progress && <p>{stage.fragment}</p>}
        </article>
      ))}
      {echo.status === 'available' && !closed && (
        <button className="field-action" onClick={start}>接取并开始追迹</button>
      )}
    </>
  );
}

const pages = ['任务', '回声追迹', '规则', '线索'] as const;
type Page = typeof pages[number];

export function GodWatchOverlay({ navigation }: { navigation: Navigation }) {
  const snapshot = useGameStore(s => s.snapshot);
  const toggleWatch = useGameStore(s => s.toggleWatch);
  const { player, quest, dungeonId, echo } = snapshot;
  const [page, setPage] = useState<Page>(echo?.status === 'active' ? '回声追迹' : '任务');
  if (!snapshot.watchOpen || !dungeonId || !quest || !player) return null;

  const dungeon = getDungeon(dungeonId);
  const mission = missionCopy(dungeon, quest);
  const weapon = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
  const focusOptions = navigation.targets.filter(t => t.type !== 'exit' || quest.mainReadyToExtract);
  const select = (id: string | null) => {
    audioManager.playUiSound('click');
    navigation.pin(id);
  };

  return (
    <FieldDialog label="主神腕表" mode="watch">
      <header>
        <Clock3 size={17} /> 主神腕表
        <strong>时间仍以 15% 流速运行</strong>
        {snapshot.redCandle.phase !== 'calm' &&
          <strong className="field-danger">
            {snapshot.redCandle.phase === 'active' ? '红烛已熄 · 保持静止' : '红烛将熄'}
            {' '}{snapshot.redCandle.timer.toFixed(1)} s
          </strong>}
        <samp>{clockText(quest.timeRemainingSec)}</samp>
        <button onClick={() => togglePause(true)}><Pause size={14} /> 暂停</button>
        <button data-initial onClick={() => toggleWatch(false)}><X size={16} /> 恢复流速 <kbd>Tab</kbd></button>
      </header>
      <div className="field-watch-body">
        <div className="field-preview">
          <div className="field-location"><Compass size={16} /> {dungeon.name} · {snapshot.currentRoomName}</div>
          <MiniRadar detailed navigation={navigation} />
          <div className="field-location">导航至 <RouteLabel route={navigation.route} /></div>
          <div className="field-pins" aria-label="导航目标">
            <button aria-pressed={!navigation.pinned} onClick={() => select(null)}>自动</button>
            {focusOptions.map(target => (
              <button key={target.id} aria-pressed={navigation.pinned === target.id}
                onClick={() => select(target.id)}>
                {target.type === 'echo' ? <Radio size={13} /> : <Pin size={13} />} {target.roomName}
              </button>
            ))}
          </div>
        </div>
        <div className="field-log">
          <nav aria-label="腕表功能">
            {pages.map(label => (
              <button key={label} aria-pressed={page === label} onClick={() => setPage(label)}>
                {label}{label === '线索' && ' ' + quest.discoveredNotes.length}
              </button>
            ))}
          </nav>
          <div key={page} className="field-page">
            {page === '任务' && (
              <>
                <h3>{mission.title}<samp>{quest.mainObjectiveProgress}/{quest.mainObjectiveTarget}</samp></h3>
                <p>{mission.description}</p>
                {dungeon.sideQuests.map(sq => (
                  <article key={sq.id}>
                    <h4>{sq.name.replace('隐藏支线：', '')}
                      <span>{quest.completedSideQuestIds.includes(sq.id)
                        ? <><Check size={14} /> 已达成</>
                        : `${sq.rewardSideQuest.rank} ×${sq.rewardSideQuest.count}　+${sq.rewardPoints} 点`}</span>
                    </h4>
                    <p>{sq.description}</p>
                  </article>
                ))}
                <p>{dungeon.wisdomHint}</p>
              </>
            )}
            {page === '回声追迹' && echo && (
              <EchoLog echo={echo} closed={quest.extractionActive} start={() => {
                if (gameWorld.startEcho()) {
                  navigation.pin(null);
                  toggleWatch(false);
                }
              }} />
            )}
            {page === '规则' && snapshot.activeRules.map(id => {
              const rule = RULE_MAP.get(id);
              if (!rule) return null;
              return (
                <article key={id}>
                  <h4 className={rule.severity === 'lethal' ? 'field-danger' : 'field-main'}>{rule.name}</h4>
                  <p>{rule.description}</p>
                </article>
              );
            })}
            {page === '线索' && (quest.discoveredNotes.length > 0 ? quest.discoveredNotes.map(note => (
              <article key={note.id}>
                <h4>{note.title} <span>{note.roomName}</span></h4>
                <p>{note.body}</p>
              </article>
            )) : <p>靠近文献或终端按 F 阅读，内容会自动收录到腕表。</p>)}
          </div>
        </div>
      </div>
      <footer>
        <span><HeartPulse size={16} /> {player.hp}/{player.maxHp}</span>
        <span>理智 {player.sanity}/{player.maxSanity}</span>
        <span>灵力 {player.spirit}/{player.maxSpirit}</span>
        <span>潜能 {player.geneCharge}%</span>
        <span>{BLOODLINE_MAP.get(player.bloodlineId)?.name} · {WEAPON_MAP.get(weapon.weaponId)?.name}</span>
        <span>方向键选择 · Enter 确定</span>
      </footer>
    </FieldDialog>
  );
}
