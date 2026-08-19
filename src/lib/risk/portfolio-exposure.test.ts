import { describe, it, expect } from 'vitest';
import { PortfolioExposureEngine } from './portfolio-exposure';
import { OpportunityCandidate } from '../../types/sentinel';

describe('PortfolioExposureEngine', () => {
  it('should identify correlation groups accurately', () => {
    expect(PortfolioExposureEngine.getCorrelationGroup('R_100')).toBe('VOLATILITY_STANDARD');
    expect(PortfolioExposureEngine.getCorrelationGroup('1HZ10V')).toBe('VOLATILITY_1S');
    expect(PortfolioExposureEngine.getCorrelationGroup('JD50')).toBe('JUMP_INDICES');
  });

  it('should hold back candidates when correlation cluster or portfolio ceiling is saturated', () => {
    const mockCandidate = (symbol: string, id: string): OpportunityCandidate => ({
      id,
      market: symbol,
      marketDisplayName: symbol,
      contract: 'UNDER_7',
      direction: 'UNDER',
      barrier: 7,
      opportunityScore: 85,
      confidence: 80,
      absoluteEdge: 3.5,
      relativeEdge: 1.2,
      dangerScore: 20,
      persistenceScore: 85,
      stabilityScore: 90,
      freshnessScore: 90,
      signalState: 'STRONG',
      engineAgreement: 'SUPPORT',
      canonicalState: {} as any,
      losingSide: {} as any,
      selectedEntryDigit: 4,
      entryConfidence: 80,
      entryTrigger: {} as any,
      validityWindowSeconds: 60,
      validUntil: Date.now() + 60000,
      survivalMetrics: {} as any,
      whyNumberOne: [],
      invalidationConditions: [],
      timestamp: Date.now(),
      recommendedStake: {
        baseStake: 10,
        drawdownAdjustedStake: 10,
        kellyFraction: 0.25,
        maxBankrollPct: 5,
        maturityFactor: 1,
        confidenceFactor: 1,
        factors: [],
        summary: '',
      },
    });

    const candidates = [
      mockCandidate('R_100', 'c1'),
      mockCandidate('R_50', 'c2'),
      mockCandidate('R_25', 'c3'), // Total standard volatility = $30 > $25 ceiling
    ];

    const result = PortfolioExposureEngine.evaluateExposure(candidates, [], {
      maxTotalPortfolioExposure: 50.0,
      maxPerCorrelationGroupExposure: 25.0,
      maxPerMarketExposure: 15.0,
    });

    expect(result.clearedCandidates.length).toBe(2);
    expect(result.heldCandidates.length).toBe(1);
    expect(result.heldCandidates[0].reason).toContain('Correlation family VOLATILITY_STANDARD saturated');
  });
});
