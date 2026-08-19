/**
 * SENTINEL RISK ENGINE — POSITION SIZING & DRAWDOWN ADJUSTMENT
 * 
 * Stage: Risk Gate 2 (Capital Allocation & Sizing Engine)
 * 
 * What it DOES:
 * - Computes mathematically sound fractional-Kelly stake allocations bounded by bankroll limits.
 * - Scales stake by sample maturity and confidence floors to prevent over-betting on early evidence.
 * - Applies pure multiplicative drawdown adjustments based on current circuit breaker and loss streak states.
 * - Outputs a fully attributed PositionSizeReport with clear mathematical line items.
 * 
 * What it explicitly DOES NOT do:
 * - It does NOT grant entry clearance (handled by Stage 3).
 * - It does NOT calculate multiple-testing FDR (handled by significance-guard.ts).
 * - It does NOT enforce correlation group ceilings (handled by portfolio-exposure.ts).
 */

import { PositionSizeReport, SetupFactor, CircuitBreakerState } from '../../types/sentinel';

export interface SizingConfig {
  bankroll: number;              // Current trading bankroll (e.g., $1,000)
  kellyFraction: number;         // Fraction of full Kelly (e.g., 0.25 for quarter-Kelly)
  maxBankrollPctPerTrade: number;// Hard ceiling per trade as % of bankroll (e.g., 5.0%)
  minStake: number;              // Minimum platform stake (e.g., $0.50)
  confidenceFloor: number;       // Confidence below which sizing collapses to min stake (e.g., 50%)
  maturitySampleTarget: number;  // Sample count to reach full maturity 1.0 (e.g., 100 observations)
  drawdownFloorFactor: number;   // Minimum sizing multiplier during drawdown (default: 0.20)
}

export const DEFAULT_SIZING_CONFIG: SizingConfig = {
  bankroll: 1000,
  kellyFraction: 0.25,
  maxBankrollPctPerTrade: 1.5, // 1.5% of $1,000 = $15.00 max per single trade
  minStake: 0.50,
  confidenceFloor: 50,
  maturitySampleTarget: 80,
  drawdownFloorFactor: 0.20,
};

export class PositionSizingEngine {
  /**
   * Calculates mathematically attributed base position sizing.
   */
  public static calculateBaseStake(
    score: number,
    confidence: number,
    empiricalWinRatePct: number,
    payoutMultiplier: number,
    sampleSize: number,
    config: SizingConfig = DEFAULT_SIZING_CONFIG
  ): PositionSizeReport {
    const factors: SetupFactor[] = [];

    // 1. Empirical Win Probability & Odds
    const p = Math.max(0.01, Math.min(0.99, empiricalWinRatePct / 100));
    const q = 1 - p;
    const b = Math.max(0.1, payoutMultiplier - 1.0); // Net odds received on win

    // Full Kelly = (b*p - q) / b
    const rawKelly = (b * p - q) / b;
    const boundedRawKelly = Math.max(0, Math.min(0.50, rawKelly));

    // Fractional Kelly
    const fractionalKelly = boundedRawKelly * config.kellyFraction;
    factors.push({
      code: 'FRACTIONAL_KELLY',
      label: 'Fractional Kelly Criterion',
      points: parseFloat((fractionalKelly * 100).toFixed(2)),
      measuredValue: `p=${(p * 100).toFixed(1)}%, b=${b.toFixed(2)}, Kelly=${(rawKelly * 100).toFixed(1)}%`,
      detail: `Quarter-Kelly (${config.kellyFraction}x) yielded ${(fractionalKelly * 100).toFixed(2)}% target allocation.`,
    });

    // 2. Confidence Scaling Factor
    let confidenceFactor = 1.0;
    if (confidence < config.confidenceFloor) {
      confidenceFactor = Math.max(0.1, confidence / config.confidenceFloor);
    } else {
      confidenceFactor = Math.min(1.2, 0.8 + ((confidence - config.confidenceFloor) / 50) * 0.4);
    }
    factors.push({
      code: 'CONFIDENCE_SCALING',
      label: 'Signal Confidence Multiplier',
      points: parseFloat(confidenceFactor.toFixed(2)),
      measuredValue: `${confidence}% confidence`,
      detail: `Scaled by ${confidenceFactor.toFixed(2)}x against ${config.confidenceFloor}% baseline.`,
    });

    // 3. Sample Maturity Scaling Factor
    const maturityFactor = Math.max(0.25, Math.min(1.0, Math.sqrt(sampleSize / config.maturitySampleTarget)));
    factors.push({
      code: 'SAMPLE_MATURITY',
      label: 'Sample Maturity Weight',
      points: parseFloat(maturityFactor.toFixed(2)),
      measuredValue: `${sampleSize} ticks / ${config.maturitySampleTarget} target`,
      detail: `Statistical maturity reached ${(maturityFactor * 100).toFixed(1)}% of full weight.`,
    });

    // 4. Compute Raw Dollar Stake
    let targetPct = fractionalKelly * confidenceFactor * maturityFactor * 100;
    targetPct = Math.max(0.1, Math.min(config.maxBankrollPctPerTrade, targetPct));

    let rawStake = (config.bankroll * targetPct) / 100;
    rawStake = Math.max(config.minStake, parseFloat(rawStake.toFixed(2)));

    const summary = `Proposed base stake of $${rawStake.toFixed(2)} (${targetPct.toFixed(2)}% bankroll) calculated via ${config.kellyFraction}x Kelly.`;

    return {
      baseStake: rawStake,
      drawdownAdjustedStake: rawStake,
      kellyFraction: config.kellyFraction,
      maxBankrollPct: config.maxBankrollPctPerTrade,
      maturityFactor: parseFloat(maturityFactor.toFixed(2)),
      confidenceFactor: parseFloat(confidenceFactor.toFixed(2)),
      factors,
      summary,
    };
  }

