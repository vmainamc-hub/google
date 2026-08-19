import { ScanMemoryDerivation } from './types';

interface ScanSnapshot {
  scanEpoch: number;
  topMarket: string;
  topContract: string;
  topScore: number;
  topEntryDigit: number | null;
}

/**
 * SECONDARY DIMENSION — Rolling Scan Memory Engine (scan-memory.ts)
 * Question: How persistent and stable has this opportunity been across repeated scans?
 * 
 * Rules:
 * - Bounded memory: Strictly rolling 10 scans (never unbounded).
 * - Distinguishes NORMAL-UPDATE from MATERIAL-CHANGE.
 * - Tracks Dominance Duration & Enforces Entropy-Driven Saturation Decay:
 *   No single market can hold #1 indefinitely. If a market dominates for >5-10 minutes,
 *   its edge experiences natural entropy decay, allowing fresh setups to rotate in.
 */
export class ScanMemoryEngine {
  private history: ScanSnapshot[] = [];
  private maxScans: number = 10;
  private currentTopMarket: string = '';
  private currentTopContract: string = '';
  private dominanceStartEpoch: number = Date.now();

  public recordScan(
    topMarket: string,
    topContract: string,
    topScore: number,
    topEntryDigit: number | null
  ): ScanMemoryDerivation {
    const now = Date.now();

    // Check if #1 leader changed
    if (topMarket !== this.currentTopMarket || topContract !== this.currentTopContract) {
      this.currentTopMarket = topMarket;
      this.currentTopContract = topContract;
      this.dominanceStartEpoch = now;
    }

    const current: ScanSnapshot = {
      scanEpoch: now,
      topMarket,
      topContract,
      topScore,
      topEntryDigit,
    };

    this.history.push(current);
    if (this.history.length > this.maxScans) {
      this.history.shift();
    }

    return this.derive(topMarket, topContract, topScore, topEntryDigit);
  }

  public derive(
    currentMarket: string,
    currentContract: string,
    currentScore: number,
    currentEntryDigit: number | null
  ): ScanMemoryDerivation {
    const now = Date.now();
    const isCurrentTop = currentMarket === this.currentTopMarket && currentContract === this.currentTopContract;
    const dominanceDurationSeconds = isCurrentTop 
      ? Math.max(0, Math.floor((now - this.dominanceStartEpoch) / 1000))
      : 0;

    // Classify Freshness & Stagnation Penalty
    let freshnessStatus: 'FRESH' | 'MATURING' | 'SATURATED' | 'STAGNANT_DECAYING' = 'FRESH';
    let stagnationPenalty = 0;
    let detail = '';

    if (dominanceDurationSeconds < 180) { // < 3 mins
      freshnessStatus = 'FRESH';
      stagnationPenalty = 0;
      detail = `Active edge is fresh (${dominanceDurationSeconds}s active). Momentum is in optimal execution window.`;
    } else if (dominanceDurationSeconds < 480) { // 3 - 8 mins
      freshnessStatus = 'MATURING';
      stagnationPenalty = 3;
      detail = `Edge has matured (${Math.floor(dominanceDurationSeconds / 60)}m active). Slight entropy discount applied (-3 pts).`;
    } else if (dominanceDurationSeconds < 900) { // 8 - 15 mins
      freshnessStatus = 'SATURATED';
      stagnationPenalty = 8;
      detail = `Edge is saturating (${Math.floor(dominanceDurationSeconds / 60)}m active). Mean reversion pressure discounts score (-8 pts).`;
    } else { // > 15 mins
      freshnessStatus = 'STAGNANT_DECAYING';
      // Scale penalty up to 20 pts based on excessive duration
      const extraMins = Math.floor((dominanceDurationSeconds - 900) / 60);
      stagnationPenalty = Math.min(25, 12 + extraMins);
      detail = `Prolonged dominance (${Math.floor(dominanceDurationSeconds / 60)}m). Alpha edge decayed via entropy dissipation (-${stagnationPenalty} pts).`;
    }

    if (this.history.length === 0) {
      return {
        persistenceScore: 100,
        edgeStabilityScore: 100,
        marketRotationFrequency: 0,
        updateType: 'NORMAL_UPDATE',
        scansTracked: 1,
        dominanceDurationSeconds,
        freshnessStatus,
        stagnationPenalty,
        detail,
      };
    }

    // 1. Persistence Score (% of scans where this market/contract remained in top rank)
    let occurrences = 0;
    let scoreVarianceSum = 0;
    let rotations = 0;

    for (let i = 0; i < this.history.length; i++) {
      const snap = this.history[i];
      if (snap.topMarket === currentMarket && snap.topContract === currentContract) {
        occurrences++;
      }
      scoreVarianceSum += Math.abs(snap.topScore - currentScore);

      if (i > 0 && this.history[i].topMarket !== this.history[i - 1].topMarket) {
        rotations++;
      }
    }

    const persistenceScore = Math.round((occurrences / this.history.length) * 100);
    const avgScoreDelta = scoreVarianceSum / this.history.length;
    const edgeStabilityScore = Math.max(0, Math.min(100, Math.round(100 - (avgScoreDelta * 5))));

    // 2. Material Change Check
    const prev = this.history.length >= 2 ? this.history[this.history.length - 2] : null;
    let updateType: 'NORMAL_UPDATE' | 'MATERIAL_CHANGE' = 'NORMAL_UPDATE';

    if (prev) {
      const marketChanged = prev.topMarket !== currentMarket;
      const contractChanged = prev.topContract !== currentContract;
      const scoreJump = Math.abs(prev.topScore - currentScore) >= 12;
      const digitChanged = prev.topEntryDigit !== currentEntryDigit;

      if (marketChanged || contractChanged || scoreJump || digitChanged) {
        updateType = 'MATERIAL_CHANGE';
      }
    }

    return {
      persistenceScore,
      edgeStabilityScore,
      marketRotationFrequency: rotations,
      updateType,
      scansTracked: this.history.length,
      dominanceDurationSeconds,
      freshnessStatus,
      stagnationPenalty,
      detail,
    };
  }

  public clear(): void {
    this.history = [];
    this.currentTopMarket = '';
    this.currentTopContract = '';
    this.dominanceStartEpoch = Date.now();
  }
}

export const scanMemory = new ScanMemoryEngine();
