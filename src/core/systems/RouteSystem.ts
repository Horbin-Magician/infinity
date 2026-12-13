import type { DungeonDef, RouteId, SaveDataV1 } from '@/data';
import type { InteractableEntity, QuestRuntimeState } from '../types';

export const SCAN_SECONDS = 6;
export const SCAN_RADIUS = 3.6;
export const SIGNAL_SECONDS = 32;
export const RITUAL_SECONDS = 8;

export const isSealed = (q: QuestRuntimeState) => !!q.lockdown && q.lockdown.broken < 2;

export function routeBriefing(d: DungeonDef, save: SaveDataV1): string {
  const continuation = d.continuation;
  const prior = continuation && save.dungeonRecords[continuation.from]?.routes?.at(-1);
  return prior ? continuation[prior] : d.briefingTeaser;
}

// The three local systems remain useful even on a detour to another ending.
export const ventilation = (q: QuestRuntimeState) => 1 - (1 - q.mainObjectiveProgress / q.mainObjectiveTarget) * (q.flags.emergencyVent ? .5 : 1);
export const wardStrength = (q: QuestRuntimeState) => q.mainObjectiveProgress * 0.2;
export const steamLoss = (q: QuestRuntimeState) => q.mainObjectiveProgress * 0.08;

export function localEffect(d: DungeonDef, q: QuestRuntimeState) {
  if (d.id === 'abyss_hive') return ventilation(q) === 1
    ? '排风完成 · 毒雾已清除' : '毒素积累 −' + Math.round(ventilation(q) * 100) + '%';
  if (d.id === 'huaiyin_manor') return '理智侵蚀 −' + Math.round(wardStrength(q) * 100) + '%';
  return '警卫移速 −' + Math.round(steamLoss(q) * 100) + '%';
}

export function trackedRoute(q: QuestRuntimeState): RouteId {
  return q.committedRoute ?? q.trackedRoute ?? (q.flags.manor_truth_revealed ? 'alternate' : 'standard');
}

// The altar is shared. When both rites are possible the watch breaks the tie.
// Gathering the last letter must never silently override an explicit choice.
export function canExorcise(q: QuestRuntimeState): boolean {
  return !!q.flags.manor_truth_revealed && trackedRoute(q) === 'alternate';
}

// Keep the prompt, pillar and both maps in sync when a route changes.
export function refreshExtraction(q: QuestRuntimeState) {
  const standard = trackedRoute(q) === 'standard' && q.mainObjectiveProgress >= q.mainObjectiveTarget;
  q.mainReadyToExtract = q.extractionActive || (!isSealed(q) && !q.committedRoute && (standard || canExorcise(q)));
}

export function routeProgress(d: DungeonDef, q: QuestRuntimeState, id: RouteId) {
  if (id === 'hunt') return q.bossesKilled.length ? '已击败' : q.committedRoute === 'hunt' ? '交战中' : '未引战';
  if (id === 'standard') return q.mainObjectiveProgress + '/' + q.mainObjectiveTarget;
  if (d.id === 'huaiyin_manor') return q.lettersCollected + '/3';
  if (d.id === 'abyss_hive') return (q.flags.scanned ? 3 : q.flags.has_t01_sample ? 2 : q.flags.hive_access_code ? 1 : 0) + '/3';
  return (q.committedRoute === 'alternate' ? 2 : q.flags.has_black_box ? 1 : 0) + '/2';
}

export function routeObjectives(items: InteractableEntity[], q: QuestRuntimeState): InteractableEntity[] {
  const pending = items.filter(item => !item.completed);
  const only = (kind: InteractableEntity['kind']) => pending.filter(i => i.kind === kind);
  if (q.extractionActive) return only('extraction');
  if (isSealed(q) || (q.lockdown?.active && !q.committedRoute)) return only('resonator');
  switch (trackedRoute(q)) {
    case 'standard':
      return pending.filter(i => ['generator', 'brake_lock', 'copper_coin', 'extraction'].includes(i.kind));
    case 'hunt':
      return q.committedRoute ? [] : only('challenge');
    case 'alternate': {
      if (q.flags.scanned || q.flags.broadcasting) return only('escape');
      if (q.flags.has_t01_sample || q.flags.has_black_box) return only('relay');
      if (q.flags.hive_access_code) return only('sample_case');
      if (q.flags.manor_truth_revealed) return only('extraction');
      return pending.filter(i => ['terminal', 'clue_letter', 'black_box'].includes(i.kind));
    }
  }
}
