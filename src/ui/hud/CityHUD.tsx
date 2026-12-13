import { useMemo, useState } from 'react';
import { Briefcase, Clock3, PhoneCall, Radio, ShoppingBasket, Ticket, TrainFront, X } from 'lucide-react';
import { getConsumable } from '@/data';
import { LOST_PROPERTY } from '@/data/dungeons/lostProperty';
import { FieldDialog } from './FieldDialog';
import type { Navigation } from './MiniRadar';
import { clockText } from './navigation';
import { audioManager, gameWorld, useGameStore } from '../store';
import { describeHit, type CityPoint, type CitySystem } from '@/core/city/CitySystem';
import { GUARD_RADIUS, TASK_HINTS } from '@/core/city/Dispatch';
import { BEAT_WINDOW } from '@/core/city/Care';
import { SHOP_NAMES } from '@/core/city/Market';
import { ENTRANCES, PATIENTS, WARDS } from '@/data/dungeons/city';
import type { LoreNoteEntry } from '@/core/types';

export function CityMission({ city }: { city: CitySystem }) {
  const { active, stats, wallet, incident, care, parcel, mission } = city;
  const player = gameWorld.player!;
  const holding = mission && Math.hypot(player.x - mission.x, player.z - mission.z) <= GUARD_RADIUS;
  const time = gameWorld.quest!.timeRemainingSec;
  return (
    <aside className="field-corner field-mission" aria-label="临湾市">
      <div className="field-row">
        <strong>临湾市</strong>
        <samp className={time < 360 ? 'field-danger' : ''}><Clock3 size={15} />{clockText(time)}</samp>
      </div>
      {active ? <>
        <div className="field-row field-main">
          {active.job.title}<samp>{active.progress()}</samp>
        </div>
        <p className="field-rules">{active.block.caller} · 第 {active.stage + 1} 件
          {active.live && (active.cart ? active.cart.stopped ? '　返回引导车' : city.masked ? '　静默掩护' : '　跟随引导车'
            : active.job.work === 'listen' ? city.masked ? '　收听中' : '　靠近并按住 Shift'
            : holding ? '　守频中' : '　返回 12 米内')}
        </p>
        {active.cart && <p className="field-echo">下一站　{mission?.roomName}</p>}
      </> : city.canDescend ? <div className="field-main">通往蜂巢的路已打开</div>
        : city.started && !parcel && <div className="field-main">寻找下一部公用电话</div>}
      <div className="field-score">
        {city.started && <>署名 {stats.signed} 份　</>}
        <Ticket size={14} />{wallet.tickets}
        {stats.cores > 0 && '　巢核 ' + stats.cores}
        {stats.deliveries > 0 && '　送药 ' + stats.deliveries}
      </div>
      {parcel && (care ? <div className="city-care">
        <div className="field-row field-alternate">
          {city.bedside ? '照看' + PATIENTS[parcel.building.ward]!.name : '回到病人身边'}
          <samp>{Math.ceil(care.remaining)} 秒</samp>
        </div>
        {city.bedside && <><div><b style={{ width: BEAT_WINDOW*100+'%' }} /><i style={{ left: care.phase*100+'%' }} /></div>
          <small className={care.ready ? 'field-success' : 'field-rules'}>心跳进入绿区时按 F　已同步 {care.synced} 次</small></>}
      </div> : <p className="field-alternate">送药至{parcel.roomName}</p>)}
      {incident && <div className="field-echo field-row">
        <Radio size={14} />{incident.name}<samp>{clockText(incident.remaining)}</samp>
      </div>}
    </aside>
  );
}

export function CityDamage({ city }: { city: CitySystem }) {
  const b = city.lastHit;
  return b && b.hp > 0 ? <div className="city-hit">
    {describeHit(b)}
    <div><i style={{ width: b.hp / b.maxHp * 100 + '%' }} /></div>
  </div> : null;
}

