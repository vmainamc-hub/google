// APEX SENTINEL — ENTRY POINT INTELLIGENCE ENGINE.
//
// Identifies which specific digit(s) provide the cleanest, highest-probability
// entry tick for a given contract. It ranks digit entry candidates based on:
//   • Touch pattern: IMMEDIATE (clean single strike), SUBSEQUENT (bounce / follow-up),
//     CLUSTER (densely repeated strike in micro window), NONE
//   • Kinetic profile (velocity, momentum) from digit-intel
//   • Positional digit psychology bias (±3 points)
//   • Distance to barrier (proximity safety margin)
//
// Returns a ranked list of EntryCandidates and an EntryAssessment.

import type { DigitIntel } from "./digit-intel";
import type { CanonicalDigitState, ContractPsychology } from "../sentinel/digit-psychology";
import { entryDigitPsychologyBias } from "../sentinel/digit-psychology";

export type TouchPattern = "IMMEDIATE" | "SUBSEQUENT" | "CLUSTER" | "NONE";

export interface ContractShape {
  label: string;
  side: "OVER" | "UNDER";
  barrier: number;
  winners: number[];
}

export interface EntryCandidate {
  digit: number;
  touchPattern: TouchPattern;
  distanceToBarrier: number;
  velocity: number;
  momentum: number;
  psychologyBias: number;
  /** 0..100 composite entry quality score */
  score: number;
  quality: "PRIME" | "VIABLE" | "BORDERLINE" | "HOSTILE";
  note: string;
}

export interface EntryAssessment {
  best: EntryCandidate | null;
  candidates: EntryCandidate[];
  recommendedPattern: TouchPattern;
  summary: string;
}

function detectTouchPattern(digit: number, recentDigits: number[]): TouchPattern {
  const n = recentDigits.length;
  if (n === 0) return "NONE";

  // Last tick match
  if (recentDigits[n - 1] === digit) {
    // Check if clustered in last 10 ticks
    const last10 = recentDigits.slice(-10);
    const countIn10 = last10.filter((d) => d === digit).length;
    if (countIn10 >= 3) return "CLUSTER";
    return "IMMEDIATE";
  }

  // Check if occurred in last 5 ticks (subsequent touch)
  const last5 = recentDigits.slice(-5);
  if (last5.includes(digit)) {
    return "SUBSEQUENT";
  }

  // Check if clustered anywhere in recent 20 ticks
  const last20 = recentDigits.slice(-20);
  const countIn20 = last20.filter((d) => d === digit).length;
  if (countIn20 >= 4) return "CLUSTER";

  return "NONE";
}

export function assessEntryPoints(args: {
  digits: number[];
  intel: DigitIntel | null;
  contract: ContractShape;
  psychology?: ContractPsychology | null;
  canonicalState?: CanonicalDigitState | null;
}): EntryAssessment {
  const { digits, intel, contract, psychology, canonicalState } = args;
  const recent = digits.slice(-50);
  const winners = new Set(contract.winners);
  const candidates: EntryCandidate[] = [];

  for (let d = 0; d < 10; d++) {
    const isWinner = winners.has(d);
    const distanceToBarrier = Math.abs(d - contract.barrier);
    const prof = intel?.profiles?.[d];
    const velocity = prof?.velocity ?? 0;
    const momentum = prof?.momentum ?? 0;

    const touchPattern = detectTouchPattern(d, recent);

    let psychBias = 0;
    if (psychology && canonicalState) {
      psychBias = entryDigitPsychologyBias(canonicalState, psychology, d).points;
    }

    // Base score calculation
    let score = 50;

    // Winning vs losing zone
    if (isWinner) {
      score += 15;
      // Distance bonus: deeper in winning zone is safer
      score += Math.min(15, distanceToBarrier * 3);
    } else {
      score -= 25;
      // Losing digit closer to barrier is slightly less destructive than extreme loser,
      // but still hostile
      score -= Math.max(0, 10 - distanceToBarrier * 2);
    }

    // Kinetic bonus
    if (isWinner) {
      score += Math.max(-10, Math.min(15, momentum * 0.8));
      score += Math.max(-10, Math.min(15, velocity * 15));
    } else {
      // Losing digit accelerating is bad
      if (velocity > 0.3 || momentum > 3) {
        score -= 20;
      }
    }

    // Touch pattern bonus/penalty
    if (touchPattern === "IMMEDIATE") {
      score += isWinner ? 8 : -10;
    } else if (touchPattern === "SUBSEQUENT") {
      score += isWinner ? 12 : -8;
    } else if (touchPattern === "CLUSTER") {
      score += isWinner ? 10 : -15;
    }

    // Psychology bias
    score += psychBias * 4;

    score = Math.max(0, Math.min(100, Math.round(score)));

    let quality: EntryCandidate["quality"] = "BORDERLINE";
    if (!isWinner || score < 30) {
      quality = "HOSTILE";
    } else if (score >= 75) {
      quality = "PRIME";
    } else if (score >= 55) {
      quality = "VIABLE";
    }

    let note = "";
    if (quality === "PRIME") {
      note = `Prime entry on digit ${d} (${touchPattern} touch, dist ${distanceToBarrier}, score ${score})`;
    } else if (quality === "VIABLE") {
      note = `Viable entry on digit ${d} (${touchPattern}, score ${score})`;
    } else if (quality === "HOSTILE") {
      note = `Hostile entry digit ${d} (${isWinner ? "decaying" : "losing zone"}, score ${score})`;
    } else {
      note = `Borderline entry digit ${d} (score ${score})`;
    }

    candidates.push({
      digit: d,
      touchPattern,
      distanceToBarrier,
      velocity,
      momentum,
      psychologyBias: psychBias,
      score,
      quality,
      note,
    });
  }

  // Sort best first
  candidates.sort((a, b) => b.score - a.score);

  const best = candidates.find((c) => c.quality === "PRIME" || c.quality === "VIABLE") ?? candidates[0] ?? null;

  const recommendedPattern: TouchPattern =
    best?.touchPattern && best.touchPattern !== "NONE" ? best.touchPattern : "SUBSEQUENT";

  const summary = best
    ? `Best entry: Digit ${best.digit} (${best.quality}, ${best.touchPattern} touch, score ${best.score}/100)`
    : "No viable entry digit identified.";

  return {
    best,
    candidates,
    recommendedPattern,
    summary,
  };
}
