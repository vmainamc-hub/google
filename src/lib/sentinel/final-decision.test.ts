import { describe, it, expect } from 'vitest';
import { FinalDecisionEngine } from './final-decision';
import { OpportunityCandidate, CircuitBreakerState } from '../../types/sentinel';

describe('FinalDecisionEngine (Stage 4)', () => {
  const baseCandidate: OpportunityCandidate = {
    id: 'R_100_UNDER_7',
    market: 'R_100',
    marketDisplayName: 'Volatility 100 Index',
    contract: 'UNDER_7',
    direction: 'UNDER',
    barrier: 7,
    opportunityScore: 88,
    confidence: 85,
    absoluteEdge: 4.2,
    relativeEdge: 2.1,
    dangerScore: 18,
    persistenceScore: 90,
    stabilityScore: 92,
    freshnessScore: 90,
    signalState: 'STRONG',
    engineAgreement: 'SUPPORT',
    canonicalState: { totalTicks: 1000 } as any,
    losingSide: { aggregateLosingScore: 15, losingDigits: [7, 8, 9] } as any,
    selectedEntryDigit: 4,
    entryConfidence: 85,
    entryTrigger: { wilsonLowerBound: 76, preferredTouch: 'FIRST_TOUCH' } as any,
    validityWindowSeconds: 60,
    validUntil: Date.now() + 60000,
    survivalMetrics: { run1WinRate: 84, continuationRate: 80, deteriorationPoint: 3 } as any,
    whyNumberOne: ['High empirical edge'],
    invalidationConditions: ['Losing digit spike'],
    timestamp: Date.now(),
  };

  it('should preserve Stage 3 verdict and approve CLEARED candidate under safe risk conditions', () => {
    const breaker: CircuitBreakerState = {
      tripped: false,
      reason: null,
      consecutiveLosses: 0,
      sessionDrawdownPct: 0,
      sustainedGlobalDanger: 20,
      cooldownUntil: null,
    };

    const { ranked } = FinalDecisionEngine.evaluateStage4([baseCandidate], breaker, []);
    expect(ranked.length).toBe(1);
    expect(ranked[0].finalDecision?.stage3Verdict).toBe('CLEARED');
    expect(ranked[0].finalDecision?.verdict).toBe('CLEARED');
    expect(ranked[0].finalDecision?.recommendedStake?.drawdownAdjustedStake).toBeGreaterThan(0);
  });

  it('should override final verdict to HELD_CIRCUIT_BREAKER when breaker is tripped', () => {
    const trippedBreaker: CircuitBreakerState = {
      tripped: true,
      reason: 'Emergency drawdown stop',
      consecutiveLosses: 3,
      sessionDrawdownPct: 10.0,
      sustainedGlobalDanger: 40,
      cooldownUntil: Date.now() + 300000,
    };

    const { ranked } = FinalDecisionEngine.evaluateStage4([baseCandidate], trippedBreaker, []);
    expect(ranked.length).toBe(1);
    expect(ranked[0].finalDecision?.stage3Verdict).toBe('CLEARED'); // Untouched
    expect(ranked[0].finalDecision?.verdict).toBe('HELD_CIRCUIT_BREAKER');
    expect(ranked[0].finalDecision?.recommendedStake?.drawdownAdjustedStake).toBe(0);
  });
});
