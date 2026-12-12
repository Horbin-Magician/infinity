import {
  Activity, AudioLines, Axe, Biohazard, Bomb, CircleDot, CircuitBoard, Compass,
  Crosshair, Dna, Eye, Flame, Ghost, HeartPulse, Radio, ScrollText, Shield, Sparkles,
  Sun, Sword, User, Zap, type LucideIcon,
} from 'lucide-react';
import type { DamageType, GodCost } from '@/data';

export const DAMAGE_TYPE_META: Record<DamageType, { label: string }> = {
  physical: { label: '物理' }, piercing: { label: '穿甲' }, fire: { label: '火焰' },
  occult: { label: '灵异' }, mental: { label: '精神' },
};

export function formatGodCost(cost: GodCost): string {
  const sq = cost.sideQuest;
  return [cost.points && cost.points + ' 点', sq && sq.rank + ' 级 ×' + sq.count]
    .filter(Boolean).join(' + ') || '初始配发';
}

const emblems: Record<string, LucideIcon> = {
  pistol_9mm: Crosshair, shotgun_pump: Flame, fire_axe: Axe,
  vibro_blade: Zap, cinnabar_revolver: Sparkles, peachwood_sword: Sword,
  mortal: User, t_virus_basic: Biohazard, vampire_fledgling: Dna, maoshan_initiate: Eye,
  med_spray: HeartPulse, frag_grenade: Bomb, flare_stick: Sun, seal_talisman: ScrollText,
  paper_substitute: Ghost, energy_shield: Shield, advisor: Radio, gene: Dna,
  occult_enchant_module: CircuitBoard, blood_capacitor: HeartPulse, acoustic_suppressor: AudioLines,
  adrenaline_overclock: Activity, spirit_conduit: Compass, armor_pierce_core: CircleDot,
};

export function ItemEmblem({ id, className = 'size-5' }: { id: string; className?: string }) {
  const Icon = emblems[id] ?? Sparkles;
  return <Icon className={className} aria-hidden />;
}