export function CityDialog({ city, note }: { city: CitySystem; note: LoreNoteEntry }) {
  const { closeNoteModal, syncSnapshot } = useGameStore.getState();
  const [message, setMessage] = useState('');
  const shop = note.shopId === undefined ? null : city.shops.get(note.shopId);
  const gate = ENTRANCES.find(e => note.entrance === e.id);
  const found = note.lostWard === undefined ? null : LOST_PROPERTY[note.lostWard];
  const resolve = (take: boolean) => {
    const reason = city.resolveFind(note.lostWard!, take);
    audioManager.playUiSound(reason ? 'error' : 'confirm');
    if (reason) setMessage(reason);
    else closeNoteModal();
  };
  return <FieldDialog mode="note" label={note.title}>
    <header>{shop ? <ShoppingBasket /> : found ? <Briefcase /> : <TrainFront />}{note.roomName}<span>时间冻结</span></header>
    <div className="field-title">
      <h2>{note.title}</h2>
      {shop && <samp className="field-warning"><Ticket size={20} />{city.wallet.tickets}</samp>}
    </div>
    {shop && <>
      <div className="city-stock">
        {shop.map((g, index) => (
          <button key={g.name} disabled={!g.stock || city.price(g) > city.wallet.tickets}
            onClick={() => {
              const error = gameWorld.buyInCity(index);
              setMessage(error ?? '已购买' + g.name);
              audioManager.playUiSound(error ? 'error' : 'buy');
              syncSnapshot();
            }}>
            <span>{g.name}<small>{g.detail}</small></span>
            {g.stock ? <><small>余 {g.stock}</small><b><Ticket size={15} />{city.price(g)}</b></> : '已售罄'}
          </button>
        ))}
      </div>
      <p role="status">{message || (city.incident?.type === 'sale' ? '末班清仓，全店半价。' : '仅收临湾代金券。')}</p>
    </>}
    {found && <>
      <p>{note.body}</p>
      <div className="city-stock">
        <button onClick={() => resolve(false)}><span>{found.action}<small>{found.benefit}</small></span></button>
        <button onClick={() => resolve(true)}><span>带走{getConsumable(found.item).name}
          <small>{getConsumable(found.item).description}</small></span></button>
      </div>
      <p role="status">{message || '只能选择一次。也可以稍后回来。'}</p>
    </>}
    {gate && <>
      <p>{note.body}</p>
      <p className={city.available(gate) ? 'field-success' : 'field-warning'}>
        署名 {city.stats.signed} / {gate.id === 'metro' ? 7 : 6}
        {gate.id === 'medical' && '　送药 ' + city.stats.deliveries + ' / 3'}
        {gate.id === 'freight' && '　巢核 ' + city.stats.cores + ' / 6'}
      </p>
    </>}
    <footer>
      {gate && <button className="field-action" disabled={!city.available(gate)} onClick={() => {
        if (gameWorld.descend()) syncSnapshot();
      }}>进入蜂巢</button>}
      <button data-initial onClick={closeNoteModal}>返回街道 <kbd>Esc</kbd></button>
    </footer>
  </FieldDialog>;
}

