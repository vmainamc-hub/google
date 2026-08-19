import { describe, it, expect } from 'vitest';
import {
  resolveLeaderLock,
  DEFAULT_LEADER_LOCK_CONFIG,
  LeaderLockConfig,
  LeaderLockState,
  LeaderLockCandidateInput,
} from './leader-lock';

describe('Apex Sentinel — Leader Lock Engine', () => {
  const config: LeaderLockConfig = {
    minHoldMs: 60_000, // 1 minute (60 seconds)
    hysteresis: 8,     // 8 points
  };

  const candidateA: LeaderLockCandidateInput = {
    key: '1HZ25V_OVER_2',
    score: 82,
    blocked: false,
    changeClass: 'NORMAL UPDATE',
  };

  const candidateB: LeaderLockCandidateInput = {
    key: 'R_50_UNDER_7',
    score: 85, // +3 over candidateA (below 8 hysteresis)
    blocked: false,
    changeClass: 'NORMAL UPDATE',
  };

  const candidateC: LeaderLockCandidateInput = {
    key: 'JD10_OVER_2',
    score: 92, // +10 over candidateA (exceeds 8 hysteresis)
    blocked: false,
    changeClass: 'NORMAL UPDATE',
  };

  it('1. First-ever cycle (no previous state) adopts #1 immediately with locked: false', () => {
    const now = 1_000_000;
    const ranked: LeaderLockCandidateInput[] = [candidateA, candidateB];

    const { result, nextState } = resolveLeaderLock(ranked, null, config, now);

    expect(result.displayedKey).toBe('1HZ25V_OVER_2');
    expect(result.locked).toBe(false);
    expect(result.holdRemainingMs).toBe(60_000);
    expect(nextState.lockedKey).toBe('1HZ25V_OVER_2');
    expect(nextState.lockedAt).toBe(now);
  });

  it('2. Incumbent held during minHoldMs even when a higher-scoring challenger appears', () => {
    const startEpoch = 1_000_000;
    const prevState: LeaderLockState = {
      lockedKey: '1HZ25V_OVER_2',
      lockedAt: startEpoch,
    };

    // 20 seconds into the 60s hold window: Candidate C appears with score 92 vs 82 (+10)
    const now = startEpoch + 20_000;
    const ranked: LeaderLockCandidateInput[] = [candidateC, candidateA];

    const { result, nextState } = resolveLeaderLock(ranked, prevState, config, now);

    expect(result.displayedKey).toBe('1HZ25V_OVER_2');
    expect(result.locked).toBe(true);
    expect(result.holdRemainingMs).toBe(40_000);
    expect(result.reason).toContain('40s remaining of 60s minimum hold');
    expect(nextState.lockedKey).toBe('1HZ25V_OVER_2');
    expect(nextState.lockedAt).toBe(startEpoch);
  });

  it('3. Incumbent released immediately (ignoring minHoldMs) when it becomes blocked', () => {
    const startEpoch = 1_000_000;
    const prevState: LeaderLockState = {
      lockedKey: '1HZ25V_OVER_2',
      lockedAt: startEpoch,
    };

    // Only 10s passed, but incumbent became auto-blocked by danger/losing side
    const now = startEpoch + 10_000;
    const blockedA: LeaderLockCandidateInput = {
      ...candidateA,
      blocked: true,
      score: 25,
    };
    const ranked: LeaderLockCandidateInput[] = [candidateB, blockedA];

    const { result, nextState } = resolveLeaderLock(ranked, prevState, config, now);

    expect(result.displayedKey).toBe('R_50_UNDER_7');
    expect(result.locked).toBe(false);
    expect(result.reason).toContain('safety override');
    expect(nextState.lockedKey).toBe('R_50_UNDER_7');
    expect(nextState.lockedAt).toBe(now);
  });

  it('4. Incumbent released immediately when it disappears from the ranked list entirely', () => {
    const startEpoch = 1_000_000;
    const prevState: LeaderLockState = {
      lockedKey: '1HZ25V_OVER_2',
      lockedAt: startEpoch,
    };

    // Candidate A dropped out of active universe/universe filter
    const now = startEpoch + 15_000;
    const ranked: LeaderLockCandidateInput[] = [candidateB, candidateC];

    const { result, nextState } = resolveLeaderLock(ranked, prevState, config, now);

    expect(result.displayedKey).toBe('R_50_UNDER_7');
    expect(result.locked).toBe(false);
    expect(result.reason).toContain('safety override');
    expect(nextState.lockedKey).toBe('R_50_UNDER_7');
    expect(nextState.lockedAt).toBe(now);
  });

  it('5. After minHoldMs elapses, a challenger below the hysteresis margin does NOT take over', () => {
    const startEpoch = 1_000_000;
    const prevState: LeaderLockState = {
      lockedKey: '1HZ25V_OVER_2',
      lockedAt: startEpoch,
    };

    // 95 seconds later (minHoldMs has expired). Candidate B has 85 vs Candidate A 82 (+3 delta < 8 hysteresis)
    const now = startEpoch + 95_000;
    const ranked: LeaderLockCandidateInput[] = [candidateB, candidateA];

    const { result, nextState } = resolveLeaderLock(ranked, prevState, config, now);

    expect(result.displayedKey).toBe('1HZ25V_OVER_2');
    expect(result.locked).toBe(true);
    expect(result.holdRemainingMs).toBe(0);
    expect(result.reason).toContain('challenger needs +8');
    expect(nextState.lockedKey).toBe('1HZ25V_OVER_2');
  });

  it('6. After minHoldMs elapses, a challenger at or above the hysteresis margin DOES take over', () => {
    const startEpoch = 1_000_000;
    const prevState: LeaderLockState = {
      lockedKey: '1HZ25V_OVER_2',
      lockedAt: startEpoch,
    };

    // 95 seconds later. Candidate C has 92 vs Candidate A 82 (+10 delta >= 8 hysteresis)
    const now = startEpoch + 95_000;
    const ranked: LeaderLockCandidateInput[] = [candidateC, candidateA];

    const { result, nextState } = resolveLeaderLock(ranked, prevState, config, now);

    expect(result.displayedKey).toBe('JD10_OVER_2');
    expect(result.locked).toBe(false);
    expect(result.reason).toContain('over hysteresis threshold of 8');
    expect(nextState.lockedKey).toBe('JD10_OVER_2');
    expect(nextState.lockedAt).toBe(now);
  });

  it('7. After minHoldMs elapses, a challenger with MATERIAL CHANGE takes over even with small score delta', () => {
    const startEpoch = 1_000_000;
    const prevState: LeaderLockState = {
      lockedKey: '1HZ25V_OVER_2',
      lockedAt: startEpoch,
    };

    // 95 seconds later. Candidate B has +3 score delta, but scan-memory flagged MATERIAL CHANGE
    const now = startEpoch + 95_000;
    const materialB: LeaderLockCandidateInput = {
      ...candidateB,
      changeClass: 'MATERIAL CHANGE',
    };
    const ranked: LeaderLockCandidateInput[] = [materialB, candidateA];

    const { result, nextState } = resolveLeaderLock(ranked, prevState, config, now);

    expect(result.displayedKey).toBe('R_50_UNDER_7');
    expect(result.locked).toBe(false);
    expect(result.reason).toContain('material shift detected');
    expect(nextState.lockedKey).toBe('R_50_UNDER_7');
    expect(nextState.lockedAt).toBe(now);
  });
});
