import { CityRadar } from './CityHUD';
import { useMemo } from 'react';
import { ArrowRight, Diamond, MapPin, Navigation2, Radio, Skull, Square } from 'lucide-react';
import type { GridNav } from '@/core/nav/GridNav';
import { ventilation } from '@/core/systems/RouteSystem';
import { audioManager, gameWorld } from '../store';
import { measure, nextTurn, waypointAt, type Destination, type Route } from './navigation';

export type Navigation = {
  targets: Destination[];
  route: Route | null;
  pinned: string | null;
  pin: (selection: string | Destination | null) => void;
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
  const { nav, player, interactables, enemies, city } = gameWorld;
  const floor = useMemo(() => !city && nav ? floorPlan(nav, (x, z) => nav.getTile(x, z) !== 'wall') : '',
    [city, nav]);
  const explored = useMemo(() => !city && nav ? {
    known: floorPlan(nav, (x, z) => nav.isExplored(x, z) && nav.getTile(x, z) !== 'wall'),
    hazard: floorPlan(nav, (x, z) => nav.isExplored(x, z) && nav.getTile(x, z) === 'viral'),
  } : null, [city, nav, nav?.explorationRevision]);
  if (!nav || !player) return null;
  if (city) return <CityRadar city={city} detailed={detailed} navigation={navigation} />;
  const scale = 10 / nav.tileSize;
  const { x, z } = player;
  const cleared = gameWorld.dungeon?.id === 'abyss_hive' && gameWorld.quest && ventilation(gameWorld.quest) === 1;
  const hazard = cleared ? '' : explored!.hazard;
  const hazardLabel = gameWorld.dungeon?.id === 'zero_express' ? '← 强风'
    : gameWorld.dungeon?.id === 'huaiyin_manor' ? '阴气' : '毒雾';
  const angle = player.facingAngle * 180 / Math.PI;
  const width = detailed ? nav.width : Math.min(nav.width, 40);
  const west = Math.max(0, Math.min(nav.width - width, player.x / nav.tileSize - width / 2));
  const track = route && [{x, z}, ...route.path].map(p => `${p.x * scale},${p.z * scale}`).join(' ');
  const reserved = detailed ? [player, ...targets, ...interactables.filter(i =>
    !i.completed && i.kind !== 'door' && nav.isExplored(i.gridX!, i.gridZ!))] : [];
  const mark = (event: React.MouseEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix || !gameWorld.dungeon) return;
    const dot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const px = dot.x / scale, pz = dot.y / scale;
    const target = targets.find(t => Math.hypot(px - t.x, pz - t.z) <= nav.tileSize &&
      (t.type !== 'exit' || gameWorld.quest?.mainReadyToExtract));
    if (target) {
      navigation.pin(navigation.pinned === target.id ? null : target.id);
    } else {
      const waypoint = waypointAt(nav, gameWorld.dungeon, px, pz);
      if (!waypoint) return;
      navigation.pin(waypoint);
    }
    audioManager.playUiSound('click');
  };
  return (
    <figure className={detailed ? 'field-atlas' : 'field-radar'}>
      <svg className="field-map" viewBox={`${west * 10} 0 ${width * 10} ${nav.height * 10}`}
        onClick={detailed ? mark : undefined}
        role="img" aria-label={`位面地图，向上为北。导航至${route?.target.roomName ?? '未知地点'}`}>
        <path d={floor} fill="#1c3035" stroke="#486267" strokeWidth="1.25" paintOrder="stroke" />
        <path d={explored!.known} fill="#446469" />
        <path d={hazard} fill="#ae7040" />
        {detailed && gameWorld.dungeon?.rooms.map(room => {
          if (!room.mapLabel) return null;
          // Prefer a consistent label position; yield to live markers and the route.
          const tx = 10 * (room.x + room.w / 2);
          const half = room.mapLabel.length * 8;
          const ty = [room.z + room.h - 1.4, room.z + 1.4, room.z + room.h / 2]
            .map(value => value * 10)
            .find(y => !reserved.some(p => Math.abs(p.x * scale - tx) < half + 10 && Math.abs(p.z * scale - y) < 19)
              && !route?.path.some(p => Math.abs(p.x * scale - tx) < half && Math.abs(p.z * scale - y) < 10));
          return ty && <text key={room.name} x={tx} y={ty} className="field-map-name"
            textAnchor="middle" dominantBaseline="central">{room.mapLabel}</text>;
        })}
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
          if (targets.some(t => t.id === item.id)) return null;
          if (item.kind === 'supply_crate' || item.kind === 'altar')
            return <path key={item.id} d={`M${tx-4} ${tz}h8m-4 -4v8`} stroke="#b7e6aa" strokeWidth="3" />;
          if (!['terminal', 'sample_case', 'clue_letter', 'black_box', 'lore_note', 'relay', 'challenge', 'escape'].includes(item.kind))
            return null;
          return <rect key={item.id} x={tx-3} y={tz-3} width="6" height="6" fill="#f3efdf" />;
        })}
        {targets.map(t => {
          const selected = route?.target.id === t.id;
          // A signal may be right on a live objective. Keep both encodings.
          const shared = t.type === 'echo' && targets.some(other =>
            other.type !== 'echo' && other.x === t.x && other.z === t.z);
          return (
            <g key={t.id} transform={`translate(${t.x * scale} ${t.z * scale})`} className={'field-' + t.type}>
              <title>{t.label} · {t.roomName}</title>
              {selected && <circle r="11" stroke="currentColor" strokeWidth="2" fill="#0b1216" />}
              {(t.type === 'main' || t.type === 'alternate') && <path d="M0 -7L7 0L0 7L-7 0Z" fill="currentColor" />}
              {t.type === 'hunt' && <path d="M-6 -6L6 6M-6 6L6 -6" stroke="currentColor" strokeWidth="4" />}
              {t.type === 'supply' && <path d="M-6 0H6M0 -6V6" stroke="currentColor" strokeWidth="4" />}
              {t.type === 'waypoint' && <path d="M-4 8V-8L8-4L-4 0" fill="currentColor" stroke="currentColor" strokeWidth="2" />}
              {(t.type === 'exit' || t.type === 'escape') && <rect x="-6" y="-6" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3" />}
              {shared && <path d="M0 -6L6 0L0 6L-6 0Z" fill="#efc071" />}
              {t.type === 'echo' && <path
                d={shared ? 'M-8 -4v8M8 -4v8' : 'M-5 -4v8M0 -7v14M5 -4v8'}
                stroke="currentColor" strokeWidth="3" />}
            </g>
          );
        })}
        {player.recall && <circle cx={player.recall.x * scale} cy={player.recall.z * scale}
          r="8" fill="none" stroke="#f9bdff" strokeWidth="3" strokeDasharray="8 3">
          <title>倒带坐标</title>
        </circle>}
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
          {targets.some(t => t.type === 'main' || t.type === 'alternate') &&
            <span className={targets.some(t => t.type === 'alternate') ? 'field-alternate' : 'field-main'}><Diamond fill="currentColor" /> 目标</span>}
          {targets.some(t => t.type === 'hunt') && <span className="field-hunt"><Skull /> 挑战</span>}
          {targets.some(t => t.type === 'exit' || t.type === 'escape') && <span className="field-exit"><Square /> 撤离</span>}
          {targets.some(t => t.type === 'echo') && <span className="field-echo"><Radio /> 回声</span>}
          <span><i /> 线索</span>
          <span className="field-supply">✚ 补给</span>
          <span><i className="field-hostile" /> 敌人</span>
          {hazard && <span><i className="field-hazard" /> {hazardLabel}</span>}
          <span className="field-waypoint"><MapPin />{navigation.pinned === 'waypoint' ? '再点旗帜取消' : '点击地图导航'}</span>
        </figcaption>
      )}
    </figure>
  );
}
