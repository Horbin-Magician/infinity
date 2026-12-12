import { useState } from 'react';
import { ArrowDownToLine, Database, Download, HeartPulse, PackageOpen, Upload } from 'lucide-react';
import { CONSUMABLE_MAP, TRAUMA_MAP, type SaveDataV1 } from '@/data';
import { parseSaveJson } from '@/core/save/SaveManager';
import { SAFE_BOX_CAPACITY, trophyPrice } from '@/core/systems/EconomySystem';
import { ItemEmblem } from '../components/GamePrimitives';
import { Modal } from '../components/Menu';
import { gameWorld, useGameStore } from '../store';

function Archive() {
  const [mode, setMode] = useState<'import' | 'export' | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<SaveDataV1 | null>(null);
  const { importSave, exportSave } = useGameStore.getState();
  const local = gameWorld.canPersistSave();
  const open = (next: typeof mode) => {
    setValue(next === 'export' ? exportSave() : '');
    setMode(next);
    setError('');
    setPreview(null);
  };
  const validate = (source: string) => {
    setValue(source);
    const parsed = parseSaveJson(source);
    setError(parsed.ok ? '' : parsed.error);
    setPreview(parsed.ok ? parsed.save : null);
  };
  const download = () => {
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([value], { type: 'application/json' }));
    link.href = url;
    link.download = 'infinity-' + new Date().toISOString().replaceAll(':', '-') + '.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="archive">
      <span><Database size={17} />{local ? '本地档案 · 自动保存' : '临时档案 · 离开前请导出'}</span>
      <button className="quiet" onClick={() => open('export')}><Download size={15} />导出</button>
      <button className="quiet" onClick={() => open('import')}><Upload size={15} />导入</button>
      {mode && <Modal title={mode === 'export' ? '导出轮回档案' : '导入轮回档案'} onClose={() => open(null)}>
        {preview ? <>
          <p>{preview.reincarnatorName} · {preview.points} 点 · 已撤离 {preview.expeditionRecord.extractions} 次</p>
          <p className="warn">恢复将覆盖当前档案，包括装备和远征纪录。建议先导出当前进度。</p>
          <div className="menu-options">
            <button className="quiet" autoFocus onClick={() => open(null)}>取消</button>
            <button className="action" onClick={() => { if (importSave(value)) open(null); }}>确认恢复存档</button>
          </div>
        </> : <>
          {mode === 'import'
            ? <>
              <p>选择游戏导出的 JSON 文件，或粘贴完整存档。</p>
              <input type="file" aria-label="选择存档文件" accept=".json,application/json" onChange={async e => {
                const file = e.target.files?.[0];
                if (!file) return;
                try { validate(await file.text()); }
                catch { setError('文件读取失败，请重新选择。'); }
              }} />
            </>
            : <p>下载备份或复制下方存档内容。</p>}
          <textarea aria-label="存档 JSON" value={value} rows={6} readOnly={mode === 'export'}
            spellCheck={false} onFocus={e => { if (mode === 'export') e.target.select(); }}
            onChange={e => { setValue(e.target.value); setError(''); }} />
          {error && <p role="alert" className="warn">{error}</p>}
          <div className="menu-options">
            <button className="quiet" onClick={() => open(null)}>取消</button>
            {mode === 'import'
              ? <button className="action" onClick={() => validate(value)}>校验存档</button>
              : <button className="action" onClick={download}>下载 JSON</button>}
          </div>
        </>}
      </Modal>}
    </div>
  );
}

export function HubRepairTab({ save }: { save: SaveDataV1 }) {
  const { repairTrauma, repairAllTraumas, withdrawOrSellSafeBox, storeToSafeBox } = useGameStore.getState();
  const all = save.activeTraumas.reduce((n, id) => n + (TRAUMA_MAP.get(id)?.repairCost ?? 0), 0);
  const full = save.safeBoxItemIds.length >= SAFE_BOX_CAPACITY;
  return (
    <div className="hub-scroll">
      <div className="station-heading">
        <h2>光柱修复</h2>
        {all ? <button className="quiet" onClick={repairAllTraumas} disabled={save.points < all}>全部修复 · {all} 点</button>
          : <span className="station-link"><HeartPulse size={18} />无战后创伤</span>}
      </div>
      {save.activeTraumas.map(id => {
        const def = TRAUMA_MAP.get(id);
        return def && <div key={id} className="trauma">
          <p>{def.name}　{def.penaltySummary}</p>
          <button className="quiet" onClick={() => repairTrauma(id)} disabled={save.points < def.repairCost}>
            修复 · {def.repairCost} 点
          </button>
        </div>;
      })}
      <div className="station-heading">
        <h3>储物戒　{save.safeBoxItemIds.length} / {SAFE_BOX_CAPACITY}</h3>
        <small className={full ? 'warn' : ''}>{full ? '已满，无法带回任务物品' : '取出消耗品或典当战利品'}</small>
      </div>
      <div className="storage-grid">
        {Array.from({ length: SAFE_BOX_CAPACITY }, (_, i) => {
          const entry = save.safeBoxItemIds[i];
          const item = entry?.startsWith('item:') && CONSUMABLE_MAP.get(entry.slice(5));
          return entry ? (
            <button key={i} onClick={() => withdrawOrSellSafeBox(i)}>
              {item ? <ItemEmblem id={item.id} /> : <PackageOpen size={19} />}
              {item ? item.name : entry}
              <strong>{item ? '取出' : '典当 +' + trophyPrice(entry)}</strong>
            </button>
          ) : <div key={i}><PackageOpen size={19} />空格 {i + 1}</div>;
        })}
      </div>
      <div className="station-heading">
        <h3>道具快捷栏</h3><small><ArrowDownToLine size={15} />点击存入一件</small>
      </div>
      <div className="storage-grid">
        {([0, 1, 2, 3] as const).map(i => {
          const slot = save.equippedConsumables[i];
          return (
            <button key={i} disabled={!slot || full} onClick={() => storeToSafeBox(i)}>
              <samp>{i + 1}</samp>
              {slot ? <><ItemEmblem id={slot.id} />{CONSUMABLE_MAP.get(slot.id)?.name} ×{slot.count}</> : '空位'}
            </button>
          );
        })}
      </div>
      <Archive />
    </div>
  );
}
