import {
  BLOODLINE_MAP, TECHNIQUE_MAP,
  CONSUMABLE_MAP,
  DUNGEON_MAP,
  PASSIVE_ITEM_MAP,
  SaveDataV1Schema,
  WEAPON_MAP,
  type SaveDataV1,
} from '@/data';
import { MAX_DIFFICULTY } from '../systems/CycleSystem';

export const SAVE_STORAGE_KEY = 'project_infinity_save_v1';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function createDefaultSave(reincarnatorName = '轮回者-07'): SaveDataV1 {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    reincarnatorName,
    runCount: 0,
    cycle: { number: 1, difficulty: 1, dungeonId: null },
    expeditionRecord: { extractions: 0 },
    dungeonRecords: {},
    points: 500,
    sideQuests: { D: 0, C: 0, B: 0, A: 0, S: 0 },
    equippedTechniqueId: null,
    ownedTechniqueIds: [],
    contracts: [],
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
    completedSideQuestIds: [],
  };
}

type SaveParseResult = { ok: true; save: SaveDataV1 } | { ok: false; error: string };

function validLoadout(
  catalog: ReadonlyMap<string, unknown>,
  owned: string[],
  equipped: Array<string | null>
): boolean {
  return owned.every(id => catalog.has(id)) &&
    equipped.every(id => id === null || owned.includes(id));
}

// Check references to the live content registry at the file boundary.
export function parseSaveJson(raw: string): SaveParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: '无法读取 JSON，请检查文件是否完整。' };
  }

  const validated = SaveDataV1Schema.safeParse(parsed);
  if (!validated.success) {
    return { ok: false, error: '存档格式不符或内容不完整，请选择当前版本导出的存档。' };
  }
  const save = validated.data;
  const { difficulty, dungeonId } = save.cycle;
  if (difficulty > MAX_DIFFICULTY ||
    (dungeonId !== null && DUNGEON_MAP.get(dungeonId)?.difficulty !== difficulty)) {
    return { ok: false, error: '轮回难度或当前位面与游戏内容不符。' };
  }
  if (
    !validLoadout(TECHNIQUE_MAP, save.ownedTechniqueIds, [save.equippedTechniqueId]) ||
    !validLoadout(BLOODLINE_MAP, save.unlockedBloodlineIds, [save.equippedBloodlineId]) ||
    !validLoadout(WEAPON_MAP, save.ownedWeaponIds, save.equippedWeaponIds) ||
    !validLoadout(PASSIVE_ITEM_MAP, save.ownedPassiveItemIds, save.equippedPassiveItemIds)
  ) return { ok: false, error: '存档中的奇术、血统、武器或常驻道具与已解锁的装备不符。' };

  for (const slot of save.equippedConsumables) {
    if (!slot) continue;
    const def = CONSUMABLE_MAP.get(slot.id);
    if (!def || slot.count > def.maxStack) {
      return { ok: false, error: '快捷栏中含未知道具或数量超出堆叠上限。' };
    }
  }
  if (save.safeBoxItemIds.some(id => id.startsWith('item:') && !CONSUMABLE_MAP.has(id.slice(5)))) {
    return { ok: false, error: '储物戒中含未知道具。' };
  }

  return { ok: true, save };
}

export class SaveManager {
  private storage: KeyValueStorage | null;
  private unreadableSave = false;

  constructor(storage?: KeyValueStorage | null) {
    // Accessing the localStorage getter itself may throw in private web views.
    try {
      this.storage = storage === undefined ? globalThis.localStorage ?? null : storage;
    } catch {
      this.storage = null;
    }
  }

  private read(): string | null {
    try {
      return this.storage?.getItem(SAVE_STORAGE_KEY) ?? null;
    } catch {
      this.storage = null;
      return null;
    }
  }

  canPersist(): boolean {
    return this.storage !== null && !this.unreadableSave;
  }

  get hasUnreadableSave(): boolean {
    return this.unreadableSave;
  }

  hasSave(): boolean {
    return this.canPersist() && this.read() !== null;
  }

  load(): SaveDataV1 {
    const raw = this.read();
    if (raw === null) {
      this.unreadableSave = false;
      return createDefaultSave();
    }
    const parsed = parseSaveJson(raw);
    // Don't overwrite an unreadable file just because the player entered the
    // hub. Only explicit reset or a validated import may replace that file.
    this.unreadableSave = !parsed.ok;
    return parsed.ok ? parsed.save : createDefaultSave();
  }

  save(data: SaveDataV1): SaveDataV1 {
    const stamped = SaveDataV1Schema.parse({
      ...data,
      updatedAt: new Date().toISOString(),
    });
    if (this.storage && !this.unreadableSave) {
      try {
        this.storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(stamped));
      } catch {
        // Keep the in-memory transaction and allow the player to export it.
        this.storage = null;
      }
    }
    return stamped;
  }

  reset(name?: string): SaveDataV1 {
    this.unreadableSave = false;
    return this.save(createDefaultSave(name));
  }

  exportJson(data: SaveDataV1): string {
    return JSON.stringify(SaveDataV1Schema.parse(data), null, 2);
  }

  importJson(jsonStr: string): SaveParseResult {
    const parsed = parseSaveJson(jsonStr);
    if (!parsed.ok) return parsed;
    this.unreadableSave = false;
    return { ok: true, save: this.save(parsed.save) };
  }
}
