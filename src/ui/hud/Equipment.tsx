import { Dna, HeartPulse, Shield, Wind } from 'lucide-react';
import type { WorldSnapshot } from '@/core/snapshot';
import { GENE_LOCK_DURATION_T1, GENE_LOCK_DURATION_T2 } from '@/core/systems/GeneLockSystem';
import { TECHNIQUE_MAP, BLOODLINE_MAP, CONSUMABLE_MAP, TRAUMA_MAP, WEAPON_MAP } from '@/data/index';
import { DAMAGE_TYPE_META, ItemEmblem } from '../components/GamePrimitives';

type Player = NonNullable<WorldSnapshot['player']>;

export function Gauge({ value, max = 100 }: { value: number; max?: number }) {
  const width = Math.min(100, Math.max(0, value / max * 100)) + '%';
  return <div className="field-gauge"><i style={{ width }} /><i style={{ width }} /></div>;
}

export function Vitals({ player, occult }: { player: Player; occult: boolean }) {
  const { geneLockTier, geneActiveSec, geneBacklashSec } = player;
  const active = geneActiveSec > 0;
  const ready = player.geneCharge >= 100;
  const duration = geneLockTier === 2 ? GENE_LOCK_DURATION_T2 : GENE_LOCK_DURATION_T1;
  const bloodline = BLOODLINE_MAP.get(player.bloodlineId);
  const held = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
  const showSpirit = !!WEAPON_MAP.get(held.weaponId)?.spiritCost || occult || bloodline?.branch === 'occult' ||
    player.sanity < player.maxSanity || player.spirit < player.maxSpirit;

  return (
    <aside className="field-corner field-vitals" aria-label="角色状态">
      <div className="field-conditions">
        {player.hasteSec > 0 && <span>疾行 {player.hasteSec}s</span>}
        {player.stasisSec > 0 && <span>缓时 {player.stasisSec}s</span>}
        {player.isSneaking && <span className={player.nearbyThreat === 'chase' ? 'field-danger' : ''}>
          潜行 · {{ quiet: '脚步已压低', search: '附近有敌人搜寻', chase: '已被发现' }[player.nearbyThreat]}
        </span>}
        {player.isBlocking && <span>格挡</span>}
        {player.isAiming && <span>精准瞄准</span>}
        {player.viralToxin > 0 && <span className="field-danger">尸毒 {player.viralToxin}%</span>}
        {player.traumas.map(id => <span key={id} className="field-danger">{TRAUMA_MAP.get(id)?.name}</span>)}
      </div>
      <div className="field-health">
        <HeartPulse size={19} />
        <samp><b>{player.hp}</b> / {player.maxHp}</samp>
        {player.shield > 0 && <span className="field-echo"><Shield size={14} /> {player.shield}</span>}
        {showSpirit && <span>理智 {player.sanity}　灵力 {player.spirit}</span>}
      </div>
      <Gauge value={player.hp} max={player.maxHp} />
      <div className="field-stamina">
        <Wind size={15} /> 体力 <Gauge value={player.stamina} max={player.maxStamina} />
        <samp>{player.stamina}</samp>
        <span className={player.dashReady ? 'field-ready' : 'field-recover'}>
          <kbd>Space</kbd> {player.dashReady ? '闪避' :
            player.dashCooldown > 0 ? (Math.ceil(player.dashCooldown * 10) / 10).toFixed(1) + 's' : '恢复中'}
        </span>
      </div>
      <div className={'field-gene' + (ready ? ' is-ready' : '')}>
        {geneLockTier === 2 ? <ItemEmblem id="gene" /> : <Dna size={15} />} {geneLockTier === 2 ? '二' : '一'}阶基因锁
        <samp>{active ? '爆发 ' + geneActiveSec + 's' : ready ? '立即解放' :
          geneBacklashSec > 0 ? '反噬 ' + geneBacklashSec + 's' : player.geneCharge + '%'}</samp>
        <kbd>G</kbd>
        <Gauge value={active ? geneActiveSec / duration * 100 : player.geneCharge} />
      </div>
    </aside>
  );
}

function timer(active: number, cooldown: number) {
  return active ? '生效 ' + active + 's' : cooldown ? '冷却 ' + cooldown + 's' : '就绪';
}

export function Equipment({ player }: { player: Player }) {
  const active = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
  const other = player.weapons[player.activeWeaponSlot === 0 ? 1 : 0];
  const weapon = WEAPON_MAP.get(active.weaponId)!;
  const lowAmmo = active.ammoInMag <= Math.ceil(weapon.magazineSize / 4);
  const bloodline = BLOODLINE_MAP.get(player.bloodlineId);
  return (
    <>
      <aside className="field-corner field-weapon" aria-label="武器">
        <div className="field-abilities">
          {player.techniqueId && <span><kbd>C</kbd><ItemEmblem id={player.techniqueId} />{TECHNIQUE_MAP.get(player.techniqueId)?.name}
            {player.recallSec ? `返回 ${player.recallSec}s` : timer(0, player.techniqueCooldown)}</span>}
          {bloodline?.activeSkillId && (
            <span><kbd>Q</kbd><ItemEmblem id={bloodline.id} />{bloodline.activeSkillName} {timer(player.eyeOfHeavenSec, player.activeSkillCooldown)}</span>
          )}
          {player.advisorHired && (
            <span><kbd>E</kbd><ItemEmblem id="advisor" />智者声呐 {timer(player.sonarActiveSec, player.sonarCooldown)}</span>
          )}
        </div>
        <div className="field-active">
          <ItemEmblem id={active.weaponId} />
          <strong>{weapon.name}</strong>
          {weapon.magazineSize ? (
            <samp className={!active.ammoInMag ? 'field-danger' : lowAmmo ? 'field-main' : ''}>
              <b>{String(active.ammoInMag).padStart(2, '0')}</b> / {active.reserveAmmo}
            </samp>
          ) : <samp className={weapon.spiritCost && player.spirit < weapon.spiritCost ? 'field-danger' : ''}>{weapon.spiritCost ? '耗灵 ' + weapon.spiritCost : '近战'}</samp>}
        </div>
        <div className="field-pips">
          {Array.from({ length: weapon.magazineSize }, (_, i) => (
            <i key={i} className={i < active.ammoInMag ? 'loaded' : ''} />
          ))}
        </div>
        <div className="field-attributes">
          <span>{DAMAGE_TYPE_META[weapon.damageType].label}</span>
          {weapon.slotType === 'talisman'
            ? <span>停手回灵 3/s</span>
            : <span>噪音 {weapon.noiseRadius} m</span>}
          <span>右键 {weapon.slotType === 'melee' ? '格挡弹反' : '精准瞄准'}</span>
        </div>
        {other && <div className="field-swap">
          <kbd>X</kbd> <ItemEmblem id={other.weaponId} />
          {WEAPON_MAP.get(other.weaponId)?.name}
        </div>}
      </aside>
      <div className="field-belt" aria-label="道具快捷栏">
        {player.consumables.map((slot, i) => {
          const def = slot && CONSUMABLE_MAP.get(slot.id);
          const passive = def?.effectType === 'substitute_death';
          return (
            <div key={i} className={def ? '' : 'is-empty'}>
              <kbd>{i + 1}</kbd>
              {slot && def && <>
                <ItemEmblem id={slot.id} />
                <samp>{passive ? '自动' : '×' + slot.count}</samp>
                <span>{def.name.replace(/^(强效|高爆破片|一次性|强光)/, '')}</span>
              </>}
            </div>
          );
        })}
      </div>
    </>
  );
}
