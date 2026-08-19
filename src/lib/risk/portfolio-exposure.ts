/**
 * SENTINEL RISK ENGINE — PORTFOLIO-LEVEL EXPOSURE CAP
 * 
 * Stage: Risk Gate 3 (Correlation Group & Exposure Engine)
 * 
 * What it DOES:
 * - Maps markets into correlated index families (Standard Volatility, 1s Volatility, Jump).
 * - Aggregates proposed capital exposure per correlation family and across the entire portfolio.
 * - Enforces hard exposure ceilings; when a correlation cluster is saturated, it demotes lower-ranked
 *   candidates to HELD_EXPOSURE_CAP rather than dropping them silently.
 * 
 * What it explicitly DOES NOT do:
 * - It does NOT compute Kelly sizing formulas (handled by position-sizing.ts).
 * - It does NOT evaluate tick stream canonical statistics (handled by canonical-digits.ts).
 * - It does NOT override global circuit breaker events (handled by circuit-breaker.ts).
 */

import { PortfolioExposureReport, OpportunityCandidate } from '../../types/sentinel';

export interface ExposureConfig {
  maxTotalPortfolioExposure: number;      // Maximum dollar exposure across all markets simultaneously (default: $60.00)
  maxPerCorrelationGroupExposure: number; // Maximum dollar exposure within one correlation family (default: $25.00)
  maxPerMarketExposure: number;           // Maximum exposure on a single market (default: $15.00)
}

export const DEFAULT_EXPOSURE_CONFIG: ExposureConfig = {
  maxTotalPortfolioExposure: 60.00,
  maxPerCorrelationGroupExposure: 25.00,
  maxPerMarketExposure: 15.00,
};

export class PortfolioExposureEngine {
  /**
   * Resolves the correlation group family for a given market symbol.
   */
  public static getCorrelationGroup(symbol: string): string {
    if (symbol.startsWith('1HZ')) {
      return 'VOLATILITY_1S';
    }
    if (symbol.startsWith('JD')) {
      return 'JUMP_INDICES';
    }
    if (symbol.startsWith('R_')) {
      return 'VOLATILITY_STANDARD';
    }
    return 'OTHER';
  }

  /**
   * Evaluates proposed candidate exposures against portfolio and correlation cluster limits.
   */
  public static evaluateExposure(
    candidates: OpportunityCandidate[],
    openPositions: { market: string; stake: number }[] = [],
    config: ExposureConfig = DEFAULT_EXPOSURE_CONFIG
  ): {
    report: PortfolioExposureReport;
    clearedCandidates: OpportunityCandidate[];
    heldCandidates: { candidate: OpportunityCandidate; reason: string }[];
  } {
    const groupTally = new Map<string, { total: number; members: string[] }>();
    const marketTally = new Map<string, number>();

    // 1. Ingest currently open active positions
    let currentTotalExposure = 0;
    openPositions.forEach(pos => {
      const group = this.getCorrelationGroup(pos.market);
      const existingGroup = groupTally.get(group) || { total: 0, members: [] };
      existingGroup.total += pos.stake;
      if (!existingGroup.members.includes(pos.market)) {
        existingGroup.members.push(pos.market);
      }
      groupTally.set(group, existingGroup);

      const mTotal = (marketTally.get(pos.market) || 0) + pos.stake;
      marketTally.set(pos.market, mTotal);

      currentTotalExposure += pos.stake;
    });

    const clearedCandidates: OpportunityCandidate[] = [];
    const heldCandidates: { candidate: OpportunityCandidate; reason: string }[] = [];

    // 2. Process candidates in descending rank order
    candidates.forEach(cand => {
      const proposedStake = cand.recommendedStake?.drawdownAdjustedStake || 2.0;
      const group = this.getCorrelationGroup(cand.market);
      const existingGroup = groupTally.get(group) || { total: 0, members: [] };
      const currentMarketExposure = marketTally.get(cand.market) || 0;

      const wouldExceedTotal = (currentTotalExposure + proposedStake) > config.maxTotalPortfolioExposure;
      const wouldExceedGroup = (existingGroup.total + proposedStake) > config.maxPerCorrelationGroupExposure;
      const wouldExceedMarket = (currentMarketExposure + proposedStake) > config.maxPerMarketExposure;

      if (wouldExceedTotal) {
        heldCandidates.push({
          candidate: cand,
          reason: `Total portfolio exposure ceiling reached ($${currentTotalExposure.toFixed(2)} + $${proposedStake.toFixed(2)} > $${config.maxTotalPortfolioExposure.toFixed(2)})`,
        });
      } else if (wouldExceedGroup) {
        heldCandidates.push({
          candidate: cand,
          reason: `Correlation family ${group} saturated ($${existingGroup.total.toFixed(2)} + $${proposedStake.toFixed(2)} > $${config.maxPerCorrelationGroupExposure.toFixed(2)} max)`,
        });
      } else if (wouldExceedMarket) {
        heldCandidates.push({
          candidate: cand,
          reason: `Single market ${cand.market} exposure limit reached ($${currentMarketExposure.toFixed(2)} + $${proposedStake.toFixed(2)} > $${config.maxPerMarketExposure.toFixed(2)})`,
        });
      } else {
        // Allocate and track
        existingGroup.total += proposedStake;
        if (!existingGroup.members.includes(cand.market)) {
          existingGroup.members.push(cand.market);
        }
        groupTally.set(group, existingGroup);
        marketTally.set(cand.market, currentMarketExposure + proposedStake);
        currentTotalExposure += proposedStake;

        clearedCandidates.push(cand);
      }
    });

    // 3. Compile Portfolio Exposure Report
    const byCorrelationGroup = Array.from(groupTally.entries()).map(([group, data]) => ({
      group,
      combinedExposure: parseFloat(data.total.toFixed(2)),
      ceiling: config.maxPerCorrelationGroupExposure,
      breached: data.total >= config.maxPerCorrelationGroupExposure,
      members: data.members,
    }));

    const isBreached = byCorrelationGroup.some(g => g.breached) || currentTotalExposure >= config.maxTotalPortfolioExposure;
    const recommendation = isBreached 
      ? (heldCandidates.length > 0 ? "BLOCK_NEW" : "TRIM") 
      : "OK";

    const detail = `Portfolio exposure at $${currentTotalExposure.toFixed(2)} / $${config.maxTotalPortfolioExposure.toFixed(2)} ceiling across ${byCorrelationGroup.length} active correlation clusters.`;

    return {
      report: {
        totalProposedExposure: parseFloat(currentTotalExposure.toFixed(2)),
        byCorrelationGroup,
        recommendation,
        detail,
      },
      clearedCandidates,
      heldCandidates,
    };
  }
}
