import { Compass, HeartPulse, LayoutDashboard, ShoppingBag } from 'lucide-react';

export type HubTab = 'overview' | 'deploy' | 'exchange' | 'repair';

export const HUB_FUNCTIONS = [
  { id: 'overview', label: '功能概览', sub: '空间终端', icon: LayoutDashboard, description: '查看空间功能与当前装备' },
  { id: 'deploy', label: '副本出征', sub: '选择位面', icon: Compass, description: '查看任务、世界规则与支线奖励' },
  { id: 'exchange', label: '主神兑换', sub: '装备强化', icon: ShoppingBag, description: '兑换血统、武器、道具与战术支援' },
  { id: 'repair', label: '修复与储物', sub: '休整补给', icon: HeartPulse, description: '修复战后创伤，管理保险箱与存档' },
] as const;