export function CityDispatch({ city, navigation }: { city: CitySystem; navigation: Navigation }) {
  const { active, stats, incident } = city;
  const link = (p: CityPoint, label: string = p.roomName) =>
    <button key={p.id} aria-pressed={navigation.pinned === p.id} onClick={() => {
      navigation.pin(navigation.pinned === p.id ? null : p.id);
      audioManager.playUiSound('click');
    }}>{label}</button>;
  const all = city.points.filter(p => !p.completed);
  const shops = all.filter(p => p.role === 'shop' && city.nav.isExplored(p.gridX, p.gridZ));
  const finds = all.filter(p => p.role === 'lost' && city.nav.isExplored(p.gridX, p.gridZ));
  const phones = all.filter(p => p.role === 'phone' && p.building.ward !== active?.ward);
  const { wallet } = city;
  const gear = [wallet.amplifier && '调谐器', wallet.vest && '加厚背心', wallet.breaker && '液压套件', wallet.boots && '登山靴'].filter(Boolean);
  return <>
    <h3><PhoneCall size={16} />夜班名单<span>{stats.signed} / 9</span></h3>
    {active ? <>
      <h4>{active.block.name} · {active.job.title}<samp>{active.progress()}</samp></h4>
      <p>{TASK_HINTS[active.job.work]}</p>
      {active.job.work === 'escort' && <p>靠近静默车 4 米内潜行可隐藏行踪。青色虚线表示引导车的行进路线。</p>}
      <div className="field-pins">{all.filter(p => p.role === 'work').map(p => link(p))}</div>
    </> : <p>每个街区的公用电话连着一位值夜人。完成三件委托，换取一份署名。</p>}
    {incident && <article>
      <h4>{incident.name} <samp>{clockText(incident.remaining)}</samp></h4>
      <p>{incident.detail}</p>
      {incident.point && <div className="field-pins">{link(incident.point)}</div>}
    </article>}
    <article>
      <h4>进入蜂巢</h4>
      {ENTRANCES.map(e => {
        const gate = all.find(p => p.role === 'gate' && p.label === e.name)!;
        return <div className="city-gate field-pins" key={e.id}>
          {link(gate, e.name)}
          <span className={city.available(e) ? 'field-success' : ''}>{city.available(e) ? '已开放' : e.requires}</span>
        </div>;
      })}
      <p>署名 {stats.signed}　送药 {stats.deliveries} / 3　巢核 {stats.cores} / 6</p>
    </article>
    {phones.length > 0 && <article>
      <h4>市话簿</h4>
      <p>接听另一部电话即可切换委托，原有进度保留。</p>
      {stats.signed > 0 && <p>署名的人会在地下回电。北边三区支援护盾，中部三区帮你感知敌人，南边三区送来弹药和灵力。</p>}
      <div className="field-pins">{phones.map(p => link(p, p.roomName + (city.calls.has(p.building.ward) ? ' · 续' : '')))}</div>
    </article>}
    <article>
      <h4>药房急件</h4>
      <p>送达后留在 7 米内照看病人。靠近病床，在心跳进入绿区时按 F，可加快救护并多得两张代金券。</p>
      <div className="field-pins">{city.parcel ? link(city.parcel, (city.care ? '照看 · ' : '交付 · ') + city.parcel.roomName)
        : all.filter(p => p.role === 'pickup').map(p => link(p))}</div>
    </article>
    <article>
      <h4>寄生加固楼</h4>
      <p>攻击楼体可使整栋建筑倒塌。寄生楼会留下巢核。商店倒塌后不再营业。</p>
      <div className="field-pins">{city.buildings.filter(b => b.nest && b.hp).map(b => {
        const point = city.nav.gridToWorldCenter(b.doorX, b.gz + b.h);
        return <button key={b.id} onClick={() => navigation.pin({ ...point, id: 'waypoint', type: 'waypoint',
          roomName: b.name, label: '寄生楼' })}>{b.name}</button>;
      })}</div>
    </article>
    <article>
      <h4>发现的商店 <span>代金券 {wallet.tickets}</span></h4>
      <p>{gear.length ? gear.join(' · ') : '靠近商店门口的柜台交易。'}</p>
      <div className="field-pins">{shops.map(p => link(p, p.roomName + ' · ' + SHOP_NAMES[p.building.shop!]))}</div>
    </article>
    {(finds.length > 0 || stats.finds > 0) && <article>
      <h4>失物招领 <span>已处理 {stats.finds} 件</span></h4>
      {LOST_PROPERTY.filter(f => city.perks.has(f.perk)).map(f => <p key={f.perk}>{f.title} · {f.benefit}</p>)}
      <div className="field-pins">{finds.map(p => link(p, '失物袋 · ' + p.roomName))}</div>
    </article>}
  </>;
}