  /**
   * Drawdown-aware sizing adjustment:
   * Multiplies base stake by a drawdown dampening factor derived from CircuitBreakerState.
   */
  public static applyDrawdownAdjustment(
    baseReport: PositionSizeReport,
    circuitBreaker: CircuitBreakerState,
    config: SizingConfig = DEFAULT_SIZING_CONFIG
  ): PositionSizeReport {
    if (circuitBreaker.tripped) {
      return {
        ...baseReport,
        drawdownAdjustedStake: 0,
        summary: `STAKE ZEROED: Global circuit breaker is tripped (${circuitBreaker.reason || 'Active Protection'}).`,
      };
    }

    let multiplier = 1.0;

    // 1. Loss Streak Dampening (10% reduction per loss after 2 consecutive losses)
    if (circuitBreaker.consecutiveLosses >= 2) {
      const lossDampener = Math.max(0.4, 1.0 - (circuitBreaker.consecutiveLosses - 1) * 0.15);
      multiplier *= lossDampener;
    }

    // 2. Session Drawdown Dampening
    if (circuitBreaker.sessionDrawdownPct > 3.0) {
      const ddDampener = Math.max(0.3, 1.0 - (circuitBreaker.sessionDrawdownPct / 20));
      multiplier *= ddDampener;
    }

    // 3. Elevated Global Danger Dampening
    if (circuitBreaker.sustainedGlobalDanger > 50) {
      const dangerDampener = Math.max(0.5, 1.0 - ((circuitBreaker.sustainedGlobalDanger - 50) / 100));
      multiplier *= dangerDampener;
    }

    // Bounded clamp between floor factor and 1.0
    const clampedMultiplier = Math.max(config.drawdownFloorFactor, Math.min(1.0, multiplier));
    const adjustedStake = Math.max(
      config.minStake,
      parseFloat((baseReport.baseStake * clampedMultiplier).toFixed(2))
    );

    const updatedFactors = [
      ...baseReport.factors,
      {
        code: 'DRAWDOWN_ADJUSTMENT',
        label: 'Session Drawdown Multiplier',
        points: parseFloat(clampedMultiplier.toFixed(2)),
        measuredValue: `Streak=${circuitBreaker.consecutiveLosses}L, DD=${circuitBreaker.sessionDrawdownPct.toFixed(1)}%, Danger=${circuitBreaker.sustainedGlobalDanger}%`,
        detail: clampedMultiplier < 1.0 
          ? `Stake dampened to ${(clampedMultiplier * 100).toFixed(0)}% of base ($${adjustedStake}) due to elevated session risk.`
          : `Full sizing approved (100%).`,
      }
    ];

    return {
      ...baseReport,
      drawdownAdjustedStake: adjustedStake,
      factors: updatedFactors,
      summary: `${baseReport.summary} Sizing adjusted to $${adjustedStake.toFixed(2)} with ${(clampedMultiplier * 100).toFixed(0)}% risk multiplier.`,
    };
  }
}
