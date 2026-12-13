import { create } from 'zustand';
import { GameWorld } from '@/core/GameWorld';
import type { WorldSnapshot } from '@/core/types';
import type { TraumaId } from '@/data/schemas';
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

interface GameUIStore extends Sound {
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
  chooseTechnique: (id: string | null) => void;
  signContract: (id: string) => void;
  buyBloodline: (id: string) => void;
  equipBloodline: (id: string) => void;
  buyWeapon: (id: string) => void;
  equipWeapon: (id: string, slot: 0 | 1) => void;
  buyPassiveItem: (id: string) => void;
  equipPassiveItem: (id: string | null, slot: 0 | 1) => void;
  buyConsumable: (id: string) => void;
  hireAdvisor: () => void;
  unlockGeneLockTier2: () => void;
  storeToSafeBox: (slotIndex: 0 | 1 | 2 | 3) => void;
  withdrawOrSellSafeBox: (safeBoxIndex: number) => void;
  repairTrauma: (id: TraumaId) => void;
  repairAllTraumas: () => void;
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
  const syncSnapshot = () => set({ snapshot: gameWorld.getSnapshot() });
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
    chooseTechnique: id => feedback(gameWorld.commandChooseTechnique(id)),
    signContract: id => feedback(gameWorld.commandSignContract(id)),
    buyBloodline: id => feedback(gameWorld.commandBuyBloodline(id)),
    equipBloodline: id => feedback(gameWorld.commandEquipBloodline(id), 'equip'),
    buyWeapon: id => feedback(gameWorld.commandBuyWeapon(id)),
    equipWeapon: (id, slot) => feedback(gameWorld.commandEquipWeapon(id, slot), 'equip'),
    buyConsumable: id => feedback(gameWorld.commandBuyConsumable(id)),
    buyPassiveItem: id => feedback(gameWorld.commandBuyPassiveItem(id)),
    equipPassiveItem: (id, slot) => feedback(gameWorld.commandEquipPassiveItem(id, slot), 'equip'),
    hireAdvisor: () => feedback(gameWorld.commandHireAdvisor()),
    unlockGeneLockTier2: () => feedback(gameWorld.commandUnlockGeneLockTier2()),
    storeToSafeBox: slot => feedback(gameWorld.commandStoreToSafeBox(slot), 'equip'),
    withdrawOrSellSafeBox: index => feedback(gameWorld.commandWithdrawOrSellSafeBox(index)),
    repairTrauma: id => feedback(gameWorld.commandRepairTrauma(id)),
    repairAllTraumas: () => feedback(gameWorld.commandRepairAllTraumas()),
    exportSave: () => gameWorld.exportSaveJson(),
    importSave: json => feedback(gameWorld.importSaveJson(json), 'confirm'),
    abortRun: () => {
      gameWorld.finishRun('abandoned');
      syncSnapshot();
    },
    retryDungeon: () => feedback(gameWorld.retryDungeon(), 'confirm'),
  };
});
