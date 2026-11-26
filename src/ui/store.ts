import { create } from 'zustand';
import { GameWorld } from '@/core/GameWorld';
import type { WorldSnapshot } from '@/core/types';
import type { TraumaId } from '@/data/schemas';
import { AudioManager } from '@/render/AudioManager';

export const gameWorld = new GameWorld();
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
  buyConsumable: (id: string) => void;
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
    audioManager.unlock();
    gameWorld.enterHub(fresh);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  returnToHub: () => {
    gameWorld.returnToHub();
    set({ snapshot: gameWorld.getSnapshot() });
  },

  startDungeon: (dungeonId: string) => {
    audioManager.unlock();
    gameWorld.startDungeon(dungeonId);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  toggleWatch: (force) => {
    gameWorld.toggleWatch(force);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  closeNoteModal: () => {
    gameWorld.closeNoteModal();
    set({ snapshot: gameWorld.getSnapshot() });
  },

  buyBloodline: (id) => {
    audioManager.unlock();
    gameWorld.commandBuyBloodline(id);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  equipBloodline: (id) => {
    gameWorld.commandEquipBloodline(id);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  buyWeapon: (id) => {
    audioManager.unlock();
    gameWorld.commandBuyWeapon(id);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  equipWeapon: (id, slot) => {
    gameWorld.commandEquipWeapon(id, slot);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  buyConsumable: (id) => {
    audioManager.unlock();
    gameWorld.commandBuyConsumable(id);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  repairTrauma: (id) => {
    audioManager.unlock();
    gameWorld.commandRepairTrauma(id);
    set({ snapshot: gameWorld.getSnapshot() });
  },

  repairAllTraumas: () => {
    audioManager.unlock();
    gameWorld.commandRepairAllTraumas();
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
