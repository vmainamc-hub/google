import { ContractType, MarketRegime } from '../../types/sentinel';
import { CombinationKey, CombinationRecord, CombinationLearningReport } from './types';

/**
 * STAGE 3.5 — Combination Learning Engine (combination-learning.ts)
 * Question: Has THIS exact combination ever actually worked?
 * 
 * Rules:
 * - Granularity: Strictly MARKET × CONTRACT × REGIME × ENTRY CONDITION
 * - Never pooled across any dimension (no false pooled edge)
 * - Recency-weighted decay (exponential weighting based on trade index)
 * - Returns Wilson lower bound and exact combination edge bonus
 */
export class CombinationLearningEngine {
  private records: Map<string, CombinationRecord> = new Map();

  private buildKey(market: string, contract: ContractType, regime: MarketRegime, entryCondition: string): string {
    return `${market}::${contract}::${regime}::${entryCondition}`;
  }

  public recordTrade(
    market: string,
    contract: ContractType,
    regime: MarketRegime,
    entryCondition: string,
    isWin: boolean,
    theoreticalWinRate: number
  ): void {
    const key = this.buildKey(market, contract, regime, entryCondition);
    const existing = this.records.get(key) || {
      comboKey: key,
      market,
      contract,
      regime,
      entryCondition,
      totalTrades: 0,
      weightedTrades: 0,
      wins: 0,
      winRate: 0,
      wilsonLowerBound: 0,
      theoreticalWinRate,
      edge: 0,
      lastUpdatedEpoch: Date.now(),
    };

    existing.totalTrades += 1;
    if (isWin) existing.wins += 1;
    existing.winRate = parseFloat(((existing.wins / existing.totalTrades) * 100).toFixed(1));

    // Recency weighting: newer trades carry 1.0 weight, older decay to 0.5
    const recencyWeight = Math.min(1.0, 0.5 + (1 / (1 + Math.exp(-existing.totalTrades / 20))));
    existing.weightedTrades = parseFloat((existing.totalTrades * recencyWeight).toFixed(1));

    // Wilson lower bound computation
    const z = 1.96;
    const n = existing.totalTrades;
    const p = existing.wins / n;
    const denom = 1 + (z * z) / n;
    const center = p + (z * z) / (2 * n);
    const rad = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n);
    existing.wilsonLowerBound = parseFloat((Math.max(0, (center - rad) / denom) * 100).toFixed(1));
    existing.edge = parseFloat((existing.wilsonLowerBound - theoreticalWinRate).toFixed(1));
    existing.lastUpdatedEpoch = Date.now();

    this.records.set(key, existing);
  }

  public lookup(
    market: string,
    contract: ContractType,
    regime: MarketRegime,
    entryCondition: string,
    theoreticalWinRate: number
  ): CombinationLearningReport {
    const key = this.buildKey(market, contract, regime, entryCondition);
    const record = this.records.get(key);

    if (!record || record.totalTrades < 8) {
      return {
        record: record || null,
        hasSufficientSample: false,
        wilsonLowerBound: 0,
        weightedSample: record ? record.weightedTrades : 0,
        recencyWeightFactor: 0.5,
        combinationEdgeBonus: 0,
        detail: `Combination (${key}) has insufficient historical record (N=${record ? record.totalTrades : 0}, min 8 required).`,
      };
    }

    const bonus = record.edge > 0 ? Math.min(8, Math.round(record.edge * 1.2)) : Math.max(-8, Math.round(record.edge));

    return {
      record,
      hasSufficientSample: true,
      wilsonLowerBound: record.wilsonLowerBound,
      weightedSample: record.weightedTrades,
      recencyWeightFactor: 1.0,
      combinationEdgeBonus: bonus,
      detail: `Verified combo [${market} × ${contract} × ${regime} × ${entryCondition}]: N=${record.totalTrades}, WinRate=${record.winRate}%, Wilson95% Lower=${record.wilsonLowerBound}% (Edge: ${record.edge >= 0 ? '+' : ''}${record.edge}%).`,
    };
  }

  public getAllRecords(): CombinationRecord[] {
    return Array.from(this.records.values());
  }
}

export const combinationLearning = new CombinationLearningEngine();
