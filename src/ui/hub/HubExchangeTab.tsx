import { availableSlot } from '@/core/systems/Inventory';
import { Play, X, ZoomIn, Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  VALIDATED_BLOODLINES, VALIDATED_PASSIVE_ITEMS, VALIDATED_CONSUMABLES,
  VALIDATED_WEAPONS, TECHNIQUES, CONTRACTS, type DamageType, type GodCost, type SaveDataV1, type WeaponDef,
} from '@/data';
import { ADVISOR_HIRE_COST, GENE_LOCK_TIER2_COST, getAvailableRankEquivalent } from '@/core/systems/EconomySystem';
import { DAMAGE_TYPE_META, formatGodCost, ItemEmblem } from '../components/GamePrimitives';
import { Modal } from '../components/Menu';
import { audioManager, useGameStore } from '../store';
import { EXCHANGE_CATEGORIES, type Category } from './hubNavigation';

const branches = { neutral: '中立', tech: '科技', bloodline: '基因', occult: '民俗' };
const signed = (n: number) => (n > 0 ? '+' : '') + n;
const weaponTypes = { melee: '近战', ranged: '远程', talisman: '符器' };
type Offer = {
  id: string; name: string; description: string; cost: GodCost;
  branch?: keyof typeof branches; summary?: string; activeSkillName?: string;
  slotType?: WeaponDef['slotType']; damageType?: DamageType;
};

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

function Product({ item, stats, children, preview, showing }: {
  item: Offer; stats?: string; children: ReactNode; preview?: (id: string) => void;
  showing?: boolean;
}) {
  const [inspect, setInspect] = useState(false);
  return (
    <article className="product">
      <button className="product-emblem" aria-label={`放大查看${item.name}`} aria-haspopup="dialog"
        title="放大查看" onClick={() => setInspect(true)}>
        <ItemEmblem id={item.id} />
        <ZoomIn size={16} aria-hidden />
      </button>
      {inspect && (
        <Modal title={item.name} onClose={() => setInspect(false)}>
          <div className="emblem-inspection">
            <ItemEmblem id={item.id} />
            {stats && <div>{stats}</div>}
            <p>{item.description}</p>
          </div>
        </Modal>
      )}
      <div>
        <h3>{item.name}{item.branch && <small>{branches[item.branch]}</small>}
          {preview && <button className="product-try" aria-label={`预览${item.name}动作`}
            aria-pressed={showing} onClick={() => preview(item.id)}>
            {showing ? <><X size={13} />结束预览</> : <><Play size={12} />动作预览</>}
          </button>}
        </h3>
        {stats && <span>{stats}</span>}
        <p>{item.description}</p>
      </div>
      <div className="product-actions">{children}</div>
    </article>
  );
}

