import { useEffect, useRef, useState } from 'react';
import { WEAPON_MAP } from '@/data/index';
import { gameWorld, useGameStore } from '../store';

interface HitMarkerState {
  tone: 'normal' | 'crit' | 'resisted';
  seq: number;
}

export function TacticalCrosshair({
  cursorPos,
}: {
  cursorPos: { x: number; y: number } | null;
}) {
  const player = useGameStore((s) => s.snapshot.player);
  const [bloom, setBloom] = useState(0);
  const [hitMarker, setHitMarker] = useState<HitMarkerState | null>(null);
  const bloomTimerRef = useRef<number | null>(null);
  const hitTimerRef = useRef<number | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    const triggerBloom = (amount: number) => {
      setBloom(amount);
      if (bloomTimerRef.current) window.clearTimeout(bloomTimerRef.current);
      bloomTimerRef.current = window.setTimeout(() => setBloom(0), 110);
    };

    const unsubFire = gameWorld.events.on('fire', (e) => {
      triggerBloom(e.weaponId === 'shotgun_pump' ? 12 : 6);
    });
    const unsubMelee = gameWorld.events.on('melee_swing', () => {
      triggerBloom(8);
    });
    const unsubHit = gameWorld.events.on('hit', (e) => {
      if (e.target !== 'enemy') return;
      seqRef.current += 1;
      const tone: HitMarkerState['tone'] = e.resisted
        ? 'resisted'
        : e.isCrit || e.weakness
          ? 'crit'
          : 'normal';
      setHitMarker({ tone, seq: seqRef.current });
      if (hitTimerRef.current) window.clearTimeout(hitTimerRef.current);
      hitTimerRef.current = window.setTimeout(() => setHitMarker(null), 150);
    });

    return () => {
      unsubFire();
      unsubMelee();
      unsubHit();
      if (bloomTimerRef.current) window.clearTimeout(bloomTimerRef.current);
      if (hitTimerRef.current) window.clearTimeout(hitTimerRef.current);
    };
  }, []);

  if (!cursorPos || !player) return null;

  const activeWeaponRt = player.weapons[player.activeWeaponSlot] ?? player.weapons[0];
  const weaponDef = WEAPON_MAP.get(activeWeaponRt.weaponId);
  const isReloading = player.reloadProgress > 0;
  const isPerfect = player.inPerfectReloadWindow;
  const geneActive = player.geneActiveSec > 0;
  const lowAmmo =
    weaponDef && weaponDef.magazineSize > 0 && activeWeaponRt.ammoInMag === 0 && !isReloading;

  const baseSpread = weaponDef?.slotType === 'melee' ? 9 : weaponDef?.id === 'shotgun_pump' ? 14 : 7;
  const sneakBonus = player.isSneaking ? -3 : 0;
  const gap = Math.max(4, baseSpread + sneakBonus + bloom);

  const reticleColor = geneActive
    ? '#facc15'
    : lowAmmo
      ? '#fb7185'
      : weaponDef?.damageType === 'occult'
        ? '#34d399'
        : weaponDef?.damageType === 'piercing'
          ? '#22d3ee'
          : '#38bdf8';

  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const dashOffset = ringCircumference * (1 - player.reloadProgress);

  return (
    <div
      className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2"
      style={{ left: cursorPos.x, top: cursorPos.y }}
    >
      <div className="relative w-14 h-14 flex items-center justify-center">
        {/* Reload circular progress ring */}
        {isReloading && (
          <svg
            width="44"
            height="44"
            viewBox="0 0 44 44"
            className="absolute -rotate-90 drop-shadow-[0_0_6px_rgba(56,189,248,0.5)]"
          >
            <circle
              cx="22"
              cy="22"
              r={ringRadius}
              fill="none"
              stroke="rgba(15,23,42,0.75)"
              strokeWidth="3"
            />
            {/* Perfect reload arc 48%-72% */}
            <circle
              cx="22"
              cy="22"
              r={ringRadius}
              fill="none"
              stroke="rgba(251,191,36,0.45)"
              strokeWidth="3"
              strokeDasharray={`${ringCircumference * 0.24} ${ringCircumference}`}
              strokeDashoffset={-ringCircumference * 0.48}
            />
            <circle
              cx="22"
              cy="22"
              r={ringRadius}
              fill="none"
              stroke={isPerfect ? '#facc15' : '#38bdf8'}
              strokeWidth="3"
              strokeDasharray={ringCircumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="butt"
            />
          </svg>
        )}

        {/* Outer faint targeting ring for shotgun / melee */}
        {(weaponDef?.id === 'shotgun_pump' || weaponDef?.slotType === 'melee') && !isReloading && (
          <div
            className="absolute rounded-full border transition-all duration-75"
            style={{
              width: gap * 2 + 10,
              height: gap * 2 + 10,
              borderColor: `${reticleColor}55`,
            }}
          />
        )}

        {/* Center glowing pip */}
        <div
          className="w-1.5 h-1.5 rounded-full transition-colors"
          style={{
            backgroundColor: reticleColor,
            boxShadow: `0 0 8px ${reticleColor}`,
          }}
        />

        {/* 4 Dynamic Crosshair Ticks */}
        <span
          className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2 transition-all duration-75"
          style={{
            bottom: `calc(50% + ${gap}px)`,
            backgroundColor: reticleColor,
            boxShadow: `0 0 6px ${reticleColor}`,
          }}
        />
        <span
          className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2 transition-all duration-75"
          style={{
            top: `calc(50% + ${gap}px)`,
            backgroundColor: reticleColor,
            boxShadow: `0 0 6px ${reticleColor}`,
          }}
        />
        <span
          className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2 transition-all duration-75"
          style={{
            right: `calc(50% + ${gap}px)`,
            backgroundColor: reticleColor,
            boxShadow: `0 0 6px ${reticleColor}`,
          }}
        />
        <span
          className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2 transition-all duration-75"
          style={{
            left: `calc(50% + ${gap}px)`,
            backgroundColor: reticleColor,
            boxShadow: `0 0 6px ${reticleColor}`,
          }}
        />

        {/* Hitmarker X flash */}
        {hitMarker && (
          <svg
            key={hitMarker.seq}
            width="28"
            height="28"
            viewBox="0 0 28 28"
            className="absolute pointer-events-none"
          >
            <g
              stroke={
                hitMarker.tone === 'crit'
                  ? '#facc15'
                  : hitMarker.tone === 'resisted'
                    ? '#94a3b8'
                    : '#ffffff'
              }
              strokeWidth={hitMarker.tone === 'crit' ? '2.4' : '1.8'}
              strokeLinecap="square"
            >
              <line x1="4" y1="4" x2="10" y2="10" />
              <line x1="24" y1="4" x2="18" y2="10" />
              <line x1="4" y1="24" x2="10" y2="18" />
              <line x1="24" y1="24" x2="18" y2="18" />
            </g>
          </svg>
        )}

        {/* Micro status label under reticle */}
        {isPerfect ? (
          <span className="absolute -bottom-3 text-[9px] font-mono-tech font-extrabold tracking-widest text-amber-300 drop-shadow-[0_0_6px_rgba(250,204,21,0.9)]">
            [R] PERFECT
          </span>
        ) : lowAmmo ? (
          <span className="absolute -bottom-3 text-[9px] font-mono-tech font-bold tracking-widest text-rose-400">
            [R] EMPTY
          </span>
        ) : null}
      </div>
    </div>
  );
}
