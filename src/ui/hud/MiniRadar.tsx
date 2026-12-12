import { useMemo } from 'react';
import { ArrowRight, Diamond, Navigation2, Radio, Square } from 'lucide-react';
import type { GridNav } from '@/core/nav/GridNav';
import { gameWorld } from '../store';
import { measure, nextTurn, type Destination, type Route } from './navigation';

export type Navigation = {
  targets: Destination[];
  route: Route | null;
  pinned: string | null;
  pin: (id: string | null) => void;
};

// Run-length encode each row, keeping the map to a few paths even in explored areas.
function floorPlan(grid: GridNav, include: (x: number, z: number) => boolean) {
  let path = '';
  for (let z = 0; z < grid.height; z++) {
    let x = 0;
    while (x < grid.width) {
      const start = x;
      while (x < grid.width && include(x, z)) x++;
      if (x > start) path += `M${10 * start} ${10 * z}h${10 * (x - start)}v10H${10 * start}Z`;
      x++;
    }
  }
  return path;
}

export function RouteLabel({ route }: { route: Route | null }) {
  const player = gameWorld.player;
  if (!route || !player) return null;
  return (
    <span className={'field-bearing field-' + route.target.type}>
      <ArrowRight size={17} style={{ transform: `rotate(${nextTurn(player, route)}rad)` }} />
      <strong>{route.target.roomName}</strong>
      <samp>{Math.ceil(measure(player, route.path))} m</samp>
      {route.viaClosedDoor && '需开门'}
    </span>
  );
}

export function MiniRadar({ navigation, detailed = false }: { navigation: Navigation; detailed?: boolean }) {
  const { route, targets } = navigation;
  const { nav, player, interactables, enemies } = gameWorld;
  const floor = useMemo(() => nav && floorPlan(nav, (x, z) => nav.getTile(x, z) !== 'wall'), [nav]);
  if (!nav || !player) return null;

  const scale = 10 / nav.tileSize;
  const { x, z } = player;
  const known = floorPlan(nav, (x, z) => nav.isExplored(x, z) && nav.getTile(x, z) !== 'wall');
  const hazard = floorPlan(nav, (x, z) => nav.isExplored(x, z) && nav.getTile(x, z) === 'viral');
  const hazardLabel = gameWorld.dungeon?.id === 'zero_express' ? '逆风'
    : gameWorld.dungeon?.id === 'huaiyin_manor' ? '阴气' : '毒雾';
  const angle = player.facingAngle * 180 / Math.PI;
  const track = route && [{x, z}, ...route.path].map(p => `${p.x * scale},${p.z * scale}`).join(' ');
  return (
    <figure className={detailed ? 'field-atlas' : 'field-radar'}>
      <svg className="field-map" viewBox={`0 0 ${nav.width * 10} ${nav.height * 10}`}
        role="img" aria-label={`位面地图，向上为北。导航至${route?.target.roomName ?? '未知地点'}`}>
        <path d={floor!} fill="#1c3035" stroke="#486267" strokeWidth="1.25" paintOrder="stroke" />
        <path d={known} fill="#446469" />
        <path d={hazard} fill="#ae7040" />
        {route && track && (
          <polyline className={'field-' + route.target.type} points={track}
            stroke="currentColor" strokeWidth="3" strokeDasharray="5 3" fill="none" />
        )}
        {interactables.map(item => {
          if (item.completed || item.gridX == null || item.gridZ == null || !nav.isExplored(item.gridX, item.gridZ))
            return null;
          const tx = item.x * scale, tz = item.z * scale;
          if (item.kind === 'door' && !item.doorOpen)
            return <path key={item.id} d={`M${tx-4} ${tz-4}l8 8m0 -8l-8 8`} stroke="#ff6848" strokeWidth="3" />;
          if (!['terminal', 'sample_case', 'clue_letter', 'black_box', 'supply_crate', 'lore_note'].includes(item.kind))
            return null;
          return <rect key={item.id} x={tx-3} y={tz-3} width="6" height="6" fill="#f3efdf" />;
        })}
        {targets.map(t => {
          const selected = route?.target.id === t.id;
          // A signal may be right on a live objective. Keep both encodings.
          const shared = t.type === 'echo' && targets.some(other =>
            other.type === 'main' && other.x === t.x && other.z === t.z);
          return (
            <g key={t.id} transform={`translate(${t.x * scale} ${t.z * scale})`} className={'field-' + t.type}>
              <title>{t.label} · {t.roomName}</title>
              {selected && <circle r="11" stroke="currentColor" strokeWidth="2" fill="#0b1216" />}
              {t.type === 'main' && <path d="M0 -7L7 0L0 7L-7 0Z" fill="currentColor" />}
              {t.type === 'exit' && <rect x="-6" y="-6" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3" />}
              {shared && <path d="M0 -6L6 0L0 6L-6 0Z" fill="#efc071" />}
              {t.type === 'echo' && <path
                d={shared ? 'M-8 -4v8M8 -4v8' : 'M-5 -4v8M0 -7v14M5 -4v8'}
                stroke="currentColor" strokeWidth="3" />}
            </g>
          );
        })}
        {enemies.map(e => {
          if (!e.visibleToPlayer && player.eyeOfHeavenTimer <= 0) return null;
          return <circle key={e.id} cx={e.x * scale} cy={e.z * scale} r="4.5" fill="#ff6848" stroke="#491713" strokeWidth="1.5" />;
        })}
        <g transform={`translate(${x * scale} ${z * scale}) rotate(${angle})`}>
          <path d="M0 0L34 -21A40 40 0 0 1 34 21Z" fill="#ffffff2a" />
          <path d="M11 0L-7 7L-4 0L-7 -7Z" fill="white" stroke="#0b1216" strokeWidth="1.6" />
        </g>
      </svg>
      {detailed && (
        <figcaption>
          <span><Navigation2 fill="currentColor" /> 位置</span>
          <span className="field-main"><Diamond fill="currentColor" /> 主线</span>
          <span className="field-exit"><Square /> 撤离</span>
          {targets.some(t => t.type === 'echo') && <span className="field-echo"><Radio /> 回声</span>}
          <span><i /> 物资与线索</span>
          <span><i className="field-hostile" /> 敌人</span>
          {hazard && <span><i className="field-hazard" /> {hazardLabel}</span>}
        </figcaption>
      )}
    </figure>
  );
}
