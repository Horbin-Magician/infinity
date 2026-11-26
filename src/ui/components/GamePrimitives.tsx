import {
  Axe,
  Biohazard,
  Bomb,
  Crosshair,
  Dna,
  Eye,
  Flame,
  Ghost,
  HeartPulse,
  ScrollText,
  Shield,
  Sparkles,
  Sun,
  Sword,
  User,
  Zap,
} from 'lucide-react';
import type { DamageType, GodCost, SideQuestRank } from '@/data/schemas';

export type BranchType = 'tech' | 'bloodline' | 'occult' | 'neutral';

export const BRANCH_META: Record<
  BranchType,
  {
    label: string;
    en: string;
    badgeCls: string;
    stripeCls: string;
    glowBorder: string;
    iconColor: string;
  }
> = {
  tech: {
    label: '科技',
    en: 'TECH',
    badgeCls: 'bg-sky-500/15 text-sky-300 border-sky-400/40',
    stripeCls: 'bg-sky-400',
    glowBorder: 'border-sky-400/55 shadow-[0_0_24px_rgba(56,189,248,0.18)]',
    iconColor: 'text-sky-300',
  },
  bloodline: {
    label: '基因',
    en: 'GENE',
    badgeCls: 'bg-rose-500/15 text-rose-300 border-rose-400/40',
    stripeCls: 'bg-rose-500',
    glowBorder: 'border-rose-400/55 shadow-[0_0_24px_rgba(244,63,94,0.18)]',
    iconColor: 'text-rose-400',
  },
  occult: {
    label: '民俗',
    en: 'OCCULT',
    badgeCls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40',
    stripeCls: 'bg-emerald-400',
    glowBorder: 'border-emerald-400/55 shadow-[0_0_24px_rgba(16,185,129,0.18)]',
    iconColor: 'text-emerald-300',
  },
  neutral: {
    label: '通用',
    en: 'BASE',
    badgeCls: 'bg-slate-500/15 text-slate-300 border-slate-400/35',
    stripeCls: 'bg-slate-400',
    glowBorder: 'border-slate-400/50',
    iconColor: 'text-slate-300',
  },
};

export const DAMAGE_TYPE_META: Record<DamageType, { label: string; cls: string }> = {
  physical: { label: '物理', cls: 'text-slate-200 bg-slate-800/90 border-slate-600/60' },
  piercing: { label: '穿甲', cls: 'text-cyan-200 bg-cyan-950/80 border-cyan-400/45' },
  fire: { label: '火焰', cls: 'text-orange-200 bg-orange-950/80 border-orange-400/45' },
  occult: { label: '灵异', cls: 'text-emerald-200 bg-emerald-950/80 border-emerald-400/45' },
  mental: { label: '精神', cls: 'text-purple-200 bg-purple-950/80 border-purple-400/45' },
};

export const RANK_STYLE: Record<SideQuestRank, { active: string; glow: string }> = {
  D: {
    active: 'bg-sky-500/20 border-sky-400/60 text-sky-200',
    glow: 'shadow-[0_0_10px_rgba(56,189,248,0.3)]',
  },
  C: {
    active: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200',
    glow: 'shadow-[0_0_10px_rgba(16,185,129,0.3)]',
  },
  B: {
    active: 'bg-purple-500/25 border-purple-400/65 text-purple-200',
    glow: 'shadow-[0_0_12px_rgba(168,85,247,0.38)]',
  },
  A: {
    active: 'bg-amber-500/25 border-amber-400/70 text-amber-200',
    glow: 'shadow-[0_0_14px_rgba(245,158,11,0.45)]',
  },
  S: {
    active: 'bg-rose-500/25 border-rose-400/75 text-rose-100',
    glow: 'shadow-[0_0_16px_rgba(244,63,94,0.55)]',
  },
};

export function formatGodCost(cost: GodCost): string {
  const parts: string[] = [];
  if (cost.points > 0) parts.push(`${cost.points} 点`);
  if (cost.sideQuest) parts.push(`${cost.sideQuest.count}×${cost.sideQuest.rank}支线`);
  return parts.length > 0 ? parts.join(' + ') : '初始配发';
}

export function CornerBrackets({
  color = 'cyan',
  size = 'sm',
}: {
  color?: 'cyan' | 'gold' | 'crimson' | 'emerald' | 'violet' | 'slate';
  size?: 'xs' | 'sm' | 'md';
}) {
  const borderCls =
    color === 'gold'
      ? 'border-amber-400/75'
      : color === 'crimson'
        ? 'border-rose-400/80'
        : color === 'emerald'
          ? 'border-emerald-400/75'
          : color === 'violet'
            ? 'border-purple-400/75'
            : color === 'slate'
              ? 'border-slate-500/60'
              : 'border-sky-400/75';
  const dim = size === 'xs' ? 'w-2 h-2' : size === 'md' ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5';

  return (
    <>
      <span
        className={`pointer-events-none absolute top-0 left-0 ${dim} border-t-2 border-l-2 ${borderCls}`}
      />
      <span
        className={`pointer-events-none absolute top-0 right-0 ${dim} border-t-2 border-r-2 ${borderCls}`}
      />
      <span
        className={`pointer-events-none absolute bottom-0 left-0 ${dim} border-b-2 border-l-2 ${borderCls}`}
      />
      <span
        className={`pointer-events-none absolute bottom-0 right-0 ${dim} border-b-2 border-r-2 ${borderCls}`}
      />
    </>
  );
}

