// SENTINEL — LOSING-SIDE DIGIT INTELLIGENCE.
//
// Every digit that can make a contract LOSE is monitored, and the whole losing
// side is aggregated into ONE named, bounded ranking modifier:
// LOSING_SIDE_PRESSURE. It never flips a ranking on its own — it can only
// dampen (or very mildly reward) a contract, inside hard bounds, so a single
// noisy digit can never dominate the ranking.
import type { ThreatReport } from "../apex/threat";
import type { ContractType, CanonicalDigitState, Digit } from "../../types/sentinel";

export type LosingSidePressureState = "CALM" | "BUILDING" | "PRESSURED" | "HOSTILE";

/**
 * Hard verdict layered on top of the soft, bounded modifier below.
 *
 *   CLEAR    — losing side is calm or merely building.
 *   CAUTION  — losing side is pressured or hostile, but not broad enough to
 *              suppress outright (still discounted by the bounded modifier).
 *   SUPPRESS — losing side is HOSTILE *and* broad: 2+ losing digits are
 *              simultaneously gaining pressure. This is the "flag down the
 *              signal" verdict — distinct from the modifier above, which by
 *              design can never remove more than ~28% of the score.
 */
export type LosingSidePressureVerdict = "CLEAR" | "CAUTION" | "SUPPRESS";

export interface LosingSideContributor {
  digit: number;
  /** 0..100 individual threat score. */
  threat: number;
  /** Pressure above/below the digit's own baseline, in percentage points. */
  pressurePp: number;
  rising: boolean;
  state: string;
}

export interface LosingSidePressure {
  /** 0..100 aggregate hostility of the losing side. */
  index: number;
  state: LosingSidePressureState;
  /** Hard verdict — see LosingSidePressureVerdict. SUPPRESS is a hard gate. */
  verdict: LosingSidePressureVerdict;
  /** How many losing digits are simultaneously gaining (duplicated onto the
   *  verdict for callers that only look at the top-level fields). */
  broad: boolean;
  /** Bounded ranking modifier applied multiplicatively: MIN_MODIFIER..MAX_MODIFIER. */
  modifier: number;
  /** Points removed from a 0..100 opportunity score by this modifier. */
  penaltyPoints: number;
  /** How many losing digits are simultaneously gaining. */
  risingCount: number;
  /** Losing digits ordered worst-first. */
  contributors: LosingSideContributor[];
  reason: string;
}

/** Hard bounds — the modifier can never exceed these, by design. */
export const LOSING_SIDE_MIN_MODIFIER = 0.72;
export const LOSING_SIDE_MAX_MODIFIER = 1.03;

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

function stateOf(index: number): LosingSidePressureState {
  if (index >= 72) return "HOSTILE";
  if (index >= 50) return "PRESSURED";
  if (index >= 28) return "BUILDING";
  return "CALM";
}

/** Broad = 2+ losing digits simultaneously gaining pressure. */
const BROAD_RISING_COUNT = 2;

function verdictOf(state: LosingSidePressureState, risingCount: number): LosingSidePressureVerdict {
  if (state === "HOSTILE" && risingCount >= BROAD_RISING_COUNT) return "SUPPRESS";
  if (state === "HOSTILE" || state === "PRESSURED") return "CAUTION";
  return "CLEAR";
}

/**
 * Aggregate the whole losing side into a single bounded modifier.
 * Inputs are already-normalised threat-engine outputs, so this stays pure.
 */
export function losingSidePressure(threat: ThreatReport | null): LosingSidePressure {
  if (!threat || threat.losers.length === 0) {
    return {
      index: 0,
      state: "CALM",
      verdict: "CLEAR",
      broad: false,
      modifier: 1,
      penaltyPoints: 0,
      risingCount: 0,
      contributors: [],
      reason: "No losing-side telemetry available — modifier neutral.",
    };
  }

  const rising = new Set(threat.risingLosers);
  const contributors: LosingSideContributor[] = threat.threats
    .map((t) => ({
      digit: t.digit,
      threat: t.score,
      pressurePp: t.frequencyAcceleration * 100,
      rising: rising.has(t.digit),
      state: t.state,
    }))
    .sort((a, b) => b.threat - a.threat);

  const worst = contributors[0]?.threat ?? 0;
  const mean =
    contributors.length > 0
      ? contributors.reduce((s, c) => s + c.threat, 0) / contributors.length
      : 0;

  // Breadth: several losing digits rising at once is worse than one spike.
  const breadth = (threat.risingLosers.length / Math.max(1, threat.losers.length)) * 100;
  // Group mass gaining against the winning side.
  const massDrift = clamp(-threat.asymmetry, -1, 1) * 100;
  const recurrenceBump =
    threat.recurrence === "SEVERE"
      ? 14
      : threat.recurrence === "ACTIVE"
        ? 8
        : threat.recurrence === "WATCH"
          ? 3
          : 0;

  const index = clamp(
    worst * 0.3 +
      mean * 0.2 +
      breadth * 0.2 +
      threat.groupThreat * 0.2 +
      clamp(massDrift, 0, 100) * 0.1 +
      recurrenceBump,
    0,
    100,
  );

  // Bounded modifier. Below the calm threshold the losing side is genuinely
  // quiet, which earns a very small (max +3%) reward; above it, a dampener.
  const modifier =
    index <= 20
      ? clamp(1 + ((20 - index) / 20) * (LOSING_SIDE_MAX_MODIFIER - 1), 1, LOSING_SIDE_MAX_MODIFIER)
      : clamp(
          1 - ((index - 20) / 80) * (1 - LOSING_SIDE_MIN_MODIFIER),
          LOSING_SIDE_MIN_MODIFIER,
          1,
        );

  const state = stateOf(index);
  const risingCount = threat.risingLosers.length;
  const verdict = verdictOf(state, risingCount);
  const broad = risingCount >= BROAD_RISING_COUNT;
  const top = contributors
    .slice(0, 3)
    .map((c) => `${c.digit} (${c.threat.toFixed(0)}${c.rising ? "↑" : ""})`);
  const reason =
    `LOSING_SIDE_PRESSURE ${index.toFixed(0)}/100 (${state}, verdict ${verdict}) — ` +
    `${risingCount}/${threat.losers.length} losing digits rising, ` +
    `worst ${top.join(", ") || "none"}; group threat ${threat.groupThreat.toFixed(0)}, ` +
    `recurrence ${threat.recurrence}. Ranking modifier ×${modifier.toFixed(3)} (bounded ` +
    `${LOSING_SIDE_MIN_MODIFIER}–${LOSING_SIDE_MAX_MODIFIER})` +
    (verdict === "SUPPRESS"
      ? " — SUPPRESS: hostile and broad, this signal is flagged down regardless of score."
      : ".");

  return {
    index,
    state,
    verdict,
    broad,
    modifier,
    penaltyPoints: 0,
    risingCount,
    contributors,
    reason,
  };
}