export function HubExchangeTab({ save, initial, preview, previewId }: {
  save: SaveDataV1; initial: Category; preview: (id: string) => void; previewId?: string;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initial);
  const store = useGameStore.getState();
  const services = [
    ...CONTRACTS.map(item => ({ ...item, owned: save.contracts.includes(item.id), buy: () => store.signContract(item.id) })),
    { id: 'advisor', name: '后方智者', cost: ADVISOR_HIRE_COST, owned: save.advisorHired,
      description: '签约后，按 E 发出声呐，短暂揭示周围敌人。', buy: store.hireAdvisor },
    { id: 'gene', name: '二阶基因锁', cost: GENE_LOCK_TIER2_COST, owned: save.geneLockTier === 2,
      description: '爆发延长至 8 秒。开启时恢复 20% 生命，爆发期间可抵挡一次致命伤。', buy: store.unlockGeneLockTier2 },
  ];
  const keyword = query.trim().toLowerCase();
  const catalog = {
    supplies: VALIDATED_CONSUMABLES, weapons: VALIDATED_WEAPONS, implants: VALIDATED_PASSIVE_ITEMS,
    bloodlines: VALIDATED_BLOODLINES, techniques: TECHNIQUES, support: services,
  };
  function matches(item: Offer) {
    const damage = item.damageType && DAMAGE_TYPE_META[item.damageType].label;
    const type = item.slotType && weaponTypes[item.slotType];
    return [type, item.name, item.description, item.summary, item.activeSkillName, damage, item.branch && branches[item.branch]]
      .some(field => field?.toLowerCase().includes(keyword));
  }
  const tips: Partial<Record<Category, string>> = {
    techniques: '按 C 施展，可装备一门',
    supplies: '可在「修复与储物」腾出空位',
    weapons: '手持符器停攻时，每秒恢复 3 灵力',
  };
  const count = catalog[category].filter(matches).length;
  return (
    <div className="exchange">
      <nav className="category-bar" aria-label="兑换分类">
        {Object.entries(EXCHANGE_CATEGORIES).map(([id, name]) => (
          <button key={id} aria-pressed={category === id} onClick={() => {
            audioManager.playUiSound('click');
            setQuery('');
            setCategory(id as Category);
          }}>{name}</button>
        ))}
      </nav>
      <div className="exchange-tools">
        <label>
          <Search size={15} />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)}
            aria-label="在本类中搜索" placeholder="搜索名称、体系或效果" />
          <span aria-live="polite">{count} 项</span>
        </label>
        <small>{tips[category] ?? '高阶支线可自动拆为 3 个低一阶支线'}</small>
      </div>
      <div className="hub-scroll" key={category + keyword}>
        {!count && <p className="station-copy">本类中没有匹配的条目。<button className="station-link" onClick={() => setQuery('')}>清除搜索</button></p>}
        {category === 'techniques' && TECHNIQUES.filter(matches).map(item => {
          const worn = save.equippedTechniqueId === item.id;
          return <Product key={item.id} item={item} stats={`C　冷却 ${item.cooldown} 秒`}>
            {save.ownedTechniqueIds.includes(item.id)
              ? <button className="quiet" onClick={() => store.chooseTechnique(worn ? null : item.id)}>{worn ? '卸下奇术' : '装备奇术'}</button>
              : <Purchase save={save} cost={item.cost} onBuy={() => store.chooseTechnique(item.id)} />}
          </Product>;
        })}
        {category === 'supplies' && VALIDATED_CONSUMABLES.filter(matches).map(item => {
          const held = save.equippedConsumables.reduce((n, slot) => n + (slot?.id === item.id ? slot.count : 0), 0);
          const space = availableSlot(save.equippedConsumables, item) >= 0;
          return (
            <Product key={item.id} item={item} stats={`已携带 ${held}　每格上限 ${item.maxStack}`}>
              <Purchase save={save} cost={item.cost} onBuy={() => store.buyConsumable(item.id)} full={!space} />
            </Product>
          );
        })}
        {category === 'weapons' && VALIDATED_WEAPONS.filter(matches).map(item => (
          <Product key={item.id} item={item} preview={preview} showing={previewId === item.id}
            stats={`${weaponTypes[item.slotType]}　${DAMAGE_TYPE_META[item.damageType].label}　伤害 ${item.baseDamage}${item.pellets > 1 ? ' ×' + item.pellets : ''}　距离 ${item.range} m　攻速 ${item.fireRate}/s`}>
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
        {category === 'implants' && VALIDATED_PASSIVE_ITEMS.filter(matches).map(item => (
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
        {category === 'bloodlines' && VALIDATED_BLOODLINES.filter(matches).map(item => (
          <Product key={item.id} item={item}
            stats={`生命 ${signed(item.maxHpBonus)}　灵力 ${signed(item.maxSpiritBonus)}　理智 ${signed(item.maxSanityBonus)}　移速 ${signed(Math.round((item.moveSpeedMult - 1) * 100))}%` +
              (item.activeSkillName ? `　Q ${item.activeSkillName} · ${item.activeSkillCooldown} 秒` : '')}>
            {save.unlockedBloodlineIds.includes(item.id)
              ? <button className="quiet" disabled={save.equippedBloodlineId === item.id} onClick={() => store.equipBloodline(item.id)}>
                  {save.equippedBloodlineId === item.id ? '使用中' : '切换血统'}
                </button>
              : <Purchase save={save} cost={item.cost} onBuy={() => store.buyBloodline(item.id)} />}
          </Product>
        ))}
        {category === 'support' && services.filter(matches).map(item => (
          <Product item={item} key={item.id}>
            {item.owned ? '已启用' : <Purchase save={save} cost={item.cost} onBuy={item.buy} />}
          </Product>
        ))}
      </div>
    </div>
  );
}
