import { useState, type ReactNode } from 'react';
import {
  VALIDATED_BLOODLINES, VALIDATED_PASSIVE_ITEMS, VALIDATED_CONSUMABLES,
  VALIDATED_WEAPONS, type GodCost, type SaveDataV1,
} from '@/data';
import { ADVISOR_HIRE_COST, GENE_LOCK_TIER2_COST, getAvailableRankEquivalent } from '@/core/systems/EconomySystem';
import { DAMAGE_TYPE_META, formatGodCost, ItemEmblem } from '../components/GamePrimitives';
import { audioManager, useGameStore } from '../store';
import { EXCHANGE_CATEGORIES, type Category } from './hubNavigation';

type Offer = { id: string; name: string; description: string; cost: GodCost };

function Purchase({ save, cost, onBuy, full }: {
  save: SaveDataV1; cost: GodCost; onBuy: () => void; full?: boolean;
}) {
  const sq = cost.sideQuest;
  const lacking = sq && getAvailableRankEquivalent(save.sideQuests, sq.rank) < sq.count;
  const reason = full ? '快捷栏已满' : lacking ? '缺少 ' + sq.rank + ' 级支线' :
    save.points < cost.points ? '还差 ' + (cost.points - save.points) + ' 点' : '';
  return <>
    <small>{formatGodCost(cost)}</small>
    <button className="action" disabled={!!reason} onClick={onBuy}>{reason || '兑换'}</button>
  </>;
}

function Product({ item, stats, children }: { item: Offer; stats?: string; children: ReactNode }) {
  return (
    <article className="product">
      <div className="product-emblem"><ItemEmblem id={item.id} className="size-6" /></div>
      <div>
        <h3>{item.name}</h3>
        {stats && <span>{stats}</span>}
        <p>{item.description}</p>
      </div>
      <div className="product-actions">{children}</div>
    </article>
  );
}

export function HubExchangeTab({ save, initial }: { save: SaveDataV1; initial: Category }) {
  const [category, setCategory] = useState(initial);
  const store = useGameStore.getState();
  const services = [
    { id: 'advisor', name: '后方智者', cost: ADVISOR_HIRE_COST, owned: save.advisorHired,
      description: '永久签约。按 E 发出声呐，短暂揭示周围敌人。', buy: store.hireAdvisor },
    { id: 'gene', name: '二阶基因锁', cost: GENE_LOCK_TIER2_COST, owned: save.geneLockTier === 2,
      description: '爆发延长至 8 秒。开启时恢复 20% 生命，爆发期间可抵挡一次致命伤。', buy: store.unlockGeneLockTier2 },
  ];
  return (
    <div className="exchange">
      <nav className="category-bar" aria-label="兑换分类">
        {Object.entries(EXCHANGE_CATEGORIES).map(([id, name]) => (
          <button key={id} aria-pressed={category === id} onClick={() => {
            audioManager.playUiSound('click');
            setCategory(id as Category);
          }}>{name}</button>
        ))}
      </nav>
      <p className="station-copy">支线不足时自动拆分。每 1 个高阶支线可抵 3 个低一阶支线。</p>
      <div className="hub-scroll" key={category}>
        {category === 'supplies' && VALIDATED_CONSUMABLES.map(item => {
          const held = save.equippedConsumables.reduce((n, slot) => n + (slot?.id === item.id ? slot.count : 0), 0);
          const space = save.equippedConsumables.some(slot => !slot || (slot.id === item.id && slot.count < item.maxStack));
          return (
            <Product key={item.id} item={item} stats={`已携带 ${held}　每格上限 ${item.maxStack}`}>
              <Purchase save={save} cost={item.cost} onBuy={() => store.buyConsumable(item.id)} full={!space} />
            </Product>
          );
        })}
        {category === 'weapons' && VALIDATED_WEAPONS.map(item => (
          <Product key={item.id} item={item}
            stats={`${DAMAGE_TYPE_META[item.damageType].label}　伤害 ${item.baseDamage}${item.pellets > 1 ? ' ×' + item.pellets : ''}　距离 ${item.range} m　攻速 ${item.fireRate}/s`}>
            {save.ownedWeaponIds.includes(item.id)
              ? ([0, 1] as const).map(i => (
                <button className="quiet" key={i} disabled={save.equippedWeaponIds[i] === item.id}
                  onClick={() => store.equipWeapon(item.id, i)}>
                  {save.equippedWeaponIds[i] === item.id ? '已装备' : '设为'}{i ? '副手' : '主手'}
                </button>
              ))
              : <Purchase save={save} cost={item.cost} onBuy={() => store.buyWeapon(item.id)} />}
          </Product>
        ))}
        {category === 'implants' && VALIDATED_PASSIVE_ITEMS.map(item => (
          <Product key={item.id} item={item} stats={item.summary}>
            {save.ownedPassiveItemIds.includes(item.id) ? ([0, 1] as const).map(i => {
              const worn = save.equippedPassiveItemIds[i] === item.id;
              return (
                <button className="quiet" key={i} onClick={() => store.equipPassiveItem(worn ? null : item.id, i)}>
                  {worn ? '卸下' : '装入'}道具 {i + 1}
                </button>
              );
            }) : <Purchase save={save} cost={item.cost} onBuy={() => store.buyPassiveItem(item.id)} />}
          </Product>
        ))}
        {category === 'bloodlines' && VALIDATED_BLOODLINES.map(item => (
          <Product key={item.id} item={item}
            stats={`生命 +${item.maxHpBonus}　灵力 +${item.maxSpiritBonus}　理智 +${item.maxSanityBonus}　移速 +${Math.round((item.moveSpeedMult - 1) * 100)}%`}>
            {save.unlockedBloodlineIds.includes(item.id)
              ? <button className="quiet" disabled={save.equippedBloodlineId === item.id} onClick={() => store.equipBloodline(item.id)}>
                  {save.equippedBloodlineId === item.id ? '使用中' : '切换血统'}
                </button>
              : <Purchase save={save} cost={item.cost} onBuy={() => store.buyBloodline(item.id)} />}
          </Product>
        ))}
        {category === 'support' && services.map(item => (
          <Product item={item} key={item.id}>
            {item.owned ? '已启用' : <Purchase save={save} cost={item.cost} onBuy={item.buy} />}
          </Product>
        ))}
      </div>
    </div>
  );
}