/** Apply the bounded modifier to an opportunity score and record the cost. */
export function applyLosingSidePressure(
  opportunity: number,
  pressure: LosingSidePressure,
): { opportunity: number; pressure: LosingSidePressure } {
  const next = clamp(opportunity * pressure.modifier, 0, 100);
  return {
    opportunity: next,
    pressure: { ...pressure, penaltyPoints: Number((opportunity - next).toFixed(2)) },
  };
}

/**
 * Adapter for pipeline integration: computes LosingSidePressure directly from CanonicalDigitState
 */
export function computeLosingSidePressure(
  contract: ContractType,
  canonicalState: CanonicalDigitState
): import('./types').LosingSidePressureReport & LosingSidePressure {
  const isOver = contract.startsWith('OVER');
  const barrier = parseInt(contract.split('_')[1], 10);
  
  const losingDigits: Digit[] = isOver 
    ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d <= barrier) as Digit[]
    : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d >= barrier) as Digit[];

  const winningDigits: Digit[] = isOver
    ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d > barrier) as Digit[]
    : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d < barrier) as Digit[];

  let totalLosingShare = 0;
  let maxLosingVelocity = 0;
  let consecutiveLosingSum = 0;
  const risingLosers: number[] = [];

  const contributors: LosingSideContributor[] = losingDigits.map(d => {
    const stat = canonicalState.digitStats[d];
    const pct = stat?.percentage ?? 10;
    const vel = stat?.velocity ?? 0;
    totalLosingShare += pct;
    if (vel > maxLosingVelocity) maxLosingVelocity = vel;
    if (stat) consecutiveLosingSum += stat.consecutiveCount;

    const isRising = vel > 0.35 || (stat && stat.consecutiveCount >= 2);
    if (isRising) risingLosers.push(d);

    const score = Math.max(0, Math.min(100, Math.round(50 + (pct - 10) * 4 + vel * 25)));
    return {
      digit: d,
      threat: score,
      pressurePp: vel,
      rising: isRising,
      state: score >= 75 ? 'HOSTILE' : score >= 60 ? 'PRESSURED' : score >= 45 ? 'BUILDING' : 'CALM',
    };
  }).sort((a, b) => b.threat - a.threat);

  const theoreticalLosingShare = losingDigits.length * 10.0;
  const losingShareDeviation = totalLosingShare - theoreticalLosingShare;

  let pressureScore = 50 + (losingShareDeviation * 4) + (maxLosingVelocity * 15) + (consecutiveLosingSum * 6);
  pressureScore = Math.max(0, Math.min(100, Math.round(pressureScore)));

  const state = stateOf(pressureScore);
  const risingCount = risingLosers.length;
  const verdict = verdictOf(state, risingCount);
  const broad = risingCount >= BROAD_RISING_COUNT;

  const modifier =
    pressureScore <= 20
      ? clamp(1 + ((20 - pressureScore) / 20) * (LOSING_SIDE_MAX_MODIFIER - 1), 1, LOSING_SIDE_MAX_MODIFIER)
      : clamp(
          1 - ((pressureScore - 20) / 80) * (1 - LOSING_SIDE_MIN_MODIFIER),
          LOSING_SIDE_MIN_MODIFIER,
          1,
        );

  const specialRiskDigit: Digit = (isOver ? 1 : 8) as Digit;
  const specialStat = canonicalState.digitStats[specialRiskDigit];
  const specialRiskActive = specialStat ? (specialStat.consecutiveCount >= 2 || specialStat.velocity > 0.35) : false;

  const reason =
    `LOSING_SIDE_PRESSURE ${pressureScore.toFixed(0)}/100 (${state}, verdict ${verdict}) — ` +
    `${risingCount}/${losingDigits.length} losing digits rising, multiplier ×${modifier.toFixed(3)}.` +
    (verdict === "SUPPRESS" ? " [SUPPRESS ACTIVE]" : "");

  return {
    contract,
    losingDigits,
    winningDigits,
    aggregateLosingPressure: pressureScore,
    pressureLevel: state,
    pressureMultiplier: modifier,
    specialRiskDigit,
    specialRiskActive,
    detail: reason,
    index: pressureScore,
    state,
    verdict,
    broad,
    modifier,
    penaltyPoints: 0,
    risingCount,
    contributors,
    reason,
  };
}
