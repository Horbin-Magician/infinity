import { useState } from 'react';
import { Package, Dna, Radio, Shield, Swords, Zap } from 'lucide-react';
import {
  VALIDATED_BLOODLINES,
  VALIDATED_PASSIVE_ITEMS,
  VALIDATED_CONSUMABLES,
  VALIDATED_WEAPONS,
  type SaveDataV1,
} from '@/data/index';
import {
  ADVISOR_HIRE_COST,
  canAffordCost,
  GENE_LOCK_TIER2_COST,
} from '@/core/systems/EconomySystem';
import {
  BRANCH_META,
  DAMAGE_TYPE_META,
  formatGodCost,
  ItemEmblem,
  KeyCap,
  StatBar,
} from '../components/GamePrimitives';
import { audioManager } from '../store';

type ExchangeFilter = 'all' | 'bloodlines' | 'weapons' | 'items';

interface HubExchangeTabProps {
  save: SaveDataV1;
  onBuyBloodline: (id: string) => void;
  onEquipBloodline: (id: string) => void;
  onBuyWeapon: (id: string) => void;
  onEquipWeapon: (id: string, slot: 0 | 1) => void;
  onBuyPassiveItem: (id: string) => void;
  onEquipPassiveItem: (id: string | null, slot: 0 | 1) => void;
  onBuyConsumable: (id: string) => void;
  onHireAdvisor: () => void;
  onUnlockGeneLockTier2: () => void;
}