export function CityPause({ city }: { city: CitySystem }) {
  return <>
    <h3>{city.active?.job.title ?? '临湾市 · 封城第七夜'}</h3>
    <p>{city.active ? TASK_HINTS[city.active.job.work] : gameWorld.dungeon!.briefingTeaser}</p>
    <p>署名 {city.stats.signed}　代金券 {city.wallet.tickets}　拆除 {city.stats.demolished}</p>
    <p>按 Tab 打开腕表查看市话簿与地面入口。</p>
  </>;
}

export function CityRadar({ city, detailed, navigation }: {
  city: CitySystem; detailed: boolean; navigation: Navigation;
}) {
  const nav = city.nav, player = gameWorld.player!;
  const { route, pinned, pin } = navigation;
  const scale = 10 / nav.tileSize;
  const width = detailed ? nav.width : 31, height = detailed ? nav.height : 23;
  const x = Math.min((nav.width - width) * 10, Math.max(0, player.x * scale - width * 5));
  const z = Math.min((nav.height - height) * 10, Math.max(0, player.z * scale - height * 5));
  const local = (px: number, pz: number) => detailed ||
    (px > x - 100 && px < x + width * 10 + 100 && pz > z - 100 && pz < z + height * 10 + 100);
  const buildings = city.buildings.filter(b => local(b.doorX * 10, b.gz * 10));
  // The footprints never change. A collapsed building simply stops drawing its path.
  const walls = useMemo(() => city.buildings.map(b => b.walls.map(n =>
    `M${n % nav.width * 10} ${Math.floor(n / nav.width) * 10}h10v10h-10Z`).join('')), [city, nav.width]);
  const mark = (event: React.MouseEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const dot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const gx = Math.floor(dot.x / 10), gz = Math.floor(dot.y / 10);
    if (!nav.isWalkable(gx, gz)) return;
    const pos = nav.gridToWorldCenter(gx, gz);
    pin(pinned === 'waypoint' && route && Math.hypot(pos.x - route.target.x, pos.z - route.target.z) < 4
      ? null : { ...pos, id: 'waypoint', type: 'waypoint', label: '自定路标', roomName: city.location(pos) });
  };
  return <figure className={detailed ? 'field-atlas' : 'field-radar'}>
    <svg className="field-map city-map" viewBox={`${x} ${z} ${width * 10} ${height * 10}`}
      onClick={detailed ? mark : undefined} role="img" aria-label="临湾市街道图，向上为北">
      <rect x={10} y={10} width={(nav.width - 2) * 10} height={(nav.height - 2) * 10} fill="#263942" />
      {buildings.map(b => <g key={b.id}>
        <title>{b.name}{!b.hp && '废墟'}</title>
        <rect x={b.gx*10} y={b.gz*10} width={b.w*10} height={b.h*10} fill={b.hp ? '#17252e' : '#35464a'} />
        {b.hp > 0 && <path d={walls[b.id]}
          fill={b.nest && (detailed || nav.isExplored(b.doorX, b.gz + b.h - 1)) ? '#9a5049' : '#49616c'} />}
      </g>)}
      {detailed && city.def.rooms.map((r, i) => <text x={(r.x + r.w / 2) * 10} y={r.z * 10 + 40}
        key={r.name} textAnchor="middle" fill={city.calls.get(i)?.done ? '#85ddd6' : '#f3efdf'} fontSize={34}
        stroke="#0a151b" strokeWidth={7} paintOrder="stroke">{WARDS[i]!.name}</text>)}
      {city.active?.cart && <polyline points={[city.active.cart, ...city.active.cart.path].map(p => `${p.x*scale},${p.z*scale}`).join(' ')}
        fill="none" stroke="#64fcf5" strokeWidth={detailed ? 5 : 2.8} strokeDasharray={detailed ? '10 7' : '5 4'} />}
      {route && <polyline points={[player, ...route.path].map(p => `${p.x*scale},${p.z*scale}`).join(' ')}
        fill="none" stroke="#efc071" strokeWidth={detailed ? 6 : 3} strokeDasharray={detailed ? '10 6' : '5 3'} />}
      {city.points.map(p => {
        if (p.completed || (p.role === 'phone' && p.building.ward === city.active?.ward) || !local(p.x*scale, p.z*scale)) return null;
        const known = nav.isExplored(p.gridX, p.gridZ);
        const listed = ['phone', 'gate', 'pickup'].includes(p.role);
        if (!(detailed && listed) && !known && !['work','incident','delivery'].includes(p.role)) return null;
        if (detailed && p.role === 'cache') return null;
        const hue = { phone:'#efc071', gate:'#c3adff', work:'#ffce6a', shop:'#85ddd6', incident:'#ff8b6a',
          pickup:'#b4d5ff', delivery:'#b4d5ff', cache:'#d4e1ca', lost:'#f5baf7' }[p.role];
        return <g key={p.id} transform={`translate(${p.x*scale} ${p.z*scale}) scale(${detailed ? 2.6 : 1})`}
          onClick={detailed ? event => {
            event.stopPropagation();
            pin(pinned === p.id ? null : p.id);
          } : undefined} style={{ cursor: detailed ? 'pointer' : 'default' }}>
          <title>{p.label} · {p.roomName}</title>
          <circle r="8.5" fill="#08141d" stroke={pinned === p.id ? '#fff' : hue} strokeWidth={1.5} />
          {p.role === 'work' ? <path d="M0 -6L6 0L0 6L-6 0Z" fill={hue} /> :
            <text textAnchor="middle" dominantBaseline="central" fill={hue} fontSize={12} fontWeight={700}>
              {{ phone:'☎', gate:'↓', shop:'券', incident:'!', pickup:'+', delivery:'✚', cache:'·', lost:'?' }[p.role]}
            </text>}
        </g>;
      })}
      {city.drops.filter(d => d.kind === 'core' || (!detailed && local(d.x*scale, d.z*scale))).map(d =>
        <circle key={d.id} cx={d.x*scale} cy={d.z*scale} r={d.kind === 'core' ? 8 : 2.2} fill={d.kind === 'core' ? '#ff8066' : '#d6efd4'} />)}
      {city.active?.cart && <circle cx={city.active.cart.x*scale} cy={city.active.cart.z*scale} r={detailed ? 12 : 6} fill="#64fcf5" />}
      {route && <circle cx={route.target.x*scale} cy={route.target.z*scale} r={detailed ? 28 : 11} fill="none" stroke="#fff" strokeWidth={detailed ? 4 : 1.6} />}
      {gameWorld.enemies.filter(e => e.visibleToPlayer).map(e => <circle key={e.id} cx={e.x*scale} cy={e.z*scale} r="4.5" fill="#ff6848" />)}
      <g transform={`translate(${player.x*scale} ${player.z*scale}) rotate(${player.facingAngle*180/Math.PI}) scale(${detailed ? 2 : 1})`}>
        <path d="M0 0L34 -21A40 40 0 0 1 34 21Z" fill="#ffffff2a" />
        <path d="M11 0L-7 7L-4 0L-7 -7Z" fill="white" stroke="#0b1216" strokeWidth="1.6" />
      </g>
    </svg>
    {detailed && <figcaption>
      <span className="field-main">☎ 市话</span><span className="field-success">券 商店</span>
      <span className="field-alternate">✚ 送药</span><span className="field-exit">↓ 入口</span>
      <span className="field-danger">红墙 寄生楼</span>
      {pinned && <button onClick={() => pin(null)}><X size={12} />取消导航</button>}
    </figcaption>}
  </figure>;
}
