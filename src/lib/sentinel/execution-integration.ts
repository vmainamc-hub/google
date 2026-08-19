import { Digit, ContractType } from '../../types/sentinel';
import { ExecutionSurvivalReport, ExecutionIntegrationReport } from './types';

/**
 * EXECUTION LAYER — Execution Integration Engine (execution-integration.ts)
 * Question: How does Level 2 survival evidence wire into ranking, validity, and alerting?
 * 
 * Rules:
 * - Ranking modifier bounded to ±6 points
 * - Dynamically derives validity window seconds based on deterioration point
 * - Memoised per (market × contract × entry digit × buffer length)
 */
export class ExecutionIntegrationEngine {
  private memoCache: Map<string, ExecutionIntegrationReport> = new Map();

  public integrate(
    market: string,
    contract: ContractType,
    entryDigit: Digit,
    bufferLength: number,
    survival: ExecutionSurvivalReport
  ): ExecutionIntegrationReport {
    const memoKey = `${market}::${contract}::${entryDigit}::${bufferLength}`;
    const cached = this.memoCache.get(memoKey);
    if (cached) return cached;

    // Survival Ranking Modifier: bounded ±6 points
    let survivalRankingModifier = 0;
    if (survival.survivalLabel === 'STRONG') {
      survivalRankingModifier = Math.min(6, Math.round((survival.run1WinRate - 50) * 0.25));
    } else if (survival.survivalLabel === 'FRAGILE') {
      survivalRankingModifier = Math.max(-6, -Math.round((60 - survival.run1WinRate) * 0.3));
    }

    // Validity Window Seconds
    let validityWindowSeconds = 90;
    if (survival.deteriorationPoint === 1) validityWindowSeconds = 45;
    else if (survival.deteriorationPoint === 2) validityWindowSeconds = 75;
    else validityWindowSeconds = 120;

    // Alert Priority
    let alertPriority: 'HIGH' | 'STANDARD' | 'SUPPRESSED' = 'STANDARD';
    if (survival.survivalLabel === 'STRONG' && survival.run1WinRate >= 70) {
      alertPriority = 'HIGH';
    } else if (survival.survivalLabel === 'FRAGILE') {
      alertPriority = 'SUPPRESSED';
    }

    const report: ExecutionIntegrationReport = {
      survivalRankingModifier,
      validityWindowSeconds,
      alertPriority,
      memoKey,
    };

    this.memoCache.set(memoKey, report);
    return report;
  }
}

export const executionIntegration = new ExecutionIntegrationEngine();
