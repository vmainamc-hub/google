import { describe, it, expect } from 'vitest';
import { CircuitBreakerEngine } from './circuit-breaker';
import { SimulatedTrade } from '../../types/sentinel';

describe('CircuitBreakerEngine', () => {
  it('should trip when consecutive losses hit the threshold', () => {
    const mockLoss: SimulatedTrade = {
      id: '1', clientKey: 'k', market: 'R_100', contract: 'UNDER_7',
      entryEpoch: 1, entryDigit: 4, exitEpoch: 2, exitDigit: 8,
      result: 'LOSS', stake: 2, payout: 0, pnl: -2, touchClass: 'FIRST_TOUCH',
      signalScoreAtEntry: 85, losingPressureAtEntry: 'NORMAL', entryTriggerState: 'ARMED',
    };

    const trades = [mockLoss, mockLoss, mockLoss]; // 3 consecutive losses
    const state = CircuitBreakerEngine.evaluate(trades, -6, 1000, 30);

    expect(state.tripped).toBe(true);
    expect(state.consecutiveLosses).toBe(3);
    expect(state.reason).toContain('3 consecutive losses');
  });

  it('should trip when session drawdown exceeds the percentage limit', () => {
    const trades: SimulatedTrade[] = [];
    const state = CircuitBreakerEngine.evaluate(trades, -90, 1000, 30); // 9% drawdown > 8% limit

    expect(state.tripped).toBe(true);
    expect(state.sessionDrawdownPct).toBe(9.0);
    expect(state.reason).toContain('Session drawdown');
  });
});
