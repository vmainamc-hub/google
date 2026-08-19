// APEX — SCAN & RANKING ENGINE with LEADER-LOCK (display-selection layer)
//
// Authoritative for candidate execution and ranking order. Stages 1–3.5 scoring
// remains completely unmodified. This module resolves the top-ranked candidates,
// executes authoritative sorting, and runs the non-destructive Leader-Lock layer
// to prevent noisy tick-by-tick flipping in the operator display.

import {
  LeaderLockConfig,
  LeaderLockResult,
  LeaderLockState,
  DEFAULT_LEADER_LOCK_CONFIG,
  resolveLeaderLock,
  LeaderLockCandidateInput,
} from './leader-lock';
import { SentinelCandidateReport } from '../sentinel/types';

export interface ApexCandidate {
  key: string;
  score: number;
  blocked: boolean;
  changeClass: 'NEW' | 'NORMAL UPDATE' | 'MATERIAL CHANGE' | 'NORMAL_UPDATE' | 'MATERIAL_CHANGE';
  report?: SentinelCandidateReport;
}

export interface ApexScanResult {
  ranked: ApexCandidate[];
  rejected: ApexCandidate[];
  top: ApexCandidate[];
  leaderLock: LeaderLockResult;
}

// Module-level leader-lock state persisted across scan cycles
let leaderLockState: LeaderLockState | null = null;

export function resetLeaderLockState(): void {
  leaderLockState = null;
}

export function getLeaderLockState(): LeaderLockState | null {
  return leaderLockState;
}

/**
 * Authoritatively ranks candidate opportunities and gates the displayed leader
 * using hysteresis and minHoldMs without altering scoring or candidate arrays.
 */
export function rankOpportunities(
  candidates: ApexCandidate[],
  config: LeaderLockConfig = DEFAULT_LEADER_LOCK_CONFIG,
  now: number = Date.now(),
  forceFresh: boolean = false
): ApexScanResult {
  const ranked = candidates.filter(c => !c.blocked);
  const rejected = candidates.filter(c => c.blocked);

  // Authoritative sort: non-blocked first, then score descending
  ranked.sort((a, b) => Number(a.blocked) - Number(b.blocked) || b.score - a.score);

  const top = ranked.slice(0, 5);

  if (forceFresh) {
    leaderLockState = null;
  }

  // Map candidates to LeaderLockCandidateInput preserving upstream changeClass
  const candidateInputs: LeaderLockCandidateInput[] = ranked.map(c => ({
    key: c.key,
    score: c.score,
    blocked: c.blocked,
    changeClass: c.changeClass,
  }));

  // Resolve leader lock
  const { result: leaderLock, nextState } = resolveLeaderLock(
    candidateInputs,
    leaderLockState,
    config,
    now
  );

  // Persist lock state for next cycle
  leaderLockState = nextState;

  return {
    ranked,
    rejected,
    top,
    leaderLock,
  };
}
