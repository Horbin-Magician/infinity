import { useEffect, useRef, useState } from 'react';
import { PERFECT_WINDOW_END, PERFECT_WINDOW_START } from '@/core/systems/CombatSystem';
import { WEAPON_MAP } from '@/data/index';
import { gameWorld, useGameStore } from '../store';

type Marker = { color: string; size: number };

function useFeedback() {
  const [kick, setKick] = useState(0);
  const [marker, setMarker] = useState<Marker | null>(null);
  useEffect(() => {
    let hitTimeout: number | undefined;
    let kickTimeout: number | undefined;
    const recoil = (amount: number) => {
      window.clearTimeout(kickTimeout);
      setKick(amount);
      kickTimeout = window.setTimeout(() => setKick(0), 110);
    };
    const off = [
      gameWorld.events.on('fire', e => {
        if (e.ray === 'primary') recoil(e.weaponId === 'shotgun_pump' ? 9 : 5);
      }),
      gameWorld.events.on('melee_swing', () => recoil(7)),
      gameWorld.events.on('hit', e => {
        if (e.target !== 'enemy') return;
        window.clearTimeout(hitTimeout);
        const critical = e.isCrit || e.weakness;
        setMarker({
          color: e.resisted ? '#a1b5b9' : critical ? '#efc071' : '#fff',
          size: critical ? 3 : 1.8,
        });
        hitTimeout = window.setTimeout(() => setMarker(null), 160);
      }),
    ];
    return () => {
      off.forEach(fn => fn());
      window.clearTimeout(hitTimeout);
      window.clearTimeout(kickTimeout);
    };
  }, []);
  return { kick, marker };
}

export function TacticalCrosshair({ active }: { active: boolean }) {
  const reticle = useRef<HTMLDivElement>(null);
  // Keep pointer updates off the React render path, including on high-polling mice.
  useEffect(() => {
    const move = (event: MouseEvent) => {
      if (reticle.current) reticle.current.style.transform =
        `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mousedown', move);
    return () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mousedown', move);
    };
  }, []);
  const player = useGameStore(s => s.snapshot.player);
  const { kick, marker } = useFeedback();
  if (!player) return null;

  const weapon = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
  const def = WEAPON_MAP.get(weapon.weaponId)!;
  const wide = def.pellets > 1 || def.slotType === 'melee';
  const reloading = player.reloadProgress > 0;
  const perfect = player.inPerfectReloadWindow;
  const empty = def.magazineSize > 0 && !weapon.ammoInMag && !reloading;
  const drained = !!def.spiritCost && player.spirit < def.spiritCost;
  const parry = player.parryWindowLeft;
  const color = parry > 0 ? '#ffe097' : empty || drained ? '#ff8066' : player.geneActiveSec || perfect ? '#efc071'
    : player.isAiming || player.isBlocking ? '#85ddd6' : '#f3efdf';
  const spread = (wide ? 11 : 7) + kick - (player.isAiming || player.isSneaking ? 3 : 0);
  const hint = perfect ? 'R 完美换弹'
    : drained ? (def.slotType === 'talisman' ? '停手回灵' : '灵力不足')
    : empty ? weapon.reserveAmmo > 0 ? 'R 换弹' : player.weapons[1] ? 'X 切换武器' : '弹药耗尽'
    : '';

  return (
    <div ref={reticle} hidden={!active} aria-hidden="true" className="field-reticle" style={{ color }}>
      <svg width="60" height="60" viewBox="-30 -30 60 60" fill="none" stroke="currentColor">
        <circle r="1.7" fill="currentColor" />
        {reloading ? (
          <g transform="rotate(-90)" strokeWidth="3">
            <circle r="18" stroke="#051015" />
            {!player.perfectReloadUsed && player.reloadProgress <= PERFECT_WINDOW_END &&
              <circle r="18" pathLength="100" stroke="#efc071"
                strokeDasharray={(PERFECT_WINDOW_END - PERFECT_WINDOW_START) * 100 + ' 100'}
                strokeDashoffset={-PERFECT_WINDOW_START * 100} />}
            <circle r="18" pathLength="100" strokeDasharray={player.reloadProgress * 100 + ' 100'} />
          </g>
        ) : (
          <>
            {parry > 0 ? (
              <g transform="rotate(-90)" strokeWidth="2.2">
                <circle r="19" stroke="#092024" />
                <circle r="19" pathLength="100" strokeDasharray={parry * 100 + ' 100'} />
              </g>
            ) : wide && <circle r={spread + 4} opacity=".5" />}
            {[0, 90, 180, 270].map(angle => (
              <g key={angle} transform={`rotate(${angle})`}>
                <path d="M0 0h6" style={{ transform: `translateX(${spread}px)` }} strokeWidth="2" />
              </g>
            ))}
          </>
        )}
        {marker && <path d="M5 5l5 5M-5 5l-5 5M-5 -5l-5 -5M5 -5l5 -5"
          stroke={marker.color} strokeWidth={marker.size} />}
      </svg>
      {hint && <span>{hint}</span>}
    </div>
  );
}
