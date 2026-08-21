// APEX — SCAN & RANKING ENGINE with LEADER-LOCK
//
// Authoritative for candidate evaluation, governance verification, and ranking order.
// Integrates:
//   1. Level 1 & 2 Global Veto / Cross-Market Pattern Risk
//   2. Digit Psychology & Canonical State
//   3. Losing-Side Pressure (bounded dampener)
//   4. Winning-Side Momentum (strictly reward-only modifier)
//   5. Market State Evidence Profile (statistical regime & Wilson lower-bound)
//   6. Danger Composition & Safety Auto-Blocks
//   7. Entry Point Assessment
//   8. Display Leader-Lock Hysteresis

import {
  type LeaderLockConfig,
  type LeaderLockResult,
  type LeaderLockState,
  DEFAULT_LEADER_LOCK_CONFIG,
  resolveLeaderLock,
  type LeaderLockCandidateInput,
} from "./leader-lock";
import type { SentinelCandidateReport } from "../sentinel/types";
import type { DigitIntel } from "./digit-intel";
import type { SimOutcome, EvidenceProfile } from "./market-state-evidence";
import { buildEvidenceProfile } from "./market-state-evidence";
import { evaluateSignalGovernance, type SignalGovernanceResult } from "./global-veto";
import {
  canonicalDigitState,
  contractPsychology,
  type CanonicalDigitState,
  type ContractPsychology,
} from "../sentinel/digit-psychology";
import {
  losingSidePressure,
  type LosingSidePressure,
} from "../sentinel/losing-side-pressure";
import { losingDigitThreat } from "./threat";
import { winningSideMomentum, type WinningSideMomentum } from "../sentinel/winning-side-momentum";
import { composeDanger, type DangerComposition } from "../sentinel/danger";
import { assessEntryPoints, type EntryAssessment, type ContractShape } from "./entry";

export interface ApexCandidate {
  key: string;
  symbol: string;
  contract: string;
  score: number;
  rawScore: number;
  blocked: boolean;
  blockReason: string | null;
  changeClass: "NEW" | "NORMAL UPDATE" | "MATERIAL CHANGE" | "NORMAL_UPDATE" | "MATERIAL_CHANGE";
  governance: SignalGovernanceResult;
  psychology: ContractPsychology;
  losingPressure: LosingSidePressure;
  winningMomentum: WinningSideMomentum;
  evidence: EvidenceProfile;
  danger: DangerComposition;
  entry: EntryAssessment;
  canonicalState: CanonicalDigitState;
  report?: SentinelCandidateReport;
}

export interface ApexScanResult {
  ranked: ApexCandidate[];
  rejected: ApexCandidate[];
  top: ApexCandidate[];
  leaderLock: LeaderLockResult;
}

export interface ApexScanInputs {
  intelByMarket?: Record<string, DigitIntel>;
  digitsByMarket: Record<string, number[]>;
  markets: string[];
  contracts?: ContractShape[];
  simOutcomesByCandidate?: Record<string, SimOutcome[]>;
  now?: number;
  config?: LeaderLockConfig;
  forceFresh?: boolean;
}

export const DEFAULT_SCAN_CONTRACTS: ContractShape[] = [
  { label: "OVER 2", side: "OVER", barrier: 2, winners: [3, 4, 5, 6, 7, 8, 9] },
  { label: "OVER 3", side: "OVER", barrier: 3, winners: [4, 5, 6, 7, 8, 9] },
  { label: "OVER 4", side: "OVER", barrier: 4, winners: [5, 6, 7, 8, 9] },
  { label: "OVER 5", side: "OVER", barrier: 5, winners: [6, 7, 8, 9] },
  { label: "UNDER 7", side: "UNDER", barrier: 7, winners: [0, 1, 2, 3, 4, 5, 6] },
  { label: "UNDER 6", side: "UNDER", barrier: 6, winners: [0, 1, 2, 3, 4, 5] },
  { label: "UNDER 5", side: "UNDER", barrier: 5, winners: [0, 1, 2, 3, 4] },
  { label: "UNDER 4", side: "UNDER", barrier: 4, winners: [0, 1, 2, 3] },
];

let leaderLockState: LeaderLockState | null = null;

export function resetLeaderLockState(): void {
  leaderLockState = null;
}

export function getLeaderLockState(): LeaderLockState | null {
  return leaderLockState;
}

/**
 * Executes full APEX Sentinel multi-market multi-contract scan
 */