export function KeyCap({
  children,
  accent = 'default',
  size = 'sm',
}: {
  children: React.ReactNode;
  accent?: 'default' | 'cyan' | 'gold' | 'emerald' | 'crimson';
  size?: 'xs' | 'sm' | 'md';
}) {
  const tone =
    accent === 'cyan'
      ? 'bg-sky-950/90 border-sky-400/70 text-sky-200 shadow-[0_2px_0_rgba(14,165,233,0.45)]'
      : accent === 'gold'
        ? 'bg-amber-950/90 border-amber-400/80 text-amber-200 shadow-[0_2px_0_rgba(245,158,11,0.5)]'
        : accent === 'emerald'
          ? 'bg-emerald-950/90 border-emerald-400/70 text-emerald-200 shadow-[0_2px_0_rgba(16,185,129,0.45)]'
          : accent === 'crimson'
            ? 'bg-rose-950/90 border-rose-400/75 text-rose-200 shadow-[0_2px_0_rgba(244,63,94,0.45)]'
            : 'bg-slate-900/95 border-slate-500/70 text-slate-100 shadow-[0_2px_0_rgba(15,23,42,0.95)]';

  const pad =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10px] min-w-[18px]'
      : size === 'md'
        ? 'px-2.5 py-1 text-xs min-w-[26px]'
        : 'px-1.5 py-0.5 text-[11px] min-w-[22px]';

  return (
    <kbd
      className={`inline-flex items-center justify-center font-mono-tech font-bold border rounded-[3px] leading-none tracking-tight ${tone} ${pad}`}
    >
      {children}
    </kbd>
  );
}

export function StatBar({
  label,
  valueText,
  percent,
  color = 'cyan',
}: {
  label: string;
  valueText: string;
  percent: number;
  color?: 'cyan' | 'gold' | 'crimson' | 'emerald' | 'slate';
}) {
  const fill =
    color === 'gold'
      ? 'bg-gradient-to-r from-amber-600 to-amber-300'
      : color === 'crimson'
        ? 'bg-gradient-to-r from-rose-700 to-rose-400'
        : color === 'emerald'
          ? 'bg-gradient-to-r from-emerald-600 to-emerald-300'
          : color === 'slate'
            ? 'bg-gradient-to-r from-slate-500 to-slate-300'
            : 'bg-gradient-to-r from-sky-600 to-cyan-300';

  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[10px] font-mono-tech">
        <span className="text-slate-400 uppercase tracking-wider">{label}</span>
        <span className="text-slate-200 font-bold">{valueText}</span>
      </div>
      <div className="h-1.5 bg-slate-900/90 border border-slate-800/90 overflow-hidden">
        <div
          className={`h-full ${fill} transition-all duration-300`}
          style={{ width: `${Math.max(4, Math.min(100, percent))}%` }}
        />
      </div>
    </div>
  );
}

export function ItemEmblem({
  id,
  className = 'w-5 h-5',
}: {
  id: string;
  className?: string;
}) {
  switch (id) {
    // Weapons
    case 'pistol_9mm':
      return <Crosshair className={className} />;
    case 'shotgun_pump':
      return <Flame className={className} />;
    case 'fire_axe':
      return <Axe className={className} />;
    case 'vibro_blade':
      return <Zap className={className} />;
    case 'cinnabar_revolver':
      return <Sparkles className={className} />;
    case 'peachwood_sword':
      return <Sword className={className} />;

    // Bloodlines
    case 'mortal':
      return <User className={className} />;
    case 't_virus_basic':
      return <Biohazard className={className} />;
    case 'vampire_fledgling':
      return <Dna className={className} />;
    case 'maoshan_initiate':
      return <Eye className={className} />;

    // Consumables
    case 'med_spray':
      return <HeartPulse className={className} />;
    case 'frag_grenade':
      return <Bomb className={className} />;
    case 'flare_stick':
      return <Sun className={className} />;
    case 'seal_talisman':
      return <ScrollText className={className} />;
    case 'paper_substitute':
      return <Ghost className={className} />;
    case 'energy_shield':
      return <Shield className={className} />;

    default:
      return <Sparkles className={className} />;
  }
}
