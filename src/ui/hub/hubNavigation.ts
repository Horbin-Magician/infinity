import { Backpack, Compass, HeartPulse, ShoppingBag } from 'lucide-react';

export const HUB_FUNCTIONS = [
  { id: 'deploy', label: '位面出征', icon: Compass },
  { id: 'overview', label: '出战配置', icon: Backpack },
  { id: 'exchange', label: '主神兑换', icon: ShoppingBag },
  { id: 'repair', label: '修复与储物', icon: HeartPulse },
] as const;
export type HubTab = (typeof HUB_FUNCTIONS)[number]['id'];

export const EXCHANGE_CATEGORIES = {
  supplies: '消耗品',
  weapons: '武器',
  implants: '常驻道具',
  bloodlines: '血统',
  techniques: '奇术',
  support: '支援',
} as const;
export type Category = keyof typeof EXCHANGE_CATEGORIES;
