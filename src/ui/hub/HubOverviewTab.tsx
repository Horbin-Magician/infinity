import { ChevronRight, HeartPulse, Plus } from 'lucide-react';
import {
  CONTRACTS, TECHNIQUE_MAP, CONSUMABLE_MAP, getBloodline, PASSIVE_ITEM_MAP, TRAUMA_MAP, WEAPON_MAP, type SaveDataV1,
} from '@/data';
import { ItemEmblem } from '../components/GamePrimitives';
import type { Category, HubTab } from './hubNavigation';

export function HubOverviewTab({ save, onNavigate, exchange }: {
  save: SaveDataV1; onNavigate: (tab: HubTab) => void; exchange: (category: Category) => void;
}) {
  const technique = TECHNIQUE_MAP.get(save.equippedTechniqueId ?? '');
  const lineage = getBloodline(save.equippedBloodlineId);
  return (
    <div className="hub-scroll">
      <div className="station-heading">
        <h2 className="loadout-lineage"><ItemEmblem id={lineage.id} />{lineage.name}</h2>
        <button className="quiet" onClick={() => exchange('bloodlines')}>更换血统</button>
      </div>
      <p className="station-copy">{lineage.description}</p>
      <button className="technique-slot" onClick={() => exchange('techniques')}>
        <ItemEmblem id={technique?.id ?? 'techniques'} />
        <span><strong>C　{technique?.name ?? '选择奇术'}</strong>
          {technique ? technique.description : '可与任意血统搭配，出征前可随时更换。'}</span>
        <ChevronRight size={16} />
      </button>
      <div className="station-heading">
        <h3>随身装备</h3>
        <button className="station-link" onClick={() => exchange('support')}>
          {save.geneLockTier} 阶基因锁 · {save.advisorHired ? '智者在线' : '未签约智者'}
          {CONTRACTS.filter(c => save.contracts.includes(c.id)).map(c => ' · ' + c.name)} <ChevronRight size={15} />
        </button>
      </div>
      <div className="loadout">
        {save.equippedWeaponIds.map((id, i) => (
          <button key={i} onClick={() => exchange('weapons')}>
            {id ? <ItemEmblem id={id} /> : <Plus size={18} />}
            <span>{i === 0 ? '主手' : '副手'}</span>{id ? WEAPON_MAP.get(id)?.name : '空位'}
          </button>
        ))}
        {save.equippedPassiveItemIds.map((id, i) => (
          <button key={i} onClick={() => exchange('implants')}>
            {id ? <ItemEmblem id={id} /> : <Plus size={18} />}
            <span>道具 {i + 1}</span>{id ? PASSIVE_ITEM_MAP.get(id)?.name : '添加常驻道具'}
          </button>
        ))}
      </div>
      <div className="station-heading"><h3>道具快捷栏</h3>
        <button className="station-link" onClick={() => exchange('supplies')}>补充消耗品 <ChevronRight size={15} /></button>
      </div>
      <div className="storage-grid">
        {save.equippedConsumables.map((slot, i) => (
          <button key={i} onClick={() => exchange('supplies')}>
            <samp>{i + 1}</samp>
            {slot ? <><ItemEmblem id={slot.id} />{CONSUMABLE_MAP.get(slot.id)?.name} ×{slot.count}</> : <><Plus size={18} />空位</>}
          </button>
        ))}
      </div>
      <div className="station-heading">
        <button className={'station-link' + (save.activeTraumas.length ? ' warn' : '')} onClick={() => onNavigate('repair')}>
          <HeartPulse size={17} />
          {save.activeTraumas.length
            ? '修复创伤 · ' + save.activeTraumas.map(t => TRAUMA_MAP.get(t)?.name).join('、')
            : '无战后创伤'} <ChevronRight size={16} />
        </button>
        <button className="action" onClick={() => onNavigate('deploy')}>出征简报<ChevronRight size={16} /></button>
      </div>
    </div>
  );
}
