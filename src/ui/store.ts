import { create } from 'zustand';
import { GameWorld } from '@/core/GameWorld';
import type { WorldSnapshot } from '@/core/snapshot';
import { AudioManager } from '@/render/AudioManager';
import { DEFAULT_MOTION, readMotionPreferences, type MotionPreferences } from '@/render/motionPreferences';

const review = import.meta.env.MODE === 'review';
export const gameWorld = new GameWorld(review ? { storage: null, seed: 42 } : undefined);
export const audioManager = new AudioManager();
audioManager.bindEvents(gameWorld.events);

interface Sound { muted: boolean; volume: number }
const soundKey = 'project_infinity_sound';
const motionKey = 'project_infinity_motion';
function getMotion(): MotionPreferences {
  if (!review) {
    try { return readMotionPreferences(JSON.parse(localStorage.getItem(motionKey) ?? 'null')); }
    catch { /* Use defaults if storage is unavailable. */ }
  }
  return DEFAULT_MOTION;
}

function getSound(): Sound {
  if (!review) {
    try {
      const saved = JSON.parse(localStorage.getItem(soundKey) ?? 'null');
      if (saved && typeof saved.muted === 'boolean' &&
        typeof saved.volume === 'number' && saved.volume > 0 && saved.volume <= 1) return saved;
    } catch { /* Private browsing or malformed preferences. */ }
  }
  return { muted: false, volume: 1 };
}

function exchangeActions(feedback: (ok: boolean, tone: 'buy' | 'equip') => void) {
  const bind = <Args extends unknown[]>(command: (...args: Args) => boolean, tone: 'buy' | 'equip' = 'buy') =>
    (...args: Args) => feedback(command(...args), tone);
  return {
    chooseTechnique: bind(gameWorld.commandChooseTechnique),
    signContract: bind(gameWorld.commandSignContract),
    buyBloodline: bind(gameWorld.commandBuyBloodline),
    equipBloodline: bind(gameWorld.commandEquipBloodline, 'equip'),
    buyWeapon: bind(gameWorld.commandBuyWeapon),
    equipWeapon: bind(gameWorld.commandEquipWeapon, 'equip'),
    buyConsumable: bind(gameWorld.commandBuyConsumable),
    buyPassiveItem: bind(gameWorld.commandBuyPassiveItem),
    equipPassiveItem: bind(gameWorld.commandEquipPassiveItem, 'equip'),
    hireAdvisor: bind(gameWorld.commandHireAdvisor),
    unlockGeneLockTier2: bind(gameWorld.commandUnlockGeneLockTier2),
    storeToSafeBox: bind(gameWorld.commandStoreToSafeBox, 'equip'),
    withdrawOrSellSafeBox: bind(gameWorld.commandWithdrawOrSellSafeBox),
    repairTrauma: bind(gameWorld.commandRepairTrauma),
    repairAllTraumas: bind(gameWorld.commandRepairAllTraumas),
  };
}

interface GameUIStore extends Sound, ReturnType<typeof exchangeActions> {
  motion: MotionPreferences;
  setMotion: (changes: Partial<MotionPreferences>) => void;
  snapshot: WorldSnapshot;
  syncSnapshot: () => void;
  toggleMute: () => void;
  setVolume: (value: number) => void;
  enterHub: (fresh?: boolean) => void;
  returnToHub: () => void;
  returnToTitle: () => void;
  startDungeon: () => void;
  toggleWatch: (force?: boolean) => void;
  closeNoteModal: () => void;
  exportSave: () => string;
  importSave: (json: string) => boolean;
  abortRun: () => void;
  retryDungeon: () => void;
}

export const useGameStore = create<GameUIStore>((set, get) => {
  const sound = getSound();
  audioManager.setVolume(sound.volume);
  audioManager.setMuted(sound.muted);
  const changeSound = (muted: boolean, volume: number) => {
    audioManager.setVolume(volume);
    audioManager.setMuted(muted);
    set({ muted, volume });
    if (!review) {
      try { localStorage.setItem(soundKey, JSON.stringify({ muted, volume })); }
      catch { /* Keep in memory when the browser disallows persistence. */ }
    }
  };
  const syncSnapshot = () => {
    const snapshot = gameWorld.getSnapshot();
    const { city } = gameWorld;
    const { player, quest } = snapshot;
    const alarm = city?.incident?.type === 'alarm' || (city?.active?.live && city.active.job.work === 'guard');
    audioManager.updateMusicState({
      phase: snapshot.phase,
      paused: snapshot.paused || !!snapshot.activeNoteModal,
      outcome: snapshot.lastRunResult?.outcome,
      dungeonId: snapshot.dungeonId,
      street: !!city,
      tension: snapshot.activeBoss ? .9 : quest?.extractionActive || quest?.lockdown?.active || quest?.lockdown?.pulse ? .75 :
        alarm ? .65 : player && player.hp / player.maxHp < .35 ? .45 : 0,
      redCandleActive: snapshot.redCandle.phase === 'active',
      geneLockActive: (player?.geneActiveSec ?? 0) > 0,
    });
    set({ snapshot });
  };
  const feedback = (ok: boolean, tone: 'buy' | 'equip' | 'confirm' = 'buy') => {
    audioManager.playUiSound(ok ? tone : 'error');
    syncSnapshot();
    return ok;
  };
  return {
    ...sound,
    motion: getMotion(),
    setMotion: changes => {
      const motion = readMotionPreferences({ ...get().motion, ...changes });
      set({ motion });
      if (!review) {
        try { localStorage.setItem(motionKey, JSON.stringify(motion)); }
        catch { /* In-memory preferences remain usable. */ }
      }
    },
    snapshot: gameWorld.getSnapshot(),
    syncSnapshot,
    toggleMute: () => changeSound(!get().muted, get().volume),
    setVolume: value => changeSound(value <= 0, value > 0 ? Math.min(1, value) : get().volume),
    enterHub: fresh => {
      gameWorld.enterHub(fresh);
      feedback(true, 'confirm');
    },
    returnToHub: () => {
      gameWorld.returnToHub();
      feedback(true, 'confirm');
    },
    returnToTitle: () => {
      if (!gameWorld.returnToTitle()) return;
      feedback(true, 'confirm');
    },
    startDungeon: () => {
      gameWorld.startDungeon();
      if (!gameWorld.city) gameWorld.togglePause(true);
      feedback(true, 'confirm');
    },
    toggleWatch: force => {
      audioManager.playUiSound('watch');
      gameWorld.toggleWatch(force);
      syncSnapshot();
    },
    closeNoteModal: () => {
      audioManager.playUiSound('click');
      gameWorld.closeNoteModal();
      syncSnapshot();
    },
    ...exchangeActions(feedback),
    exportSave: () => gameWorld.exportSaveJson(),
    importSave: json => feedback(gameWorld.importSaveJson(json), 'confirm'),
    abortRun: () => {
      gameWorld.finishRun('abandoned');
      syncSnapshot();
    },
    retryDungeon: () => feedback(gameWorld.retryDungeon(), 'confirm'),
  };
});