export function HubExchangeTab({
  save,
  onBuyBloodline,
  onEquipBloodline,
  onBuyWeapon,
  onEquipWeapon,
  onBuyPassiveItem,
  onEquipPassiveItem,
  onBuyConsumable,
  onHireAdvisor,
  onUnlockGeneLockTier2,
}: HubExchangeTabProps) {
  const [filter, setFilter] = useState<ExchangeFilter>('all');

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Sub-category filter bar */}
      <div className="px-5 pt-4 pb-3 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-slate-950/60">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: '全部清单' },
              { id: 'bloodlines', label: '强化' },
              { id: 'weapons', label: '武器' },
              { id: 'items', label: '道具' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => {
                audioManager.playUiSound('click');
                setFilter(f.id);
              }}
              className={`clip-chamfer-sm px-3 py-1.5 text-xs font-bold tracking-wider border transition cursor-pointer ${
                filter === f.id
                  ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                  : 'bg-slate-900/75 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-[10px] font-mono-tech text-slate-400">
          局内 <KeyCap size="xs">右键</KeyCap> 瞄准/弹反 · <KeyCap size="xs">E</KeyCap> 声呐
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* SPECIAL SERVICES: Advisor & Tier-2 Gene Lock */}
        {filter === 'all' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Advisor Hire */}
            <div className="clip-chamfer-sm border border-cyan-500/40 bg-cyan-950/20 p-3.5 flex flex-col justify-between gap-2.5">
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 border border-cyan-400/50 bg-cyan-500/15 text-cyan-300 flex items-center justify-center shrink-0">
                  <Radio className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <span>后方智者通讯频道</span>
                    {save.advisorHired && (
                      <span className="text-[10px] font-mono-tech px-1.5 py-0.5 bg-cyan-500/25 border border-cyan-400/60 text-cyan-200">
                        ONLINE
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                    解锁局内主动技 <strong className="text-cyan-300">[E] 声呐脉冲扫描</strong>
                    （CD 22s），暴露半径 24m 内所有潜行/迷雾敌人 5 秒。
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                <span className="text-xs font-mono-tech font-bold text-amber-300">
                  {save.advisorHired ? '永久在线' : formatGodCost(ADVISOR_HIRE_COST)}
                </span>
                {!save.advisorHired && (
                  <button
                    disabled={!canAffordCost(save, ADVISOR_HIRE_COST)}
                    onClick={onHireAdvisor}
                    className={`clip-chamfer-sm text-xs px-3 py-1 font-black transition ${
                      canAffordCost(save, ADVISOR_HIRE_COST)
                        ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer'
                        : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    签约智者
                  </button>
                )}
              </div>
            </div>

            {/* Gene Lock Tier 2 */}
            <div className="clip-chamfer-sm border border-amber-500/45 bg-amber-950/20 p-3.5 flex flex-col justify-between gap-2.5">
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 border border-amber-400/50 bg-amber-500/15 text-amber-300 flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <span>二阶基因锁突破</span>
                    {save.geneLockTier >= 2 && (
                      <span className="text-[10px] font-mono-tech px-1.5 py-0.5 bg-amber-500/25 border border-amber-400/60 text-amber-200">
                        STAGE II
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                    基因锁延至 8s、开启回血 20%、暴击 +67%、肉体硬化减伤 40% 并附带一次绝境锁血！
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                <span className="text-xs font-mono-tech font-bold text-amber-300">
                  {save.geneLockTier >= 2 ? '已突破二阶' : formatGodCost(GENE_LOCK_TIER2_COST)}
                </span>
                {save.geneLockTier < 2 && (
                  <button
                    disabled={!canAffordCost(save, GENE_LOCK_TIER2_COST)}
                    onClick={onUnlockGeneLockTier2}
                    className={`clip-chamfer-sm text-xs px-3 py-1 font-black transition ${
                      canAffordCost(save, GENE_LOCK_TIER2_COST)
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                        : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    突破二阶
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* BLOODLINES */}
        {(filter === 'all' || filter === 'bloodlines') && (
          <div>
            <h3 className="text-xs font-mono-tech tracking-[0.2em] uppercase text-rose-300 font-bold flex items-center gap-2 mb-3">
              <Dna className="w-4 h-4" />
              <span>ENHANCEMENTS // 强化</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {VALIDATED_BLOODLINES.map((b) => {
                const owned = save.unlockedBloodlineIds.includes(b.id);
                const equipped = save.equippedBloodlineId === b.id;
                const affordable = canAffordCost(save, b.cost);
                const meta = BRANCH_META[b.branch];

                return (
                  <div
                    key={b.id}
                    className={`relative clip-chamfer-sm border overflow-hidden flex flex-col justify-between bg-slate-950/80 ${
                      equipped ? meta.glowBorder : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className={`h-1 w-full ${meta.stripeCls}`} />
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-9 h-9 flex items-center justify-center border ${meta.badgeCls}`}
                            >
                              <ItemEmblem id={b.id} className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="font-bold text-sm text-white leading-tight">
                                {b.name}
                              </div>
                              <div className="text-[10px] font-mono-tech text-slate-400">
                                TIER {b.tier} · {meta.label}体系
                              </div>
                            </div>
                          </div>
                          {equipped && (
                            <span className="text-[10px] font-mono-tech font-bold px-2 py-0.5 bg-sky-500/25 border border-sky-400/60 text-sky-200">
                              EQUIPPED
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1 mb-2 text-[10px] font-mono-tech">
                          {b.maxHpBonus > 0 && (
                            <span className="px-1.5 py-0.5 bg-rose-950/60 border border-rose-500/35 text-rose-200">
                              HP +{b.maxHpBonus}
                            </span>
                          )}
                          {b.moveSpeedMult > 1 && (
                            <span className="px-1.5 py-0.5 bg-sky-950/60 border border-sky-500/35 text-sky-200">
                              移速 +{Math.round((b.moveSpeedMult - 1) * 100)}%
                            </span>
                          )}
                          {b.maxSpiritBonus > 0 && (
                            <span className="px-1.5 py-0.5 bg-emerald-950/60 border border-emerald-500/35 text-emerald-200">
                              灵力 +{b.maxSpiritBonus}
                            </span>
                          )}
                          {b.maxSanityBonus > 0 && (
                            <span className="px-1.5 py-0.5 bg-purple-950/60 border border-purple-500/35 text-purple-200">
                              理智 +{b.maxSanityBonus}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-400 leading-relaxed">{b.description}</p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-800/80">
                        <span className="text-xs font-mono-tech font-bold text-amber-300">
                          {owned ? '已解锁' : formatGodCost(b.cost)}
                        </span>
                        {equipped ? (
                          <span className="text-[11px] font-bold text-sky-300">● 当前激活</span>
                        ) : owned ? (
                          <button
                            onClick={() => onEquipBloodline(b.id)}
                            className="clip-chamfer-sm text-xs px-3.5 py-1.5 bg-slate-800 hover:bg-sky-400 hover:text-slate-950 text-slate-100 font-bold transition cursor-pointer"
                          >
                            激活血统
                          </button>
                        ) : (
                          <button
                            disabled={!affordable}
                            onClick={() => onBuyBloodline(b.id)}
                            className={`clip-chamfer-sm text-xs px-3.5 py-1.5 font-black transition ${
                              affordable
                                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            兑换强化
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* WEAPONS */}
        {(filter === 'all' || filter === 'weapons') && (
          <div>
            <h3 className="text-xs font-mono-tech tracking-[0.2em] uppercase text-sky-300 font-bold flex items-center gap-2 mb-3">
              <Swords className="w-4 h-4" />
              <span>WEAPONS // 武器</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {VALIDATED_WEAPONS.map((w) => {
                const owned = save.ownedWeaponIds.includes(w.id);
                const isPrimary = save.equippedWeaponIds[0] === w.id;
                const isSecondary = save.equippedWeaponIds[1] === w.id;
                const affordable = canAffordCost(save, w.cost);
                const meta = BRANCH_META[w.branch];
                const dmgMeta = DAMAGE_TYPE_META[w.damageType];
                const totalDmg = w.baseDamage * w.pellets;

                return (
                  <div
                    key={w.id}
                    className={`relative clip-chamfer-sm border overflow-hidden flex flex-col justify-between bg-slate-950/80 ${
                      isPrimary || isSecondary
                        ? meta.glowBorder
                        : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className={`h-1 w-full ${meta.stripeCls}`} />
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-9 h-9 flex items-center justify-center border ${meta.badgeCls}`}
                            >
                              <ItemEmblem id={w.id} className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="font-bold text-sm text-white leading-tight">
                                {w.name}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span
                                  className={`text-[9px] font-mono-tech px-1.5 py-0.5 border ${dmgMeta.cls}`}
                                >
                                  {dmgMeta.label}
                                </span>
                                <span className="text-[10px] font-mono-tech text-slate-400">
                                  {w.slotType === 'melee' ? '近战' : `弹匣 ${w.magazineSize}`}
                                </span>
                              </div>
                            </div>
                          </div>
                          {(isPrimary || isSecondary) && (
                            <span className="text-[10px] font-mono-tech font-bold px-2 py-0.5 bg-sky-500/25 border border-sky-400/60 text-sky-200">
                              {isPrimary ? '主手' : '副手'}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mb-2.5 bg-slate-900/65 border border-slate-800/80 p-2">
                          <StatBar
                            label="威力"
                            valueText={
                              w.pellets > 1 ? `${w.baseDamage}×${w.pellets}` : `${w.baseDamage}`
                            }
                            percent={(totalDmg / 90) * 100}
                            color={w.damageType === 'occult' ? 'emerald' : 'gold'}
                          />
                          <StatBar
                            label="射速"
                            valueText={`${w.fireRate}/s`}
                            percent={(w.fireRate / 4) * 100}
                            color="cyan"
                          />
                          <StatBar
                            label="射程"
                            valueText={`${w.range}m`}
                            percent={(w.range / 20) * 100}
                            color="slate"
                          />
                          <StatBar
                            label="噪音"
                            valueText={`${w.noiseRadius}m`}
                            percent={(w.noiseRadius / 20) * 100}
                            color={w.noiseRadius >= 14 ? 'crimson' : 'emerald'}
                          />
                        </div>

                        <p className="text-[11px] text-slate-400 leading-snug">{w.description}</p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-800/80">
                        <span className="text-xs font-mono-tech font-bold text-amber-300">
                          {owned ? '已入库' : formatGodCost(w.cost)}
                        </span>
                        {owned ? (
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => onEquipWeapon(w.id, 0)}
                              className={`clip-chamfer-sm text-xs px-2.5 py-1 font-bold cursor-pointer transition ${
                                isPrimary
                                  ? 'bg-sky-400 text-slate-950'
                                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                              }`}
                            >
                              {isPrimary ? '主手中' : '装主手'}
                            </button>
                            <button
                              onClick={() => onEquipWeapon(w.id, 1)}
                              className={`clip-chamfer-sm text-xs px-2.5 py-1 font-bold cursor-pointer transition ${
                                isSecondary
                                  ? 'bg-sky-400 text-slate-950'
                                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                              }`}
                            >
                              {isSecondary ? '副手中' : '装副手'}
                            </button>
                          </div>
                        ) : (
                          <button
                            disabled={!affordable}
                            onClick={() => onBuyWeapon(w.id)}
                            className={`clip-chamfer-sm text-xs px-3.5 py-1.5 font-black transition ${
                              affordable
                                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            兑换军械
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PASSIVE ITEMS (2 SLOTS) */}
        {(filter === 'all' || filter === 'items') && (
          <div>
            <h3 className="text-xs font-mono-tech tracking-[0.2em] uppercase text-cyan-300 font-bold flex items-center gap-2 mb-3">
              <Package className="w-4 h-4" />
              <span>PASSIVE ITEMS // 常驻道具（2 槽位）</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {VALIDATED_PASSIVE_ITEMS.map((passiveItem) => {
                const owned = save.ownedPassiveItemIds.includes(passiveItem.id);
                const inSlot0 = save.equippedPassiveItemIds[0] === passiveItem.id;
                const inSlot1 = save.equippedPassiveItemIds[1] === passiveItem.id;
                const affordable = canAffordCost(save, passiveItem.cost);
                const meta = BRANCH_META[passiveItem.branch];

                return (
                  <div
                    key={passiveItem.id}
                    className={`relative clip-chamfer-sm border overflow-hidden flex flex-col justify-between bg-slate-950/80 ${
                      inSlot0 || inSlot1
                        ? meta.glowBorder
                        : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className={`h-1 w-full ${meta.stripeCls}`} />
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-8 h-8 flex items-center justify-center border ${meta.badgeCls}`}
                            >
                              <Package className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="font-bold text-sm text-white leading-tight">
                                {passiveItem.name}
                              </div>
                              <div className="text-[10px] font-mono-tech text-slate-400">
                                {meta.label}常驻道具
                              </div>
                            </div>
                          </div>
                          {(inSlot0 || inSlot1) && (
                            <span className="text-[10px] font-mono-tech font-bold px-2 py-0.5 bg-cyan-500/25 border border-cyan-400/60 text-cyan-200">
                              槽位 #{inSlot0 ? 1 : 2}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-cyan-200/95 mb-1">
                          {passiveItem.summary}
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">
                          {passiveItem.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-800/80">
                        <span className="text-xs font-mono-tech font-bold text-amber-300">
                          {owned ? '已入库' : formatGodCost(passiveItem.cost)}
                        </span>
                        {owned ? (
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => onEquipPassiveItem(inSlot0 ? null : passiveItem.id, 0)}
                              className={`clip-chamfer-sm text-xs px-2.5 py-1 font-bold cursor-pointer transition ${
                                inSlot0
                                  ? 'bg-cyan-400 text-slate-950'
                                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                              }`}
                            >
                              {inSlot0 ? '卸下#1' : '装槽#1'}
                            </button>
                            <button
                              onClick={() => onEquipPassiveItem(inSlot1 ? null : passiveItem.id, 1)}
                              className={`clip-chamfer-sm text-xs px-2.5 py-1 font-bold cursor-pointer transition ${
                                inSlot1
                                  ? 'bg-cyan-400 text-slate-950'
                                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                              }`}
                            >
                              {inSlot1 ? '卸下#2' : '装槽#2'}
                            </button>
                          </div>
                        ) : (
                          <button
                            disabled={!affordable}
                            onClick={() => onBuyPassiveItem(passiveItem.id)}
                            className={`clip-chamfer-sm text-xs px-3.5 py-1.5 font-black transition ${
                              affordable
                                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            兑换道具
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* CONSUMABLES */}
        {(filter === 'all' || filter === 'items') && (
          <div>
            <h3 className="text-xs font-mono-tech tracking-[0.2em] uppercase text-emerald-300 font-bold flex items-center gap-2 mb-3">
              <Shield className="w-4 h-4" />
              <span>CONSUMABLE ITEMS // 消耗道具</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {VALIDATED_CONSUMABLES.map((c) => {
                const affordable = canAffordCost(save, c.cost);
                const held = save.equippedConsumables.reduce(
                  (sum, s) => (s && s.id === c.id ? sum + s.count : sum),
                  0
                );
                const meta = BRANCH_META[c.branch];
                const isPassive = c.effectType === 'substitute_death';

                return (
                  <div
                    key={c.id}
                    className={`relative clip-chamfer-sm border overflow-hidden flex flex-col justify-between bg-slate-950/80 ${
                      isPassive ? 'border-purple-500/45' : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div
                      className={`h-1 w-full ${isPassive ? 'bg-purple-400' : meta.stripeCls}`}
                    />
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-9 h-9 flex items-center justify-center border ${
                                isPassive
                                  ? 'bg-purple-500/15 text-purple-300 border-purple-400/45'
                                  : meta.badgeCls
                              }`}
                            >
                              <ItemEmblem id={c.id} className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="font-bold text-sm text-white leading-tight">
                                {c.name}
                              </div>
                              <div className="text-[10px] font-mono-tech text-slate-400 mt-0.5">
                                {isPassive ? '被动保命道具' : `上限 ×${c.maxStack}`}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-mono-tech font-bold px-2 py-0.5 border ${
                              held > 0
                                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                                : 'bg-slate-900 border-slate-800 text-slate-500'
                            }`}
                          >
                            {held}/{c.maxStack}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">{c.description}</p>
                      </div>

                      <div className="flex items-center justify-between pt-2.5 border-t border-slate-800/80">
                        <span className="text-xs font-mono-tech font-bold text-amber-300">
                          {formatGodCost(c.cost)}
                        </span>
                        <button
                          disabled={!affordable || held >= c.maxStack}
                          onClick={() => onBuyConsumable(c.id)}
                          className={`clip-chamfer-sm text-xs px-3.5 py-1.5 font-black transition ${
                            affordable && held < c.maxStack
                              ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                              : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          {held >= c.maxStack ? '已满载' : '采购 ×1'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
