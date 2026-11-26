import { useState } from 'react';
import { ArrowDownToLine, Coins, Database, Download, HeartPulse, Upload } from 'lucide-react';
import { CONSUMABLE_MAP, TRAUMA_MAP, type SaveDataV1, type TraumaId } from '@/data/index';
import { RELIC_SELL_VALUES, SAFE_BOX_CAPACITY } from '@/core/systems/EconomySystem';
import { CornerBrackets } from '../components/GamePrimitives';
import { audioManager } from '../store';

interface HubRepairTabProps {
  save: SaveDataV1;
  onRepairTrauma: (id: TraumaId) => void;
  onRepairAllTraumas: () => void;
  onStoreToSafeBox: (slotIndex: 0 | 1 | 2 | 3) => void;
  onWithdrawOrSellSafeBox: (safeBoxIndex: number) => void;
  onExportSave: () => string;
  onImportSave: (json: string) => boolean;
}

export function HubRepairTab({
  save,
  onRepairTrauma,
  onRepairAllTraumas,
  onStoreToSafeBox,
  onWithdrawOrSellSafeBox,
  onExportSave,
  onImportSave,
}: HubRepairTabProps) {
  const [saveBoxText, setSaveBoxText] = useState('');
  const [showSaveIO, setShowSaveIO] = useState(false);

  const totalRepairCost = save.activeTraumas.reduce(
    (sum, id) => sum + (TRAUMA_MAP.get(id)?.repairCost ?? 0),
    0
  );

  return (
    <div className="flex-1 overflow-y-auto p-5 space-y-5">
      {/* Light Pillar Bio-Repair */}
      <div className="bg-slate-950/80 border border-slate-800 clip-chamfer-sm p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="text-[10px] font-mono-tech tracking-[0.22em] text-sky-400 uppercase">
              // MAIN GOD LIGHT PILLAR
            </div>
            <h3 className="font-display text-lg font-black text-white tracking-wide">
              主神全身光柱修复
            </h3>
          </div>
          {save.activeTraumas.length > 0 && (
            <button
              onClick={onRepairAllTraumas}
              disabled={save.points < totalRepairCost}
              className={`clip-chamfer-sm px-4 py-2 text-xs font-black tracking-wider transition ${
                save.points >= totalRepairCost
                  ? 'bg-sky-400 hover:bg-sky-300 text-slate-950 cursor-pointer shadow-[0_0_22px_rgba(56,189,248,0.45)]'
                  : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
              }`}
            >
              召唤光柱 · 一键修复 ({totalRepairCost} 点)
            </button>
          )}
        </div>

        {save.activeTraumas.length === 0 ? (
          <div className="p-4 bg-emerald-950/35 border border-emerald-500/40 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <HeartPulse className="w-6 h-6 text-emerald-400" />
              <div>
                <div className="text-sm font-bold text-emerald-200">生命体征 100% 完好</div>
                <div className="text-xs text-emerald-300/75">
                  无任何副本残留创伤，状态处于巅峰。
                </div>
              </div>
            </div>
            <span className="font-mono-tech text-xs font-bold text-emerald-300 border border-emerald-500/40 px-2 py-0.5">
              OPTIMAL
            </span>
          </div>
        ) : (
          <div className="space-y-2">
            {save.activeTraumas.map((id) => {
              const def = TRAUMA_MAP.get(id);
              if (!def) return null;
              return (
                <div
                  key={id}
                  className="flex items-center justify-between p-3 bg-rose-950/45 border border-rose-500/50 bg-hazard-crimson"
                >
                  <div>
                    <div className="font-bold text-sm text-rose-100">{def.name}</div>
                    <div className="text-xs text-rose-300 font-mono-tech">
                      减益：{def.penaltySummary}
                    </div>
                  </div>
                  <button
                    onClick={() => onRepairTrauma(id)}
                    disabled={save.points < def.repairCost}
                    className={`clip-chamfer-sm px-3.5 py-1.5 text-xs font-black ${
                      save.points >= def.repairCost
                        ? 'bg-sky-400 hover:bg-sky-300 text-slate-950 cursor-pointer'
                        : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    修复 ({def.repairCost} 点)
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive Storage Ring 4-Slot Vault */}
      <div className="bg-slate-950/80 border border-slate-800 clip-chamfer-sm p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono-tech tracking-[0.22em] text-amber-400 uppercase">
              // DIMENSIONAL SAFE BOX
            </div>
            <h3 className="font-display text-base font-black text-white">
              主神储物戒 · {SAFE_BOX_CAPACITY} 格绝密安全箱
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">可存取道具或典当战利品</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[0, 1, 2, 3].map((idx) => {
            const entry = save.safeBoxItemIds[idx];
            const isConsumable = entry?.startsWith('item:');
            const consumableDef = isConsumable
              ? CONSUMABLE_MAP.get(entry!.slice(5))
              : undefined;
            const sellVal = entry && !isConsumable ? (RELIC_SELL_VALUES[entry] ?? 300) : 0;

            return (
              <div
                key={idx}
                className={`relative min-h-[92px] flex flex-col items-center justify-between p-2.5 border ${
                  entry
                    ? 'bg-amber-950/30 border-amber-400/55 shadow-[inset_0_0_16px_rgba(245,158,11,0.12)]'
                    : 'bg-slate-900/60 border-slate-800'
                }`}
              >
                <CornerBrackets color={entry ? 'gold' : 'slate'} size="xs" />
                <span className="self-start text-[9px] font-mono-tech text-slate-500">
                  0{idx + 1}
                </span>
                <div
                  className={`text-xs font-bold text-center px-1 ${
                    entry ? 'text-amber-200' : 'text-slate-600 font-mono-tech'
                  }`}
                >
                  {consumableDef ? consumableDef.name : (entry ?? 'EMPTY')}
                </div>
                {entry ? (
                  <button
                    onClick={() => onWithdrawOrSellSafeBox(idx)}
                    className="mt-1.5 w-full py-1 text-[10px] font-mono-tech font-bold bg-amber-400/20 hover:bg-amber-400 hover:text-slate-950 border border-amber-400/60 text-amber-200 flex items-center justify-center gap-1 cursor-pointer transition"
                  >
                    {isConsumable ? (
                      '取出到快捷栏'
                    ) : (
                      <>
                        <Coins className="w-3 h-3" /> 典当 +{sellVal}
                      </>
                    )}
                  </button>
                ) : (
                  <span className="text-[9px] text-slate-600">空闲</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Deposit from 1-4 hotbar into safe box */}
        <div className="pt-2 border-t border-slate-800/80">
          <div className="text-[10px] font-mono-tech text-slate-400 mb-2 flex items-center gap-1.5">
            <ArrowDownToLine className="w-3 h-3 text-sky-400" />
            <span>从道具快捷栏存入储物戒（点击存入 ×1）：</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {([0, 1, 2, 3] as const).map((slotIdx) => {
              const slot = save.equippedConsumables[slotIdx];
              const def = slot ? CONSUMABLE_MAP.get(slot.id) : null;
              const canStore = Boolean(slot && save.safeBoxItemIds.length < SAFE_BOX_CAPACITY);
              return (
                <button
                  key={slotIdx}
                  disabled={!canStore}
                  onClick={() => onStoreToSafeBox(slotIdx)}
                  className={`px-2 py-1.5 border text-[11px] font-mono-tech text-left transition ${
                    canStore
                      ? 'bg-slate-900/90 border-sky-500/40 hover:border-sky-300 text-sky-100 cursor-pointer'
                      : 'bg-slate-950/60 border-slate-800 text-slate-600 cursor-not-allowed'
                  }`}
                >
                  [{slotIdx + 1}] {def ? `${def.name.slice(0, 4)} ×${slot!.count}` : '空'}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Collapsible Archive Terminal */}
      <div className="bg-slate-950/65 border border-slate-800/80 clip-chamfer-sm p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Database className="w-3.5 h-3.5 text-slate-500" />
            <span>本地轮回档案（自动保存）</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                audioManager.playUiSound('click');
                setSaveBoxText(onExportSave());
                setShowSaveIO(true);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-slate-700 hover:border-sky-400 text-[11px] font-mono-tech text-slate-300 cursor-pointer"
            >
              <Download className="w-3 h-3" /> 导出
            </button>
            <button
              onClick={() => {
                audioManager.playUiSound('click');
                setShowSaveIO((v) => !v);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-slate-700 hover:border-sky-400 text-[11px] font-mono-tech text-slate-300 cursor-pointer"
            >
              <Upload className="w-3 h-3" /> 导入
            </button>
          </div>
        </div>
        {showSaveIO && (
          <div className="mt-3 space-y-2">
            <textarea
              value={saveBoxText}
              onChange={(e) => setSaveBoxText(e.target.value)}
              rows={4}
              placeholder="粘贴 SaveDataV1 JSON..."
              className="w-full bg-slate-950 border border-slate-700 p-2.5 text-xs font-mono-tech text-slate-200 focus:outline-none focus:border-sky-400"
            />
            <button
              onClick={() => {
                if (onImportSave(saveBoxText)) setShowSaveIO(false);
              }}
              className="clip-chamfer-sm px-4 py-1.5 bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-black cursor-pointer"
            >
              校验并恢复存档
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
