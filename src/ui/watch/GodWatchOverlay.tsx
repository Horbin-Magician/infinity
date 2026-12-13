import { CityDispatch } from '../hud/CityHUD';
import { useState } from 'react';
import { Check, Clock3, Compass, HeartPulse, Pause, Pin, Radio, X } from 'lucide-react';
import type { EchoState } from '@/core/types';
import { ZERO_KILL_REWARD } from '@/core/systems/SettlementSystem';
import { trackedRoute } from '@/core/systems/RouteSystem';
import { phoneRelay } from '@/core/systems/HiveLockdown';
import { BLOODLINE_MAP, getDungeon, RULE_MAP, WEAPON_MAP } from '@/data/index';
import { audioManager, gameWorld, useGameStore } from '../store';
import { togglePause } from '../hud/ExpeditionOverlay';
import { FieldDialog } from '../hud/FieldDialog';
import { RoutePicker } from '../hud/RoutePicker';
import { MiniRadar, RouteLabel, type Navigation } from '../hud/MiniRadar';
import { clockText, missionCopy } from '../hud/navigation';

function EchoLog({ echo, closed, start }: { echo: EchoState; closed: boolean; start: () => void }) {
  const status = {
    available: closed ? '路线已锁定，本次信号关闭' : '可接取',
    active: '追迹中 ' + clockText(echo.remainingSec),
    complete: '已收录 · 等待撤离',
    expired: '信号已消散',
  };
  return (
    <>
      <h3 className="field-echo"><Radio size={17} /> {echo.title}<span>{status[echo.status]}</span></h3>
      <p>在 {echo.durationSec} 秒内依次靠近 {echo.stages.length} 处青色信标，自动收录回声。每次收录都会惊动附近敌人。</p>
      <p>每局限一次，全部收录并成功撤离可额外获得 {echo.rewardPoints} 点和一枚 D 级支线。</p>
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
  const [page, setPage] = useState<Page>(echo?.status === 'active' && !quest?.committedRoute ? '回声追迹' : '任务');
  if (!snapshot.watchOpen || !dungeonId || !quest || !player) return null;

  const dungeon = getDungeon(dungeonId);
  const { city } = gameWorld;
  const mission = missionCopy(dungeon, quest);
  const weapon = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
  const focusOptions = navigation.targets.filter(t => t.type !== 'supply' && t.type !== 'waypoint'
    && (t.type !== 'exit' || quest.mainReadyToExtract));
  const supplies = gameWorld.interactables.filter(i => !i.completed && (i.kind === 'altar' ||
    (i.kind === 'supply_crate' && gameWorld.nav?.isExplored(i.gridX!, i.gridZ!))));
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
          <div className="field-location"><Compass size={16} /> {city ? '临湾市' : dungeon.name} · {snapshot.currentRoomName}</div>
          <MiniRadar detailed navigation={navigation} />
          <div className="field-location">{navigation.route?.target.label}<RouteLabel route={navigation.route} /></div>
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
            {pages.filter(label => !city || label !== '回声追迹').map(label => (
              <button key={label} aria-pressed={page === label} onClick={() => setPage(label)}>
                {label}{label === '线索' && ' ' + quest.discoveredNotes.length}
              </button>
            ))}
          </nav>
          <div key={page} className="field-page">
            {page === '任务' && city && <CityDispatch city={city} navigation={navigation} />}
            {page === '任务' && !city && (
              <>
                <RoutePicker dungeon={dungeon} quest={quest} navigation={navigation} />
                <h3>{mission.title}</h3>
                <p>{mission.description}</p>
                {quest.lockdown && !quest.committedRoute && <article>
                  <h4>共振柱　{quest.lockdown.broken} / 3</h4>
                  <p>{quest.lockdown.broken === 3 ? '消杀系统已离线。' : '过载两座可选择出路，第三座也过载能关闭消杀系统。每座过载的柱子会接通一条市话，地面署名的人会送来支援。'}</p>
                  <div className="field-pins">{gameWorld.interactables.filter(i => i.kind === 'resonator' && !i.completed)
                    .map(i => <button key={i.id} aria-pressed={navigation.pinned === i.id}
                      onClick={() => select(i.id)}>{i.label}　{quest.lockdown!.hits[i.id] ?? 0}/{quest.lockdown!.layers}
                     　{phoneRelay(i.id, quest.lockdown!.contacts).benefit}</button>)}</div>
                </article>}
                {!quest.kills && trackedRoute(quest) !== 'hunt' && (
                  <p>零击杀撤离额外获得 {ZERO_KILL_REWARD} 点。按住 Shift 潜行，越过门框后按 F 关门甩开追兵。</p>
                )}
                {supplies.length > 0 && <article>
                  <h4>补给导航</h4>
                  <div className="field-pins">
                    {supplies.map(i => <button key={i.id} aria-pressed={navigation.pinned === i.id}
                      onClick={() => select(i.id)}>{i.label}{i.lootHeal ? ' +' + i.lootHeal + ' 生命' : ''}</button>)}
                  </div>
                </article>}
                {dungeon.sideQuests.filter(sq => !sq.id.startsWith('city_') || quest.completedSideQuestIds.includes(sq.id)).map(sq => (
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
              <EchoLog echo={echo} closed={!!quest.committedRoute} start={() => {
                if (gameWorld.startEcho()) {
                  navigation.pin(null);
                  toggleWatch(false);
                }
              }} />
            )}
            {page === '规则' && city && <>
              <h3>封城令</h3>
              <p>地面与地下共用时限。进入蜂巢后，只能从地下完成撤离。腕表会切换到地下路线。</p>
              <p>寄生楼崩塌时会惊动感染者。柜台不再营业，任务物品仍留在废墟中。走近掉落物即可拾取，放不下的物品会折换成代金券。</p>
              <p>潜行启动引导车，贴近它或在潜听范围内按住 Shift，可以隐藏行踪。攻击会暂时打断掩护。</p>
            </>}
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
