import { Digit, ContractType, CanonicalDigitState, EntryTriggerIntelligence, EntryTriggerState, TouchClass, TickRecord } from '../types/sentinel';
import { CONTRACT_SPECS } from './constants';

interface LatchedEntryState {
  market: string;
  contract: ContractType;
  selectedEntryDigit: Digit;
  entryConfidence: number;
  validityWindowSeconds: number;
  lockedAt: number;
  validUntil: number;
  latchedScore: number;
  rankedDigits: { digit: Digit; score: number; sample: number; conditionalWinRate: number }[];
}

export class EntryTriggerEngine {
  private static latches: Map<string, LatchedEntryState> = new Map();

  /**
   * Reset all persistent entry digit latches
   */
  public static resetLatches(): void {
    EntryTriggerEngine.latches.clear();
  }

  /**
   * Evaluates all digits 0-9 to discover the optimal Entry Digit for a given market & contract.
   * Employs deep empirical transition scoring, 2-tick forward survival checks, and a 60-second
   * stabilization latch to prevent per-tick jitter in live DBot runs.
   */
  public static selectEntryDigit(
    market: string,
    contract: ContractType,
    canonicalState: CanonicalDigitState,
    history: TickRecord[],
    forceFresh: boolean = false,
    now: number = Date.now()
  ): {
    selectedEntryDigit: Digit | null;
    entryConfidence: number;
    validityWindowSeconds: number;
    rankedDigits: { digit: Digit; score: number; sample: number; conditionalWinRate: number }[];
    isLocked?: boolean;
    lockRemainingSeconds?: number;
  } {
    const spec = CONTRACT_SPECS[contract];
    const winningDigitsSet = new Set(spec.winningDigits);
    const latchKey = `${market}_${contract}`;

    // 1. Calculate 1-tick forward transition and 2-tick continuation survival for each digit
    const digitOutcomes: Record<Digit, { wins: number; total: number; survival2Wins: number; survival2Total: number }> = {
      0: { wins: 0, total: 0, survival2Wins: 0, survival2Total: 0 },
      1: { wins: 0, total: 0, survival2Wins: 0, survival2Total: 0 },
      2: { wins: 0, total: 0, survival2Wins: 0, survival2Total: 0 },
      3: { wins: 0, total: 0, survival2Wins: 0, survival2Total: 0 },
      4: { wins: 0, total: 0, survival2Wins: 0, survival2Total: 0 },
      5: { wins: 0, total: 0, survival2Wins: 0, survival2Total: 0 },
      6: { wins: 0, total: 0, survival2Wins: 0, survival2Total: 0 },
      7: { wins: 0, total: 0, survival2Wins: 0, survival2Total: 0 },
      8: { wins: 0, total: 0, survival2Wins: 0, survival2Total: 0 },
      9: { wins: 0, total: 0, survival2Wins: 0, survival2Total: 0 },
    };

    for (let i = 0; i < history.length - 1; i++) {
      const entryDigit = history[i].digit;
      const nextDigit = history[i + 1].digit;
      digitOutcomes[entryDigit].total++;
      if (winningDigitsSet.has(nextDigit)) {
        digitOutcomes[entryDigit].wins++;
      }

      if (i < history.length - 2) {
        const next2Digit = history[i + 2].digit;
        digitOutcomes[entryDigit].survival2Total++;
        if (winningDigitsSet.has(nextDigit) && winningDigitsSet.has(next2Digit)) {
          digitOutcomes[entryDigit].survival2Wins++;
        }
      }
    }

    const rankedDigits: { digit: Digit; score: number; sample: number; conditionalWinRate: number }[] = [];

    for (let d = 0; d <= 9; d++) {
      const digit = d as Digit;
      const stat = canonicalState.digitStats[digit];
      const outcome = digitOutcomes[digit];
      const sample = outcome.total;

      const rawWinRate = sample > 0 ? (outcome.wins / sample) * 100 : spec.theoreticalProbability * 100;
      
      // Calculate Wilson lower bound (95% confidence, z=1.96) for conservatism against sample noise
      const z = 1.96;
      const p = sample > 0 ? outcome.wins / sample : spec.theoreticalProbability;
      const n = sample || 1;
      const denominator = 1 + (z * z) / n;
      const centerAdjustedProbability = p + (z * z) / (2 * n);
      const adjustedStandardDeviation = Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
      const wilsonLower = Math.max(0, ((centerAdjustedProbability - z * adjustedStandardDeviation) / denominator) * 100);

      // 2-tick forward continuation rate
      const survival2Rate = outcome.survival2Total > 0
        ? (outcome.survival2Wins / outcome.survival2Total) * 100
        : Math.pow(spec.theoreticalProbability, 2) * 100;

      // Base Score from Wilson Lower Bound & Empirical Rate
      let score = (wilsonLower * 0.55) + (rawWinRate * 0.30) + (survival2Rate * 0.15);

      // Trajectory, Momentum & Velocity Bonuses
      if (stat) {
        if (stat.pressure >= 45 && stat.pressure <= 75) {
          score += 6; // Stable recurrence pressure
        }
        if (stat.velocity > 0.4) {
          score += Math.min(5, stat.velocity * 3);
        }
      }

      // Explicit Barrier Distinction (Avoid entering on the exact barrier digit)
      if (digit === spec.barrier) {
        score -= 15;
      }

      // Severe Trap & Losing Side Penalties
      if (spec.direction === 'OVER') {
        if (digit === 0) score -= 25; // Ultimate low losing trap
        if (digit === 1) score -= 20; // Low losing trap
        if (digit === 2 && spec.barrier >= 2) score -= 12;
        if (digit === 9) score -= 6;  // Extreme boundary
        // Central upward continuation trajectory
        if (digit === 7 || digit === 6 || digit === 5 || digit === 4 || digit === 8) score += 6;
      } else {
        if (digit === 9) score -= 25; // Ultimate high losing trap
        if (digit === 8) score -= 20; // High losing trap
        if (digit === 7 && spec.barrier <= 7) score -= 12;
        if (digit === 0) score -= 6;  // Extreme boundary
        // Central downward continuation trajectory
        if (digit === 2 || digit === 3 || digit === 4 || digit === 1 || digit === 5) score += 6;
      }

      // Sample size credibility scaling
      if (sample >= 35) score += 8;
      else if (sample >= 15) score += 4;
      else if (sample < 6) score -= 18;

      const boundedScore = Math.max(5, Math.min(98, score));

      rankedDigits.push({
        digit,
        score: boundedScore,
        sample,
        conditionalWinRate: parseFloat(rawWinRate.toFixed(1)),
      });
    }

    // Sort descending by continuous score
    rankedDigits.sort((a, b) => b.score - a.score);

    const bestChallenger = rankedDigits[0];
    const runnerUp = rankedDigits[1];

    // Gate requirement: Score >= 45 and sample >= 5
    const isChallengerValid = bestChallenger && bestChallenger.score >= 45 && bestChallenger.sample >= 5;

    if (!isChallengerValid || !bestChallenger) {
      return {
        selectedEntryDigit: null,
        entryConfidence: 0,
        validityWindowSeconds: 60,
        rankedDigits,
        isLocked: false,
        lockRemainingSeconds: 0,
      };
    }

    const margin = bestChallenger.score - (runnerUp ? runnerUp.score : 0);
    const computedConfidence = Math.min(96, Math.max(50, Math.round(bestChallenger.score + Math.min(8, margin))));

    // --- STABILIZATION LATCH ENGINE (60-second Hold with Hysteresis) ---
    const existingLatch = EntryTriggerEngine.latches.get(latchKey);

    if (forceFresh) {
      // Force fresh manual scan: latch the newly evaluated champion
      const newLatch: LatchedEntryState = {
        market,
        contract,
        selectedEntryDigit: bestChallenger.digit,
        entryConfidence: computedConfidence,
        validityWindowSeconds: 60,
        lockedAt: now,
        validUntil: now + 60_000,
        latchedScore: bestChallenger.score,
        rankedDigits,
      };
      EntryTriggerEngine.latches.set(latchKey, newLatch);

      return {
        selectedEntryDigit: newLatch.selectedEntryDigit,
        entryConfidence: newLatch.entryConfidence,
        validityWindowSeconds: 60,
        rankedDigits,
        isLocked: false,
        lockRemainingSeconds: 60,
      };
    }

    if (existingLatch) {
      const latchedDigitData = rankedDigits.find(r => r.digit === existingLatch.selectedEntryDigit);
      const latchedCurrentScore = latchedDigitData ? latchedDigitData.score : 0;
      const latchedCurrentWinRate = latchedDigitData ? latchedDigitData.conditionalWinRate : 0;
      const isHoldActive = now < existingLatch.validUntil;
      const remainingHoldMs = Math.max(0, existingLatch.validUntil - now);

      // Check 1: Severe Breakdown Safety Release
      const isSevereBreakdown = (latchedDigitData && latchedDigitData.sample >= 8 && latchedCurrentWinRate < (spec.theoreticalProbability * 100 - 15)) || latchedCurrentScore < 35;

      // Check 2: Challenger Overtake Hysteresis (Requires +10 score during hold, or +5 after hold)
      const hysteresisThreshold = isHoldActive ? 10.0 : 5.0;
      const isOvertaken = (bestChallenger.score - latchedCurrentScore) >= hysteresisThreshold;

      if (!isSevereBreakdown && !isOvertaken && latchedDigitData) {
        // Keep currently latched entry digit stable!
        const latchedConfidence = Math.min(96, Math.max(50, Math.round(latchedCurrentScore + Math.min(6, margin))));
        return {
          selectedEntryDigit: existingLatch.selectedEntryDigit,
          entryConfidence: latchedConfidence,
          validityWindowSeconds: Math.round(remainingHoldMs / 1000) || 60,
          rankedDigits,
          isLocked: isHoldActive,
          lockRemainingSeconds: Math.ceil(remainingHoldMs / 1000),
        };
      }
    }

    // New latch activation
    const newLatch: LatchedEntryState = {
      market,
      contract,
      selectedEntryDigit: bestChallenger.digit,
      entryConfidence: computedConfidence,
      validityWindowSeconds: 60,
      lockedAt: now,
      validUntil: now + 60_000,
      latchedScore: bestChallenger.score,
      rankedDigits,
    };
    EntryTriggerEngine.latches.set(latchKey, newLatch);

    return {
      selectedEntryDigit: newLatch.selectedEntryDigit,
      entryConfidence: newLatch.entryConfidence,
      validityWindowSeconds: 60,
      rankedDigits,
      isLocked: false,
      lockRemainingSeconds: 60,
    };
  }

