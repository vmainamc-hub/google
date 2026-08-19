/**
 * SENTINEL RISK ENGINE — MULTIPLE-COMPARISON CORRECTION (SIGNIFICANCE GUARD)
 * 
 * Stage: Risk Gate 1 (Statistical Significance Guard)
 * 
 * What it DOES:
 * - Controls False Discovery Rate (FDR) using the Benjamini–Hochberg procedure across all active combination cells.
 * - Enforces a hard Minimum Effect Size (MES) floor so high sample counts cannot validate negligible edge.
 * - Produces an attributed SignificanceAssessment indicating whether the statistical evidence survives multiple comparisons.
 * 
 * What it explicitly DOES NOT do:
 * - It does NOT calculate position sizing or bankroll allocation (handled by position-sizing.ts).
 * - It does NOT track correlation groups or portfolio exposure (handled by portfolio-exposure.ts).
 * - It does NOT evaluate account drawdown or circuit breakers (handled by circuit-breaker.ts).
 */

import { SignificanceAssessment, SetupFactor } from '../../types/sentinel';

export interface ComboEvidence {
  comboKey: string;
  pVal: number;
  rawWilsonLower: number;
  measuredEdge: number;
  sampleSize: number;
}

export interface SignificanceGuardConfig {
  fdrAlpha: number;             // Standard Benjamini-Hochberg alpha (default: 0.05)
  minEffectSizeFloorPct: number;// Minimum edge % above theoretical to clear (default: 1.5%)
  minSampleThreshold: number;   // Minimum observations required for testing (default: 15)
}

export const DEFAULT_SIGNIFICANCE_CONFIG: SignificanceGuardConfig = {
  fdrAlpha: 0.05,
  minEffectSizeFloorPct: 1.5,
  minSampleThreshold: 15,
};

export class SignificanceGuardEngine {
  /**
   * Evaluates multiple-testing correction across an array of active candidate combinations.
   */
  public static evaluateAll(
    combos: ComboEvidence[],
    config: SignificanceGuardConfig = DEFAULT_SIGNIFICANCE_CONFIG
  ): Map<string, SignificanceAssessment> {
    const results = new Map<string, SignificanceAssessment>();
    const totalComparisons = Math.max(1, combos.length);

    if (combos.length === 0) {
      return results;
    }

    // Sort combinations by p-value ascending for Benjamini-Hochberg ranking
    const sorted = [...combos].sort((a, b) => a.pVal - b.pVal);

    // Calculate critical values (k / m) * alpha
    sorted.forEach((item, index) => {
      const rank = index + 1; // 1-based rank
      const fdrThreshold = (rank / totalComparisons) * config.fdrAlpha;
      const passesFdr = item.pVal <= fdrThreshold;
      const passesEffectSize = item.measuredEdge >= config.minEffectSizeFloorPct;
      const passesSample = item.sampleSize >= config.minSampleThreshold;

      const passesCorrection = passesFdr && passesEffectSize && passesSample;

      let detail = '';
      if (!passesSample) {
        detail = `Insufficient sample (${item.sampleSize} < ${config.minSampleThreshold} req)`;
      } else if (!passesEffectSize) {
        detail = `Effect size too low (+${item.measuredEdge.toFixed(1)}% < +${config.minEffectSizeFloorPct}% floor)`;
      } else if (!passesFdr) {
        detail = `Fails BH-FDR correction (p=${item.pVal.toFixed(4)} > crit=${fdrThreshold.toFixed(4)} at rank ${rank}/${totalComparisons})`;
      } else {
        detail = `Passed BH-FDR (p=${item.pVal.toFixed(4)} <= crit=${fdrThreshold.toFixed(4)}) & MES (+${item.measuredEdge.toFixed(1)}% >= +${config.minEffectSizeFloorPct}%)`;
      }

      results.set(item.comboKey, {
        comboKey: item.comboKey,
        rawWilsonLower: parseFloat(item.rawWilsonLower.toFixed(3)),
        fdrAdjustedThreshold: parseFloat(fdrThreshold.toFixed(4)),
        passesCorrection,
        activeComparisons: totalComparisons,
        detail,
      });
    });

    return results;
  }

  /**
   * Helper to evaluate a single candidate against a background comparison set
   */
  public static evaluateCandidate(
    candidateKey: string,
    rawWilsonLower: number,
    measuredEdge: number,
    sampleSize: number,
    peerCombos: ComboEvidence[],
    config: SignificanceGuardConfig = DEFAULT_SIGNIFICANCE_CONFIG
  ): SignificanceAssessment {
    // Approximate one-tailed z-score p-value from measured edge and sample size
    const stdErr = Math.max(0.01, Math.sqrt(0.25 / Math.max(1, sampleSize)));
    const zScore = (measuredEdge / 100) / stdErr;
    const pVal = Math.max(0.0001, Math.min(0.9999, 1 - this.normalCdf(zScore)));

    const allCombos = [
      ...peerCombos.filter(c => c.comboKey !== candidateKey),
      { comboKey: candidateKey, pVal, rawWilsonLower, measuredEdge, sampleSize }
    ];

    const evaluations = this.evaluateAll(allCombos, config);
    return evaluations.get(candidateKey) || {
      comboKey: candidateKey,
      rawWilsonLower,
      fdrAdjustedThreshold: config.fdrAlpha,
      passesCorrection: measuredEdge >= config.minEffectSizeFloorPct && sampleSize >= config.minSampleThreshold,
      activeComparisons: allCombos.length,
      detail: 'Evaluated as isolated candidate.',
    };
  }

  private static normalCdf(x: number): number {
    // Standard normal cumulative distribution function approximation
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989423 * Math.exp(-x * x / 2);
    const prob = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - prob : prob;
  }
}
