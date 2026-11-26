import { SaveDataV1Schema, type SaveDataV1 } from '@/data/schemas';

export const SAVE_STORAGE_KEY = 'project_infinity_save_v1';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createDefaultSave(reincarnatorName = '轮回者-07'): SaveDataV1 {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    reincarnatorName,
    runCount: 0,
    expeditionRecord: { extractions: 0 },
    points: 500,
    debtStrikes: 0,
    sideQuests: { D: 0, C: 0, B: 0, A: 0, S: 0 },
    equippedBloodlineId: 'mortal',
    unlockedBloodlineIds: ['mortal'],
    equippedWeaponIds: ['pistol_9mm', 'fire_axe'],
    ownedWeaponIds: ['pistol_9mm', 'fire_axe'],
    equippedPassiveItemIds: [null, null],
    ownedPassiveItemIds: [],
    advisorHired: false,
    geneLockTier: 1,
    equippedConsumables: [
      { id: 'med_spray', count: 2 },
      { id: 'flare_stick', count: 2 },
      { id: 'frag_grenade', count: 1 },
      null,
    ],
    safeBoxItemIds: [],
    activeTraumas: [],
    unlockedDungeonIds: ['abyss_hive', 'huaiyin_manor', 'zero_express'],
    completedSideQuestIds: [],
  };
}

export class SaveManager {
  private storage: KeyValueStorage | null;

  constructor(storage?: KeyValueStorage | null) {
    if (storage !== undefined) {
      this.storage = storage;
    } else if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      this.storage = globalThis.localStorage;
    } else {
      this.storage = null;
    }
  }

  hasSave(): boolean {
    if (!this.storage) return false;
    return this.storage.getItem(SAVE_STORAGE_KEY) !== null;
  }

  load(): SaveDataV1 {
    if (!this.storage) return createDefaultSave();
    const raw = this.storage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSave();
    try {
      const parsed: unknown = JSON.parse(raw);
      const result = SaveDataV1Schema.safeParse(parsed);
      if (result.success) {
        return result.data;
      }
      return createDefaultSave();
    } catch {
      return createDefaultSave();
    }
  }

  save(data: SaveDataV1): SaveDataV1 {
    const stamped: SaveDataV1 = SaveDataV1Schema.parse({
      ...data,
      updatedAt: new Date().toISOString(),
    });
    if (this.storage) {
      this.storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(stamped));
    }
    return stamped;
  }

  reset(name?: string): SaveDataV1 {
    const fresh = createDefaultSave(name);
    return this.save(fresh);
  }

  exportJson(data: SaveDataV1): string {
    return JSON.stringify(SaveDataV1Schema.parse(data), null, 2);
  }

  importJson(jsonStr: string): { ok: true; save: SaveDataV1 } | { ok: false; error: string } {
    try {
      const parsed: unknown = JSON.parse(jsonStr);
      const validated = SaveDataV1Schema.safeParse(parsed);
      if (!validated.success) {
        return { ok: false, error: '存档格式校验失败，请检查 JSON 结构。' };
      }
      const saved = this.save(validated.data);
      return { ok: true, save: saved };
    } catch {
      return { ok: false, error: '无效的 JSON 字符串。' };
    }
  }
}
