import type { CityPoint, CitySystem } from '@/core/city/CitySystem';
import { ENTRANCES } from '@/data/dungeons/city';
import type { Vec2 } from '@/core/math/vec2';
import type { Destination } from './navigation';

export function cityTarget(p: CityPoint): Destination {
  return {
    id: p.id, label: p.label, roomName: p.roomName, x: p.x, z: p.z,
    type: p.role === 'gate' ? 'escape' : p.role === 'work' || p.role === 'phone' ? 'main'
      : p.role === 'delivery' || p.role === 'pickup' ? 'alternate' : 'supply',
  };
}

export function cityGoals(city: CitySystem, player: Vec2, pin: string | null) {
  const goals: Destination[] = [];
  const cart = city.active?.cart;
  if (cart) goals.push({ x: cart.x, z: cart.z, id: 'cart', label: '护送', roomName: '引导车', type: 'echo' });
  if (city.parcel && (!city.active || city.parcel.id === pin)) goals.push(cityTarget(city.parcel));
  const phones = [];
  for (const p of city.points) {
    if (p.completed || p.role === 'delivery') continue;
    if (p.id === pin || (p.role === 'work' && !cart) ||
      (!city.active && !city.parcel && p.role === 'gate' && ENTRANCES.some(e => e.name === p.label && city.available(e)))) {
      goals.push(cityTarget(p));
    }
    if (p.role === 'phone') phones.push(p);
  }
  if (!goals.length && city.started) {
    const d = (p: CityPoint) => Math.hypot(player.x - p.x, player.z - p.z);
    const near = phones.sort((a, b) => d(a) - d(b))[0];
    if (near) goals.push(cityTarget(near));
  }
  return goals;
}
