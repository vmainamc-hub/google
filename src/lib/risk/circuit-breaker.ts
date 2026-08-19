/**
 * SENTINEL RISK ENGINE — GLOBAL CIRCUIT BREAKER
 * 
 * Stage: Risk Gate 4 (Account Safety & Emergency Stop Engine)
 * 
 * What it DOES:
 * - Monitors consecutive loss streaks, session drawdown percentage, and sustained market-wide danger.
 * - Enforces mandatory cooldown halts when account safety thresholds are violated.
 * - Pure and deterministic: takes `now` as a parameter with zero hidden side-effect timers.
 * - When tripped, overrides all candidate decisions to HELD_CIRCUIT_BREAKER as top-priority protection.
 * 
 * What it explicitly DOES NOT do:
 * - It does NOT evaluate tick pattern distributions (handled by canonical-digits.ts).
 * - It does NOT calculate position stakes (handled by position-sizing.ts).
 * - It does NOT filter based on correlation group saturation (handled by portfolio-exposure.ts).
 */

import { CircuitBreakerState, SimulatedTrade, OperatorFeedback } from '../../types/sentinel';

export interface CircuitBreakerConfig {
  maxConsecutiveLosses: number;     // e.g., 3 consecutive losses triggers halt
  maxSessionDrawdownPct: number;    // e.g., 8.0% session drawdown triggers halt
  maxSustainedDangerScore: number;  // e.g., 75% sustained global danger triggers halt
  cooldownDurationMs: number;       // Cooldown duration (e.g., 5 minutes = 300,000ms)
}

export const DEFAULT_CIRCUIT_CONFIG: CircuitBreakerConfig = {
  maxConsecutiveLosses: 3,
  maxSessionDrawdownPct: 8.0,
  maxSustainedDangerScore: 75,
  cooldownDurationMs: 300000,
};

export class CircuitBreakerEngine {
  /**
   * Pure evaluation function for global circuit breaker state.
   */
  public static evaluate(
    tradeOutcomes: (SimulatedTrade | OperatorFeedback)[],
    sessionNetPnl: number,
    startingBankroll: number,
    currentGlobalDanger: number,
    priorCooldownUntil: number | null = null,
    now: number = Date.now(),
    config: CircuitBreakerConfig = DEFAULT_CIRCUIT_CONFIG
  ): CircuitBreakerState {
    // 1. Calculate consecutive losses from most recent trades
    let consecutiveLosses = 0;
    for (let i = tradeOutcomes.length - 1; i >= 0; i--) {
      const item = tradeOutcomes[i];
      const isLoss = ('result' in item && item.result === 'LOSS') ||
                     ('outcomeCategory' in item && item.outcomeCategory?.startsWith('LOSS'));
      const isWin = ('result' in item && item.result === 'WIN') ||
                    ('outcomeCategory' in item && item.outcomeCategory?.startsWith('WIN'));

      if (isLoss) {
        consecutiveLosses++;
      } else if (isWin) {
        break; // Streak reset on win
      }
    }

    // 2. Calculate Session Drawdown Percentage
    const baseline = Math.max(10, startingBankroll);
    const sessionDrawdownPct = sessionNetPnl < 0 
      ? parseFloat(((Math.abs(sessionNetPnl) / baseline) * 100).toFixed(2))
      : 0;

    // 3. Check Cooldown Active State
    if (priorCooldownUntil && now < priorCooldownUntil) {
      const secondsLeft = Math.round((priorCooldownUntil - now) / 1000);
      return {
        tripped: true,
        reason: `MANDATORY COOLDOWN ACTIVE (${secondsLeft}s remaining).`,
        consecutiveLosses,
        sessionDrawdownPct,
        sustainedGlobalDanger: currentGlobalDanger,
        cooldownUntil: priorCooldownUntil,
      };
    }

    // 4. Evaluate Trigger Conditions
    let tripped = false;
    let reason: string | null = null;
    let cooldownUntil: number | null = null;

    if (consecutiveLosses >= config.maxConsecutiveLosses) {
      tripped = true;
      cooldownUntil = now + config.cooldownDurationMs;
      reason = `TRIPPED: ${consecutiveLosses} consecutive losses exceeded threshold of ${config.maxConsecutiveLosses}. Entering 5m cooldown.`;
    } else if (sessionDrawdownPct >= config.maxSessionDrawdownPct) {
      tripped = true;
      cooldownUntil = now + config.cooldownDurationMs;
      reason = `TRIPPED: Session drawdown of ${sessionDrawdownPct.toFixed(1)}% exceeded risk threshold of ${config.maxSessionDrawdownPct}%.`;
    } else if (currentGlobalDanger >= config.maxSustainedDangerScore) {
      tripped = true;
      cooldownUntil = now + (config.cooldownDurationMs / 2);
      reason = `TRIPPED: Market-wide danger index at ${currentGlobalDanger}% is hostile. Trading halted.`;
    }

    return {
      tripped,
      reason,
      consecutiveLosses,
      sessionDrawdownPct,
      sustainedGlobalDanger: currentGlobalDanger,
      cooldownUntil,
    };
  }
}
