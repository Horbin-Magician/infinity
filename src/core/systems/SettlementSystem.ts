import type { DungeonDef, SaveDataV1 } from '@/data';
import { createDefaultSave } from '../save/SaveManager';
import type { EchoState, PlayerState, QuestRuntimeState, RunResult } from '../types';
import { addSideQuests, mergeSideQuests, SAFE_BOX_CAPACITY } from './EconomySystem';
import { nextCycleState } from './CycleSystem';
import { ANOMALIES, type ExpeditionState } from './ExpeditionSystem';

export const DEATH_REVIVE_FEE = 500;
export const ZERO_KILL_REWARD = 400;

export function previewRevival(balance: number, earned: number) {
  const retained = Math.round(earned * 0.35);
  return { retained, shortfall: Math.max(0, DEATH_REVIVE_FEE - balance - retained) };
}

interface SettlementInput {
  outcome: RunResult['outcome'];
  save: SaveDataV1;
  dungeon: DungeonDef;
  expedition: ExpeditionState;
  player: PlayerState;
  quest: QuestRuntimeState;
  echo: EchoState | null;
  elapsedSec: number;
}

// Calculate the receipt and the next save together so reward categories,
// multipliers and permanent progress cannot drift apart.
export function settleRun({
  outcome, save, dungeon, expedition, player, quest, echo, elapsedSec,
}: SettlementInput): { result: RunResult; nextSave: SaveDataV1 } {
  const extracted = outcome === 'extracted';
  // Only legacy saves can still carry a negative balance.
  const debtMultiplier = save.points < 0 && extracted ? 2 : 1;
  const mainRewardPoints = extracted ? dungeon.mainQuest.rewardPoints : 0;
  const zeroKillRewardPoints = extracted && quest.committedRoute && quest.kills === 0 ? ZERO_KILL_REWARD : 0;
  const echoRewardPoints = extracted && echo?.status === 'complete' ? echo.rewardPoints : 0;
  const revival = previewRevival(save.points, quest.pointsEarnedInRun);
  const combatAndLootPoints = extracted ? quest.pointsEarnedInRun : revival.retained;
  const sideQuestsCompleted = extracted
    ? quest.completedSideQuestIds.flatMap((id) => {
        const sq = dungeon.sideQuests.find((item) => item.id === id);
        return sq ? [{ id, name: sq.name, points: sq.rewardPoints, ...sq.rewardSideQuest }] : [];
      })
    : [];
  const sidePoints = sideQuestsCompleted.reduce((sum, s) => sum + s.points, 0);
  const deathPenaltyPoints = extracted ? 0 : DEATH_REVIVE_FEE;
  const gross = mainRewardPoints + sidePoints + combatAndLootPoints + echoRewardPoints + zeroKillRewardPoints;
  const netPointsDelta = gross * debtMultiplier - deathPenaltyPoints;
  const points = save.points + netPointsDelta;

  const reincarnationReset = !extracted && revival.shortfall > 0;
  const cycle = nextCycleState(save.cycle, extracted ? 'advance' : reincarnationReset ? 'reset' : 'redraw');

  const durationSec = Math.round(elapsedSec);
  const previous = save.dungeonRecords[dungeon.id];
  const route = extracted ? quest.committedRoute : null;
  const newEnding = !!route && !previous?.routes?.includes(route);
  const newBestTime = extracted && (!previous || durationSec < previous.bestTimeSec);
  const dungeonRecords = { ...save.dungeonRecords };
  if (extracted) {
    dungeonRecords[dungeon.id] = {
      extractions: (previous?.extractions ?? 0) + 1,
      bestTimeSec: Math.min(durationSec, previous?.bestTimeSec ?? Infinity),
      echoClears: (previous?.echoClears ?? 0) + Number(echo?.status === 'complete'),
      echoTape: previous?.echoTape ?? (echo?.status === 'complete' ? echo.stages.map(s => s.id) : undefined),
      routes: route ? [...(previous?.routes ?? []).filter(id => id !== route), route] : previous?.routes,
    };
  }

  // Every stored copy occupies a slot, even if two copies have the same ID.
  const incoming = extracted ? quest.pendingSafeBoxLoots : [];
  const slots = Math.max(0, SAFE_BOX_CAPACITY - save.safeBoxItemIds.length);
  const safeBoxItemIds = [...save.safeBoxItemIds, ...incoming.slice(0, slots)];

  const result: RunResult = {
    route,
    newEnding,
    outcome,
    seed: expedition.seed,
    anomalyName: ANOMALIES[expedition.anomalyIndex]!.name,
    dungeonId: dungeon.id,
    dungeonName: dungeon.name,
    mainQuestCompleted: extracted,
    mainRewardPoints,
    zeroKillRewardPoints,
    sideQuestsCompleted,
    echo: echo && structuredClone(echo),
    echoRewardPoints,
    combatAndLootPoints,
    safeBoxOverflow: incoming.slice(slots),
    deathPenaltyPoints,
    debtMultiplier,
    netPointsDelta,
    newTraumas: [...player.newTraumasThisRun],
    kills: quest.kills,
    durationSec,
    newBestTime,
    reviveShortfall: extracted ? 0 : revival.shortfall,
    reincarnationReset,
  };

  if (reincarnationReset) {
    const nextSave = createDefaultSave(save.reincarnatorName);
    nextSave.cycle = cycle;
    nextSave.completedSideQuestIds = [...save.completedSideQuestIds];
    nextSave.expeditionRecord = { ...save.expeditionRecord };
    nextSave.dungeonRecords = dungeonRecords;
    return { result, nextSave };
  }

  const earned = echoRewardPoints ? addSideQuests(quest.sideQuestsEarnedInRun, 'D', 1) : quest.sideQuestsEarnedInRun;
  const nextSave: SaveDataV1 = {
    ...save,
    runCount: save.runCount + 1,
    cycle,
    expeditionRecord: { extractions: save.expeditionRecord.extractions + Number(extracted) },
    dungeonRecords,
    points,
    sideQuests: extracted ? mergeSideQuests(save.sideQuests, earned) : save.sideQuests,
    equippedConsumables: player.consumables.map((slot) =>
      slot && slot.count > 0 ? { ...slot } : null
    ) as SaveDataV1['equippedConsumables'],
    activeTraumas: [...new Set([...save.activeTraumas, ...player.newTraumasThisRun])],
    completedSideQuestIds: [...new Set([...save.completedSideQuestIds, ...sideQuestsCompleted.map(s => s.id)])],
    safeBoxItemIds,
  };
  return { result, nextSave };
}
