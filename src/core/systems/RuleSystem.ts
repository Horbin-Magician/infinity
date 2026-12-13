import { getBloodline, type RuleId } from '@/data/index';
import type { EventBus } from '../EventBus';
import type { GridNav } from '../nav/GridNav';
import type { PlayerState, RedCandleState } from '../types';
import { hasPassiveItemEffect } from './PassiveItemEffects';
import { ventilation, wardStrength } from './RouteSystem';
import { applyDamageToPlayer, grantTrauma, type CombatContext } from './CombatSystem';

export interface RuleEngineState {
  activeRules: RuleId[];
  redCandle: RedCandleState;
  hallucinationTimer: number;
  viralDotAccum: number;
}

export function createRuleEngineState(ruleIds: RuleId[]): RuleEngineState {
  return {
    activeRules: [...ruleIds],
    redCandle: {
      phase: 'calm',
      timer: 20, // First red candle warning after 20s in Manor
      violatedThisCycle: false,
    },
    hallucinationTimer: 5,
    viralDotAccum: 0,
  };
}

export function updateRuleSystem(
  state: RuleEngineState,
  ctx: CombatContext,
  nav: GridNav,
  worldDt: number,
  events: EventBus
): { playerDied: boolean } {
  const player = ctx.player;
  let playerDied = false;

  // 1. Viral Air Rule (Hive)
  if (state.activeRules.includes('viral_air')) {
    const bloodline = getBloodline(player.bloodlineId);
    const immune = bloodline.passiveEffects.includes('bio_toxin_immune');
    const tile = nav.getTileAtWorld(player.x, player.z);

    const exposure = 1 - ventilation(ctx.quest);
    if (tile === 'viral' && !immune && exposure > 0) {
      player.viralToxin = Math.min(100, player.viralToxin + 18 * exposure * worldDt);
      if (player.viralToxin >= 100) {
        grantTrauma(player, 'bio_infection', events);
        state.viralDotAccum += worldDt;
        if (state.viralDotAccum >= 1.0) {
          state.viralDotAccum -= 1.0;
          const res = applyDamageToPlayer(ctx, 8, 'mental', { id: 'viral_air', name: '高浓度 T-01 毒雾' }, true);
          if (res.died) playerDied = true;
        }
      }
    } else {
      player.viralToxin = Math.max(0, player.viralToxin - 7 * worldDt);
      state.viralDotAccum = 0;
    }
  }

  // Reading her name ends the procession, including any active candle warning.
  if (ctx.quest.committedRoute === 'alternate' && state.activeRules.includes('red_candle')) {
    state.redCandle.phase = 'calm';
    return { playerDied };
  }

  // 2. Red Candle Rule (Manor)
  if (state.activeRules.includes('red_candle')) {
    const rc = state.redCandle;
    rc.timer -= worldDt;

    if (rc.phase === 'calm' && rc.timer <= 0) {
      rc.phase = 'warning';
      rc.timer = 2.2;
      rc.violatedThisCycle = false;
      events.emit('rule_warning', {
        ruleId: 'red_candle',
        message: '阴风阵起，唢呐铃响——2 秒后红烛熄灭，切勿移动与开火！',
        countdownSec: 2.2,
      });
    } else if (rc.phase === 'warning' && rc.timer <= 0) {
      rc.phase = 'active';
      rc.timer = 4.0;
      events.emit('rule_warning', {
        ruleId: 'red_candle',
        message: '【红烛已暗】屏息静止！严禁移动或攻击！',
        countdownSec: 4.0,
      });
    } else if (rc.phase === 'active') {
      if (player.isMoving && !rc.violatedThisCycle) {
        const res = triggerRedCandleViolation(state, ctx, events);
        if (res.died) playerDied = true;
      }
      if (rc.timer <= 0) {
        const keptStill = !rc.violatedThisCycle;
        if (keptStill) player.sanity = Math.min(player.maxSanity, player.sanity + 12);
        rc.phase = 'calm';
        rc.timer = 24;
        rc.violatedThisCycle = false;
        events.emit('toast', { level: 'info', text: keptStill ? '红烛重燃 · 守约恢复理智' : '红烛重燃，阴风散去。' });
      }
    }
  }

  // 3. Sanity Erosion Rule (Manor)
  if (state.activeRules.includes('sanity_erosion')) {
    const tile = nav.getTileAtWorld(player.x, player.z);
    const sanityMult = hasPassiveItemEffect(player, 'spirit_sanity_guard') ? 0.65 : 1.0;
    if (tile === 'viral' && state.redCandle.phase !== 'active') {
      player.sanity = Math.max(0, player.sanity - 5 * sanityMult * (1 - wardStrength(ctx.quest)) * worldDt);
    }

    if (player.sanity <= 0) {
      grantTrauma(player, 'yin_curse', events);
    }

    if (player.sanity < 30) {
      state.hallucinationTimer -= worldDt;
      if (state.hallucinationTimer <= 0) {
        state.hallucinationTimer = 3.2;
        const ang = ctx.rng() * Math.PI * 2;
        const radius = 4 + ctx.rng() * 5;
        events.emit('sound_ripple', {
          x: player.x + Math.cos(ang) * radius,
          z: player.z + Math.sin(ang) * radius,
          radius: 3.4,
          source: 'hallucination',
          intensity: 0.9,
        });
      }
    }
  }

  // 4. Gale Wind Rule (Zero Express open roof deck)
  if (state.activeRules.includes('gale_wind')) {
    const tile = nav.getTileAtWorld(player.x, player.z);
    if (tile === 'viral' && player.dashTimer <= 0) {
      // Strong rearward headwind pushing toward -X (rear of train)
      const windPushX = -2.4 * worldDt;
      const resolved = nav.resolveCircleCollision(player.x + windPushX, player.z, player.radius);
      player.x = resolved.x;
      player.z = resolved.z;
    }
  }

  return { playerDied };
}

export function checkRedCandleActionViolation(
  state: RuleEngineState,
  ctx: CombatContext,
  events: EventBus
): { playerDied: boolean } {
  if (!state.activeRules.includes('red_candle') || ctx.quest.committedRoute === 'alternate') return { playerDied: false };
  if (state.redCandle.phase !== 'active' || state.redCandle.violatedThisCycle) {
    return { playerDied: false };
  }
  return { playerDied: triggerRedCandleViolation(state, ctx, events).died };
}

function triggerRedCandleViolation(
  state: RuleEngineState,
  ctx: CombatContext,
  events: EventBus
): { died: boolean } {
  state.redCandle.violatedThisCycle = true;
  const player: PlayerState = ctx.player;
  player.sanity = Math.max(0, player.sanity - 20);
  grantTrauma(player, 'yin_curse', events);

  const res = applyDamageToPlayer(ctx, 45, 'occult', { id: 'red_candle', name: '违反红烛规则' }, true);
  events.emit('rule_violation', {
    ruleId: 'red_candle',
    message: res.mitigatedBySubstitute
      ? '违背【红烛规则】，替死纸人替你挡下索命一击！'
      : '违背【红烛规则】！黑暗中厉鬼瞬移重创（基础伤害 45，理智 -20）！',
    mitigatedBySubstitute: res.mitigatedBySubstitute,
  });

  return { died: res.died };
}
