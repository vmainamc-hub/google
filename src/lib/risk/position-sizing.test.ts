import { describe, it, expect } from 'vitest';
import { PositionSizingEngine } from './position-sizing';
import { CircuitBreakerState } from '../../types/sentinel';

describe('PositionSizingEngine', () => {
  it('should calculate bounded fractional Kelly stake with attributed factors', () => {
    const report = PositionSizingEngine.calculateBaseStake(
      88,     // Score
      85,     // Confidence
      78.0,   // Win rate %
      1.38,   // Payout multiplier
      150     // Sample size
    );

    expect(report.baseStake).toBeGreaterThanOrEqual(0.50);
    expect(report.baseStake).toBeLessThanOrEqual(50.00); // 5% of $1,000
    expect(report.factors.length).toBeGreaterThanOrEqual(3);
    expect(report.factors.some(f => f.code === 'FRACTIONAL_KELLY')).toBe(true);
  });

  it('should dampen sizing during drawdowns and zero stake when circuit breaker trips', () => {
    const baseReport = PositionSizingEngine.calculateBaseStake(88, 85, 78.0, 1.38, 150);

    const normalBreaker: CircuitBreakerState = {
      tripped: false,
      reason: null,
      consecutiveLosses: 0,
      sessionDrawdownPct: 0,
      sustainedGlobalDanger: 25,
      cooldownUntil: null,
    };
    const normalAdjusted = PositionSizingEngine.applyDrawdownAdjustment(baseReport, normalBreaker);
    expect(normalAdjusted.drawdownAdjustedStake).toBe(baseReport.baseStake);

    const trippedBreaker: CircuitBreakerState = {
      tripped: true,
      reason: '3 consecutive losses',
      consecutiveLosses: 3,
      sessionDrawdownPct: 5.0,
      sustainedGlobalDanger: 30,
      cooldownUntil: Date.now() + 300000,
    };
    const trippedAdjusted = PositionSizingEngine.applyDrawdownAdjustment(baseReport, trippedBreaker);
    expect(trippedAdjusted.drawdownAdjustedStake).toBe(0);
  });
});
