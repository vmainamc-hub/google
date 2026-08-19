// APEX — LEADER LOCK (display-selection layer, non-destructive).
//
// The scoring pipeline (Stages 1–3.5) and ranking sort are unchanged and stay
// authoritative for candidate ORDER. This module only decides which already-
// ranked candidate is shown to the operator as "the current opportunity",
// so ordinary tick-to-tick score noise doesn't rotate the display every
// second. It never re-scores, re-orders, or blocks a candidate — it reads
// scan-memory's own changeClass/persistence output rather than inventing a
// second definition of "material change."

export interface LeaderLockConfig {
  /** Minimum time (ms) a leader stays displayed before a challenge is even
   *  considered, regardless of score. Default 60_000 (1 minute / 60s), configurable
   *  per operator preference. */
  minHoldMs: number;
  /** Score-delta a challenger must beat the incumbent by, after minHoldMs
   *  has elapsed, to take over. Mirrors the existing `hysteresis` setting
   *  already used in usePrecisionSettings.ts. */
  hysteresis: number;
}

export const DEFAULT_LEADER_LOCK_CONFIG: LeaderLockConfig = {
  minHoldMs: 60_000,
  hysteresis: 8,
};

export interface LeaderLockState {
  lockedKey: string | null;   // market×contract key of the current locked leader
  lockedAt: number;           // epoch ms the lock started
}

export interface LeaderLockResult {
  displayedKey: string;
  locked: boolean;            // true if held past its natural rank due to the lock
  holdRemainingMs: number;    // 0 once eligible to be challenged
  reason: string;
}

export interface LeaderLockCandidateInput {
  key: string;
  score: number;
  blocked: boolean;
  // from scan-memory.ts, already computed upstream — do not recompute here
  changeClass: 'NEW' | 'NORMAL UPDATE' | 'MATERIAL CHANGE' | 'NORMAL_UPDATE' | 'MATERIAL_CHANGE';
}

/**
 * @param rankedTopN  The already-sorted candidates, best-first, UNCHANGED.
 * @param prevState   Leader-lock state from the previous cycle (null on first run).
 * @param config      LeaderLockConfig (defaults to DEFAULT_LEADER_LOCK_CONFIG).
 * @param now         Current time, injected for deterministic testing.
 */
export function resolveLeaderLock(
  rankedTopN: LeaderLockCandidateInput[],
  prevState: LeaderLockState | null,
  config: LeaderLockConfig = DEFAULT_LEADER_LOCK_CONFIG,
  now: number = Date.now(),
): { result: LeaderLockResult; nextState: LeaderLockState } {
  if (!rankedTopN || rankedTopN.length === 0) {
    return {
      result: {
        displayedKey: '',
        locked: false,
        holdRemainingMs: 0,
        reason: 'No candidates available',
      },
      nextState: {
        lockedKey: null,
        lockedAt: 0,
      },
    };
  }

  const challenger = rankedTopN[0];

  // 1. Initial State or No Previous Lock
  if (!prevState || !prevState.lockedKey) {
    return {
      result: {
        displayedKey: challenger.key,
        locked: false,
        holdRemainingMs: config.minHoldMs,
        reason: 'Initial leader locked on #1 ranked candidate',
      },
      nextState: {
        lockedKey: challenger.key,
        lockedAt: now,
      },
    };
  }

  // Find incumbent in current candidates
  const incumbent = rankedTopN.find(c => c.key === prevState.lockedKey);

  // 2. Safety Rule 1: Incumbent dropped out of active rankings entirely
  if (!incumbent) {
    return {
      result: {
        displayedKey: challenger.key,
        locked: false,
        holdRemainingMs: config.minHoldMs,
        reason: 'Switched: incumbent dropped from active rankings (safety override)',
      },
      nextState: {
        lockedKey: challenger.key,
        lockedAt: now,
      },
    };
  }

  // 3. Safety Rule 2: Incumbent is now blocked (auto-blocked by danger or losing side)
  if (incumbent.blocked) {
    return {
      result: {
        displayedKey: challenger.key,
        locked: false,
        holdRemainingMs: config.minHoldMs,
        reason: 'Switched: incumbent blocked by danger auto-block (safety override)',
      },
      nextState: {
        lockedKey: challenger.key,
        lockedAt: now,
      },
    };
  }

  // 4. Incumbent is still #1
  if (incumbent.key === challenger.key) {
    const elapsed = Math.max(0, now - prevState.lockedAt);
    const holdRemainingMs = Math.max(0, config.minHoldMs - elapsed);
    return {
      result: {
        displayedKey: incumbent.key,
        locked: false,
        holdRemainingMs,
        reason: holdRemainingMs > 0
          ? `Incumbent maintaining #1 rank (${Math.ceil(holdRemainingMs / 1000)}s hold remaining)`
          : 'Incumbent actively maintaining natural #1 rank',
      },
      nextState: prevState,
    };
  }

  // 5. Incumbent is challenged by a higher-scoring candidate (challenger.score > incumbent.score)
  const elapsed = Math.max(0, now - prevState.lockedAt);
  const scoreDelta = challenger.score - incumbent.score;

  // 5a. Within minimum hold window: MUST hold incumbent regardless of score
  if (elapsed < config.minHoldMs) {
    const holdRemainingMs = config.minHoldMs - elapsed;
    const remainingSeconds = Math.ceil(holdRemainingMs / 1000);
    return {
      result: {
        displayedKey: incumbent.key,
        locked: true,
        holdRemainingMs,
        reason: `Held: ${remainingSeconds}s remaining of ${Math.round(config.minHoldMs / 1000)}s minimum hold`,
      },
      nextState: prevState,
    };
  }

  // 5b. Minimum hold window has elapsed: test challenge criteria
  const isMaterialChange = challenger.changeClass === 'MATERIAL CHANGE' || challenger.changeClass === 'MATERIAL_CHANGE';
  const clearsHysteresis = scoreDelta >= config.hysteresis;

  if (clearsHysteresis || isMaterialChange) {
    const switchReason = clearsHysteresis
      ? `Switched: challenger +${scoreDelta.toFixed(1)} over hysteresis threshold of ${config.hysteresis}`
      : 'Switched: material shift detected in market opportunity dynamics';

    return {
      result: {
        displayedKey: challenger.key,
        locked: false,
        holdRemainingMs: config.minHoldMs,
        reason: switchReason,
      },
      nextState: {
        lockedKey: challenger.key,
        lockedAt: now,
      },
    };
  }

  // 5c. Challenger does not clear hysteresis and no material change: continue holding incumbent
  return {
    result: {
      displayedKey: incumbent.key,
      locked: true,
      holdRemainingMs: 0,
      reason: `Locked: challenger needs +${config.hysteresis} over incumbent (current delta: +${scoreDelta.toFixed(1)})`,
    },
    nextState: prevState,
  };
}