export function scanMarketOpportunities(inputs: ApexScanInputs): ApexScanResult {
  const now = inputs.now ?? Date.now();
  const contracts = inputs.contracts ?? DEFAULT_SCAN_CONTRACTS;
  const candidates: ApexCandidate[] = [];

  for (const symbol of inputs.markets) {
    const digits = inputs.digitsByMarket[symbol] || [];
    if (digits.length < 50) continue;

    const intel = inputs.intelByMarket?.[symbol] ?? null;
    const canonicalState = canonicalDigitState(digits, intel);

    for (const contract of contracts) {
      const key = `${symbol}:${contract.label.replace(/\s+/g, "_")}`;
      const outcomes = inputs.simOutcomesByCandidate?.[key] || [];

      // 1. Evidence Profile
      const evidence = buildEvidenceProfile(outcomes, { minSample: 8 });

      // 2. Psychology
      const psychology = contractPsychology(canonicalState, contract);

      // 3. Losing Side Threat & Pressure
      const threatReport = losingDigitThreat(intel, digits, contract.winners, key);
      const losingPressure = losingSidePressure(threatReport);

      // 4. Winning Side Momentum
      const winningMomentum = winningSideMomentum(intel, contract.winners);

      // 5. Danger
      const danger = composeDanger({
        intel,
        contract,
        lifetimeTicks: canonicalState.n,
        recentLatencyMs: 80,
        losingSideHostile: losingPressure.state === "HOSTILE",
        consecutiveLosses: evidence.windows[0]?.losses ?? 0,
        regimeBreak: evidence.changePoint.detected,
      });

      // 6. Entry Assessment
      const entry = assessEntryPoints({
        digits,
        intel,
        contract,
        psychology,
        canonicalState,
      });

      // 7. Governance Check (Level 1 & 2)
      const tags: string[] = [
        `CONTRACT:${contract.side}`,
        `SIDE_DIGIT:${psychology.positions.find((p) => p.role === "GREEN")?.digit ?? "NONE"}`,
        `LOSING_SIDE:${losingPressure.risingCount > 0 ? "RISING" : "CALM"}`,
        `REGIME:${evidence.regime}`,
      ];
      const governance = evaluateSignalGovernance({
        tags,
        contract: contract.label,
        symbol,
        entryDigit: entry.best?.digit,
      });

      // Raw opportunity score base
      let rawScore = 65;

      // Evidence base
      if (evidence.verdict === "CONFIRMED_EDGE") rawScore += 18;
      else if (evidence.verdict === "DEVELOPING_EDGE") rawScore += 8;
      else if (evidence.regime === "TRANSITION") rawScore -= 20;
      else if (evidence.regime === "CHOPPY") rawScore -= 12;
      else if (evidence.verdict === "STAND_DOWN") rawScore -= 30;

      // Psychology delta
      rawScore += psychology.rankingDelta;

      // Entry quality
      if (entry.best?.quality === "PRIME") rawScore += 6;
      else if (entry.best?.quality === "VIABLE") rawScore += 2;
      else if (entry.best?.quality === "HOSTILE") rawScore -= 10;

      // Losing Side modifier
      let score = rawScore * losingPressure.modifier;

      // Winning Side Momentum modifier (reward only)
      score = score * winningMomentum.modifier;

      // Danger penalty
      score = score - (danger.total * 0.25);

      // Governance penalty (Level 2)
      score = score - governance.suggestedPenalty;

      score = Math.max(0, Math.min(100, Math.round(score)));

      // Hard blocks
      let blocked = false;
      let blockReason: string | null = null;

      if (governance.vetoed) {
        blocked = true;
        blockReason = governance.reasons[0] || "Trader Global Veto Active";
      } else if (psychology.hardBlock) {
        blocked = true;
        blockReason = psychology.hardBlockReason || "Psychology Hard Block";
      } else if (losingPressure.verdict === "SUPPRESS") {
        blocked = true;
        blockReason = losingPressure.reason;
      } else if (danger.autoBlock.length > 0) {
        blocked = true;
        blockReason = danger.autoBlock[0].label;
      }

      candidates.push({
        key,
        symbol,
        contract: contract.label,
        score,
        rawScore,
        blocked,
        blockReason,
        changeClass: "NEW",
        governance,
        psychology,
        losingPressure,
        winningMomentum,
        evidence,
        danger,
        entry,
        canonicalState,
      });
    }
  }

  return rankOpportunities(candidates, inputs.config, now, inputs.forceFresh);
}

/**
 * Authoritatively ranks candidate opportunities and gates the displayed leader
 * using hysteresis and minHoldMs without altering scoring or candidate arrays.
 */
export function rankOpportunities(
  candidates: ApexCandidate[],
  config: LeaderLockConfig = DEFAULT_LEADER_LOCK_CONFIG,
  now: number = Date.now(),
  forceFresh: boolean = false,
): ApexScanResult {
  const ranked = candidates.filter((c) => !c.blocked);
  const rejected = candidates.filter((c) => c.blocked);

  // Authoritative sort: score descending
  ranked.sort((a, b) => b.score - a.score);

  const top = ranked.slice(0, 5);

  if (forceFresh) {
    leaderLockState = null;
  }

  // Map candidates to LeaderLockCandidateInput preserving upstream changeClass
  const candidateInputs: LeaderLockCandidateInput[] = ranked.map((c) => ({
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
    now,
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