  /**
   * Computes Touch-Aware Entry Trigger Intelligence (First Touch vs Subsequent Touch)
   */
  public static evaluateEntryTrigger(
    contract: ContractType,
    entryDigit: Digit | null,
    history: TickRecord[],
    currentTailDigit: Digit
  ): EntryTriggerIntelligence {
    if (entryDigit === null) {
      return {
        preferredTouch: 'INSUFFICIENT_HISTORY',
        triggerState: 'INSUFFICIENT_TRIGGER_HISTORY',
        instruction: 'Wait for a validated entry digit to qualify.',
        firstTouchWinRate: 0,
        firstTouchSample: 0,
        subsequentTouchWinRate: 0,
        subsequentTouchSample: 0,
        measuredMeanGap: 0,
        expectancyAdvantage: 0,
        wilsonLowerBound: 0,
        rankingModifier: 0,
      };
    }

    const spec = CONTRACT_SPECS[contract];
    const winningDigitsSet = new Set(spec.winningDigits);

    // Scan history to separate First Touch vs Subsequent Touch outcomes
    // First touch: Digit appeared after an absence of >= 3 ticks
    // Subsequent touch: Digit appeared within <= 2 ticks of a prior occurrence
    let firstTouchWins = 0;
    let firstTouchTotal = 0;
    let subsequentWins = 0;
    let subsequentTotal = 0;

    let ticksSinceLastOccurrence = 999;
    let gaps: number[] = [];

    for (let i = 0; i < history.length - 1; i++) {
      const current = history[i].digit;
      const next = history[i + 1].digit;

      if (current === entryDigit) {
        gaps.push(ticksSinceLastOccurrence);
        const isFirstTouch = ticksSinceLastOccurrence >= 3;

        if (isFirstTouch) {
          firstTouchTotal++;
          if (winningDigitsSet.has(next)) firstTouchWins++;
        } else {
          subsequentTotal++;
          if (winningDigitsSet.has(next)) subsequentWins++;
        }

        ticksSinceLastOccurrence = 0;
      } else {
        ticksSinceLastOccurrence++;
      }
    }

    const meanGap = gaps.length > 0 ? parseFloat((gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1)) : 10.0;

    const firstWinRate = firstTouchTotal > 0 ? parseFloat(((firstTouchWins / firstTouchTotal) * 100).toFixed(1)) : 0;
    const subsequentWinRate = subsequentTotal > 0 ? parseFloat(((subsequentWins / subsequentTotal) * 100).toFixed(1)) : 0;

    let preferredTouch: TouchClass = 'NO_MEASURED_DIFFERENCE';
    let rankingModifier = 0;

    if (firstTouchTotal >= 4 && subsequentTotal >= 4) {
      const diff = firstWinRate - subsequentWinRate;
      if (diff >= 5.0) {
        preferredTouch = 'FIRST_TOUCH';
        rankingModifier = Math.min(4, Math.max(1, Math.round(diff / 4)));
      } else if (diff <= -5.0) {
        preferredTouch = 'SUBSEQUENT_TOUCH';
        rankingModifier = Math.min(4, Math.max(1, Math.round(-diff / 4)));
      } else {
        preferredTouch = 'NO_MEASURED_DIFFERENCE';
        rankingModifier = 0;
      }
    } else if (firstTouchTotal >= 4 && subsequentTotal < 4) {
      preferredTouch = firstWinRate >= spec.theoreticalProbability * 100 ? 'FIRST_TOUCH' : 'NO_MEASURED_DIFFERENCE';
    } else if (subsequentTotal >= 4 && firstTouchTotal < 4) {
      preferredTouch = subsequentWinRate >= spec.theoreticalProbability * 100 ? 'SUBSEQUENT_TOUCH' : 'NO_MEASURED_DIFFERENCE';
    } else if (firstTouchTotal + subsequentTotal >= 4) {
      preferredTouch = 'NO_MEASURED_DIFFERENCE';
    } else {
      preferredTouch = 'INSUFFICIENT_HISTORY';
    }

    // Determine current real-time Trigger State
    // Is the current last tick equal to entryDigit?
    let triggerState: EntryTriggerState = 'ARMED';
    let instruction = `Wait for digit ${entryDigit} to appear.`;

    if (currentTailDigit === entryDigit) {
      // Entry digit has just hit!
      const currentGap = ticksSinceLastOccurrence;
      const isCurrentFirstTouch = currentGap >= 3;

      if (preferredTouch === 'FIRST_TOUCH') {
        if (isCurrentFirstTouch) {
          triggerState = 'ENTER_NOW';
          instruction = `ENTER NOW: First touch of digit ${entryDigit} confirmed.`;
        } else {
          triggerState = 'SKIP_NEXT_TOUCH';
          instruction = `SKIP: Subsequent touch detected. Wait for clean first touch of digit ${entryDigit}.`;
        }
      } else if (preferredTouch === 'SUBSEQUENT_TOUCH') {
        if (!isCurrentFirstTouch) {
          triggerState = 'ENTER_NOW';
          instruction = `ENTER NOW: Subsequent touch of digit ${entryDigit} confirmed.`;
        } else {
          triggerState = 'WAIT_FOR_SUBSEQUENT_TOUCH';
          instruction = `WAIT: First touch observed. Enter on the subsequent touch of digit ${entryDigit}.`;
        }
      } else {
        // No difference or insufficient history -> Standard Enter Now
        triggerState = 'ENTER_NOW';
        instruction = `ENTER NOW: Digit ${entryDigit} appeared.`;
      }
    } else {
      // Not yet on entry digit
      if (preferredTouch === 'FIRST_TOUCH') {
        triggerState = 'WAIT_FOR_FIRST_TOUCH';
        instruction = `ARMED: Load DBot. Execute immediately on FIRST touch of digit ${entryDigit}.`;
      } else if (preferredTouch === 'SUBSEQUENT_TOUCH') {
        triggerState = 'WAIT_FOR_SUBSEQUENT_TOUCH';
        instruction = `ARMED: Load DBot. Wait for digit ${entryDigit}, then execute on SUBSEQUENT touch.`;
      } else {
        triggerState = 'ARMED';
        instruction = `ARMED: Load DBot. Execute when digit ${entryDigit} appears.`;
      }
    }

    return {
      preferredTouch,
      triggerState,
      instruction,
      firstTouchWinRate: firstWinRate,
      firstTouchSample: firstTouchTotal,
      subsequentTouchWinRate: subsequentWinRate,
      subsequentTouchSample: subsequentTotal,
      measuredMeanGap: meanGap,
      expectancyAdvantage: parseFloat((Math.abs(firstWinRate - subsequentWinRate)).toFixed(1)),
      wilsonLowerBound: 65.0,
      rankingModifier,
    };
  }
}
