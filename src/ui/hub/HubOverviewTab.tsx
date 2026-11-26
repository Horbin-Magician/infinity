import { AlertTriangle, ChevronRight, Package, Radio, Zap } from 'lucide-react';
import { BLOODLINE_MAP, CONSUMABLE_MAP, PASSIVE_ITEM_MAP, WEAPON_MAP, VALIDATED_DUNGEONS, type SaveDataV1 } from '@/data/index';
import { BRANCH_META, DAMAGE_TYPE_META, ItemEmblem } from '../components/GamePrimitives';
import { HUB_FUNCTIONS, type HubTab } from './hubNavigation';

export function HubOverviewTab({ save, onNavigate }: { save: SaveDataV1; onNavigate: (tab: HubTab) => void }) {
  const equippedBloodline = BLOODLINE_MAP.get(save.equippedBloodlineId);
  const primaryWep = WEAPON_MAP.get(save.equippedWeaponIds[0]);
  const secondaryWep = save.equippedWeaponIds[1] ? WEAPON_MAP.get(save.equippedWeaponIds[1]) : null;
  const passiveItem0 = save.equippedPassiveItemIds[0] ? PASSIVE_ITEM_MAP.get(save.equippedPassiveItemIds[0]) : null;
  const passiveItem1 = save.equippedPassiveItemIds[1] ? PASSIVE_ITEM_MAP.get(save.equippedPassiveItemIds[1]) : null;

  return (
    <div className="hub-overview">
      <div className="hub-overview-intro">
        <span className="hub-status"><i /> 主神连接稳定</span>
        <h2 className="font-display">下一次轮回，由你准备。</h2>
        <p>选择下方功能，完成整备后踏入传送光柱。</p>
      </div>
      <div className="hub-services" aria-label="空间功能">
        {HUB_FUNCTIONS.filter((item) => item.id !== 'overview').map(({ id, label, icon: Icon, description }) => (
          <button key={id} onClick={() => onNavigate(id)} className="hub-service">
            <Icon size={20} aria-hidden="true" />
            <span><strong>{label}</strong><small>{description}</small></span>
            <span className="hub-service-status">
              {id === 'deploy' ? `${VALIDATED_DUNGEONS.length} 个位面` : id === 'exchange' ? '装备与强化' : save.activeTraumas.length > 0 ? `${save.activeTraumas.length} 项创伤` : '状态完好'}
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        ))}
      </div>
      {/* Compact Character Loadout Rack */}
      <div className="hub-loadout">
        <div className="hub-loadout-wide flex items-center justify-between border-b border-slate-800/90 pb-2">
          <span className="text-[10px] font-mono-tech tracking-[0.22em] text-sky-400 uppercase font-bold">
            当前装备
          </span>
          <div className="flex items-center gap-1">
            <span className="text-[9px] font-mono-tech px-1.5 py-0.5 bg-amber-950/70 border border-amber-500/40 text-amber-300 font-bold flex items-center gap-0.5">
              <Zap className="w-2.5 h-2.5" /> {save.geneLockTier}阶
            </span>
            {save.advisorHired && (
              <span
                className="text-[9px] font-mono-tech px-1 py-0.5 bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 font-bold"
                title="后方智者声呐在线"
              >
                <Radio className="w-2.5 h-2.5 inline" />
              </span>
            )}
          </div>
        </div>

        {equippedBloodline && (
          <div className="hub-loadout-wide flex items-center gap-2.5 p-2 bg-slate-950/75 border border-slate-800">
            <div
              className={`w-8 h-8 flex items-center justify-center border ${
                BRANCH_META[equippedBloodline.branch].badgeCls
              }`}
            >
              <ItemEmblem id={equippedBloodline.id} className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-mono-tech text-slate-500 uppercase">强化</div>
              <div className="text-xs font-bold text-white truncate">
                {equippedBloodline.name}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-1">
          <div className="text-[10px] font-mono-tech text-slate-400 mb-1">携带武器</div>
          {[
            { label: '主手', wep: primaryWep },
            { label: '副手', wep: secondaryWep },
          ].map((entry) => (
            <div
              key={entry.label}
              className="flex items-center justify-between gap-2 px-2 py-1.5 bg-slate-950/75 border border-slate-800/90"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[9px] font-mono-tech px-1 py-0.5 bg-slate-800 text-sky-300 font-bold">
                  {entry.label}
                </span>
                <span className="text-xs font-semibold text-slate-100 truncate">
                  {entry.wep ? entry.wep.name : '— 未装备 —'}
                </span>
              </div>
              {entry.wep && (
                <span
                  className={`text-[9px] px-1 py-0.5 border shrink-0 ${
                    DAMAGE_TYPE_META[entry.wep.damageType].cls
                  }`}
                >
                  {DAMAGE_TYPE_META[entry.wep.damageType].label}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Passive Item Slots */}
        <div className="space-y-1">
          <div className="text-[10px] font-mono-tech text-slate-400 mb-1">常驻道具</div>
          {[
            { label: '道具1', passiveItem: passiveItem0 },
            { label: '道具2', passiveItem: passiveItem1 },
          ].map((entry) => (
            <div
              key={entry.label}
              className="flex items-center justify-between gap-2 px-2 py-1 bg-slate-950/75 border border-cyan-900/50"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Package className="w-3 h-3 text-cyan-400 shrink-0" />
                <span className="text-[11px] font-semibold text-cyan-100 truncate">
                  {entry.passiveItem ? entry.passiveItem.name : '— 空道具槽 —'}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* 4-Slot Consumables Quick Grid */}
        <div className="hub-loadout-wide">
          <div className="flex items-center justify-between text-[10px] font-mono-tech text-slate-400 mb-1">
            <span>道具快捷栏</span>
            <span>[1-4]</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {save.equippedConsumables.map((slot, idx) => {
              const def = slot ? CONSUMABLE_MAP.get(slot.id) : null;
              return (
                <div
                  key={idx}
                  title={def ? `${def.name} ×${slot!.count}` : `空槽位 ${idx + 1}`}
                  className={`relative h-14 flex flex-col items-center justify-center border p-1 ${
                    def
                      ? def.effectType === 'substitute_death'
                        ? 'bg-purple-950/55 border-purple-400/60 text-purple-200'
                        : 'bg-slate-900/90 border-sky-500/35 text-sky-200'
                      : 'bg-slate-950/60 border-slate-800/80 text-slate-700'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 text-[9px] font-mono-tech text-slate-500">
                    {idx + 1}
                  </span>
                  {def ? (
                    <>
                      <ItemEmblem id={def.id} className="w-4 h-4 mt-1" />
                      <span className="text-[9px] font-mono-tech font-bold text-white mt-0.5">
                        ×{slot!.count}
                      </span>
                    </>
                  ) : (
                    <span className="text-[10px] font-mono-tech">—</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {save.activeTraumas.length > 0 && (
          <button
            onClick={() => onNavigate('repair')}
            className="hub-loadout-wide p-2 bg-rose-950/70 border border-rose-500/60 bg-hazard-crimson text-left text-xs text-rose-100 flex items-start gap-2 cursor-pointer hover:brightness-110 transition"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5 animate-pulse" />
            <div>
              <div className="font-bold text-rose-200">
                携带 {save.activeTraumas.length} 项战后创伤
              </div>
              <div className="text-[10px] text-rose-300/85">点击前往光柱修复</div>
            </div>
          </button>
        )}
      </div>
    </div>
  );
}
