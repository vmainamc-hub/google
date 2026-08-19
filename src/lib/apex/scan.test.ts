import { describe, it, expect, beforeEach } from 'vitest';
import {
  rankOpportunities,
  resetLeaderLockState,
  ApexCandidate,
} from './scan';

describe('Apex Scan — rankOpportunities & Leader Lock Integration', () => {
  beforeEach(() => {
    resetLeaderLockState();
  });

  const candA: ApexCandidate = {
    key: '1HZ10V_OVER_2',
    score: 80,
    blocked: false,
    changeClass: 'NORMAL UPDATE',
  };

  const candB: ApexCandidate = {
    key: 'R_100_UNDER_7',
    score: 84, // +4 over A (< 8 hysteresis)
    blocked: false,
    changeClass: 'NORMAL UPDATE',
  };

  const candBlocked: ApexCandidate = {
    key: 'JD25_UNDER_8',
    score: 20,
    blocked: true,
    changeClass: 'NORMAL UPDATE',
  };

  it('correctly separates non-blocked into ranked and blocked into rejected without altering candidate scores', () => {
    const result = rankOpportunities([candA, candBlocked]);
    expect(result.ranked.length).toBe(1);
    expect(result.ranked[0].key).toBe('1HZ10V_OVER_2');
    expect(result.rejected.length).toBe(1);
    expect(result.rejected[0].key).toBe('JD25_UNDER_8');
    expect(result.leaderLock.displayedKey).toBe('1HZ10V_OVER_2');
  });

  it('holds leader on subsequent scan cycles within minHoldMs despite a score challenger', () => {
    const start = 1_000_000;
    // Cycle 1: candA is #1
    const res1 = rankOpportunities([candA], undefined, start);
    expect(res1.leaderLock.displayedKey).toBe('1HZ10V_OVER_2');
    expect(res1.leaderLock.locked).toBe(false);

    // Cycle 2: 30s later, candB is now #1 by raw score (84 vs 80)
    const res2 = rankOpportunities([candB, candA], undefined, start + 30_000);
    // Natural sort order must stay true to raw scores
    expect(res2.ranked[0].key).toBe('R_100_UNDER_7');
    // But leaderLock display layer holds candA
    expect(res2.leaderLock.displayedKey).toBe('1HZ10V_OVER_2');
    expect(res2.leaderLock.locked).toBe(true);
    expect(res2.leaderLock.holdRemainingMs).toBe(30_000);
  });

  it('manual scan (forceFresh=true) immediately presents the best opportunity at that moment and starts fresh 1m lock', () => {
    const start = 1_000_000;
    // Cycle 1: 10 1s (candA) is locked as #1
    rankOpportunities([candA], undefined, start);

    // 20s later: 25 Index (candB) is scoring better (84 vs 80)
    // Operator presses manual scan (forceFresh=true)
    const resManual = rankOpportunities([candB, candA], undefined, start + 20_000, true);

    // Manual scan must immediately present the best scoring market (candB / R_100_UNDER_7)
    expect(resManual.leaderLock.displayedKey).toBe('R_100_UNDER_7');
    expect(resManual.leaderLock.locked).toBe(false);
    expect(resManual.leaderLock.holdRemainingMs).toBe(60_000);
  });
});
