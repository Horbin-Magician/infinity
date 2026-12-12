import type { DungeonDef, SaveDataV1 } from '@/data';
import { createDefaultSave } from '../save/SaveManager';
import type { EchoState, PlayerState, QuestRuntimeState, RunResult } from '../types';
import { mergeSideQuests, SAFE_BOX_CAPACITY } from './EconomySystem';
import { ANOMALIES, type ExpeditionState } from './ExpeditionSystem';

export const DEATH_REVIVE_FEE = 500;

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
  const debtMultiplier = save.points < 0 && extracted ? 2 : 1;
  const mainRewardPoints = extracted ? dungeon.mainQuest.rewardPoints : 0;
  const echoRewardPoints = extracted && echo?.status === 'complete' ? echo.rewardPoints : 0;
  const combatAndLootPoints = extracted
    ? quest.pointsEarnedInRun
    : Math.round(quest.pointsEarnedInRun * 0.35);
  const sideQuestsCompleted = extracted
    ? quest.completedSideQuestIds.flatMap((id) => {
        const sq = dungeon.sideQuests.find((item) => item.id === id);
        return sq ? [{ id, name: sq.name, points: sq.rewardPoints, ...sq.rewardSideQuest }] : [];
      })
    : [];
  const sidePoints = sideQuestsCompleted.reduce((sum, s) => sum + s.points, 0);
  const deathPenaltyPoints = extracted ? 0 : DEATH_REVIVE_FEE;
  const gross = mainRewardPoints + sidePoints + combatAndLootPoints + echoRewardPoints;
  const netPointsDelta = gross * debtMultiplier - deathPenaltyPoints;
  const points = save.points + netPointsDelta;

  let debtStrikes = save.debtStrikes;
  if (points >= 0) debtStrikes = 0;
  else if (!extracted && save.points < 0) debtStrikes++;
  const reincarnationReset = !extracted && save.points < 0 && debtStrikes >= 2;

  const durationSec = Math.round(elapsedSec);
  const previous = save.dungeonRecords[dungeon.id];
  const newBestTime = extracted && (!previous || durationSec < previous.bestTimeSec);
  const dungeonRecords = { ...save.dungeonRecords };
  if (extracted) {
    dungeonRecords[dungeon.id] = {
      extractions: (previous?.extractions ?? 0) + 1,
      bestTimeSec: Math.min(durationSec, previous?.bestTimeSec ?? Infinity),
      echoClears: (previous?.echoClears ?? 0) + Number(echo?.status === 'complete'),
      echoTape: previous?.echoTape ?? (echo?.status === 'complete' ? echo.stages.map(s => s.id) : undefined),
    };
  }

  // Every stored copy occupies a slot, even if two copies have the same ID.
  const incoming = extracted ? quest.pendingSafeBoxLoots : [];
  const slots = Math.max(0, SAFE_BOX_CAPACITY - save.safeBoxItemIds.length);
  const safeBoxItemIds = [...save.safeBoxItemIds, ...incoming.slice(0, slots)];

  const result: RunResult = {
    outcome,
    seed: expedition.seed,
    anomalyName: ANOMALIES[expedition.anomalyIndex]!.name,
    dungeonId: dungeon.id,
    dungeonName: dungeon.name,
    mainQuestCompleted: extracted,
    mainRewardPoints,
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
    triggeredDebtMode: !reincarnationReset && points < 0,
    reincarnationReset,
  };

  if (reincarnationReset) {
    const nextSave = createDefaultSave(save.reincarnatorName);
    nextSave.completedSideQuestIds = [...save.completedSideQuestIds];
    nextSave.expeditionRecord = { ...save.expeditionRecord };
    nextSave.dungeonRecords = dungeonRecords;
    return { result, nextSave };
  }

  const nextSave: SaveDataV1 = {
    ...save,
    runCount: save.runCount + 1,
    expeditionRecord: { extractions: save.expeditionRecord.extractions + Number(extracted) },
    dungeonRecords,
    points,
    debtStrikes,
    sideQuests: extracted ? mergeSideQuests(save.sideQuests, quest.sideQuestsEarnedInRun) : save.sideQuests,
    equippedConsumables: player.consumables.map((slot) =>
      slot && slot.count > 0 ? { ...slot } : null
    ) as SaveDataV1['equippedConsumables'],
    activeTraumas: [...new Set([...save.activeTraumas, ...player.newTraumasThisRun])],
    completedSideQuestIds: [...new Set([...save.completedSideQuestIds, ...sideQuestsCompleted.map(s => s.id)])],
    safeBoxItemIds,
  };
  return { result, nextSave };
}
