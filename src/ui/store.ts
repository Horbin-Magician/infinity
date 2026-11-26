import { create } from 'zustand';
import { GameWorld } from '@/core/GameWorld';
import type { WorldSnapshot } from '@/core/types';
import type { TraumaId } from '@/data/schemas';
import { AudioManager } from '@/render/AudioManager';

export const gameWorld = new GameWorld(import.meta.env.MODE === 'review' ? { storage: null, seed: 42 } : undefined);
export const audioManager = new AudioManager();
audioManager.bindEvents(gameWorld.events);

interface GameUIStore {
  snapshot: WorldSnapshot;
  muted: boolean;
  syncSnapshot: () => void;
  toggleMute: () => void;
  enterHub: (fresh?: boolean) => void;
  returnToHub: () => void;
  startDungeon: (dungeonId: string) => void;
  toggleWatch: (force?: boolean) => void;
  closeNoteModal: () => void;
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
}

export const useGameStore = create<GameUIStore>((set) => ({
  snapshot: gameWorld.getSnapshot(),
  muted: false,

  syncSnapshot: () => set({ snapshot: gameWorld.getSnapshot() }),

  toggleMute: () =>
    set((state) => {
      const next = !state.muted;
      audioManager.setMuted(next);
      return { muted: next };
    }),

  enterHub: (fresh = false) => {
    audioManager.playUiSound('confirm');
    gameWorld.enterHub(fresh);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  returnToHub: () => {
    audioManager.playUiSound('confirm');
    gameWorld.returnToHub();
    set({ snapshot: gameWorld.getSnapshot() });
  },

  startDungeon: (dungeonId: string) => {
    audioManager.playUiSound('confirm');
    gameWorld.startDungeon(dungeonId);
    gameWorld.togglePause(true);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  toggleWatch: (force) => {
    audioManager.playUiSound('watch');
    gameWorld.toggleWatch(force);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  closeNoteModal: () => {
    audioManager.playUiSound('click');
    gameWorld.closeNoteModal();
    set({ snapshot: gameWorld.getSnapshot() });
  },

  buyBloodline: (id) => {
    const ok = gameWorld.commandBuyBloodline(id);
    audioManager.playUiSound(ok ? 'buy' : 'error');
    set({ snapshot: gameWorld.getSnapshot() });
  },

  equipBloodline: (id) => {
    audioManager.playUiSound('equip');
    gameWorld.commandEquipBloodline(id);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  buyWeapon: (id) => {
    const ok = gameWorld.commandBuyWeapon(id);
    audioManager.playUiSound(ok ? 'buy' : 'error');
    set({ snapshot: gameWorld.getSnapshot() });
  },

  equipWeapon: (id, slot) => {
    audioManager.playUiSound('equip');
    gameWorld.commandEquipWeapon(id, slot);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  buyConsumable: (id) => {
    const ok = gameWorld.commandBuyConsumable(id);
    audioManager.playUiSound(ok ? 'buy' : 'error');
    set({ snapshot: gameWorld.getSnapshot() });
  },

  buyPassiveItem: (id) => {
    const ok = gameWorld.commandBuyPassiveItem(id);
    audioManager.playUiSound(ok ? 'buy' : 'error');
    set({ snapshot: gameWorld.getSnapshot() });
  },

  equipPassiveItem: (id, slot) => {
    audioManager.playUiSound('equip');
    gameWorld.commandEquipPassiveItem(id, slot);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  hireAdvisor: () => {
    const ok = gameWorld.commandHireAdvisor();
    audioManager.playUiSound(ok ? 'buy' : 'error');
    set({ snapshot: gameWorld.getSnapshot() });
  },

  unlockGeneLockTier2: () => {
    const ok = gameWorld.commandUnlockGeneLockTier2();
    audioManager.playUiSound(ok ? 'buy' : 'error');
    set({ snapshot: gameWorld.getSnapshot() });
  },

  storeToSafeBox: (slotIndex) => {
    const ok = gameWorld.commandStoreToSafeBox(slotIndex);
    audioManager.playUiSound(ok ? 'equip' : 'error');
    set({ snapshot: gameWorld.getSnapshot() });
  },

  withdrawOrSellSafeBox: (safeBoxIndex) => {
    const ok = gameWorld.commandWithdrawOrSellSafeBox(safeBoxIndex);
    audioManager.playUiSound(ok ? 'buy' : 'error');
    set({ snapshot: gameWorld.getSnapshot() });
  },

  repairTrauma: (id) => {
    const ok = gameWorld.commandRepairTrauma(id);
    audioManager.playUiSound(ok ? 'buy' : 'error');
    set({ snapshot: gameWorld.getSnapshot() });
  },

  repairAllTraumas: () => {
    const ok = gameWorld.commandRepairAllTraumas();
    audioManager.playUiSound(ok ? 'buy' : 'error');
    set({ snapshot: gameWorld.getSnapshot() });
  },

  exportSave: () => gameWorld.exportSaveJson(),

  importSave: (json) => {
    const ok = gameWorld.importSaveJson(json);
    set({ snapshot: gameWorld.getSnapshot() });
    return ok;
  },

  abortRun: () => {
    gameWorld.finishRun('died');
    set({ snapshot: gameWorld.getSnapshot() });
  },
}));
