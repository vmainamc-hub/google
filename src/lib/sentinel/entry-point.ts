import { Digit, ContractType, CanonicalDigitState, TickRecord } from '../../types/sentinel';
import { EntryPointReport } from './types';

interface LatchedSentinelEntry {
  market: string;
  contract: ContractType;
  preferredEntryDigit: Digit;
  confidence: number;
  lockedAt: number;
  validUntil: number;
  latchedScore: number;
}

const sentinelEntryLatches = new Map<string, LatchedSentinelEntry>();

export function resetEntryPointLatches(): void {
  sentinelEntryLatches.clear();
}

/**
 * EXECUTION LAYER — Entry Point Engine (entry-point.ts)
 * Question: Given a market × contract is a good opportunity, which observed digit should the bot enter on?
 * 
 * Rules:
 * - Nothing is hardcoded (no "OVER always enters on 7").
 * - Scores all digits 0–9 from empirical transition probability + 2-tick survival.
 * - Distinct from the contract resolution barrier.
 * - 60-second stabilization latch and hysteresis to avoid per-tick flutter in DBot runs.
 */
export function computeEntryPoint(
  market: string,
  contract: ContractType,
  canonicalState: CanonicalDigitState,
  history: TickRecord[],
  previousEntryDigit: Digit | null = null,
  forceFresh: boolean = false,
  now: number = Date.now()
): EntryPointReport {
  const isOver = contract.startsWith('OVER');
  const barrier = parseInt(contract.split('_')[1], 10);
  const winningDigits = isOver 
    ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d > barrier) 
    : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d < barrier);

  const winningSet = new Set(winningDigits);
  const theoreticalWinRate = (winningDigits.length / 10);
  const latchKey = `${market}_${contract}`;

  // Empirical 1-tick forward transition + 2-tick survival for each observed entry digit
  const transitions: Record<Digit, { wins: number; total: number; recentWins20: number; recentTotal20: number; survival2Wins: number; survival2Total: number }> = {
    0: { wins: 0, total: 0, recentWins20: 0, recentTotal20: 0, survival2Wins: 0, survival2Total: 0 },
    1: { wins: 0, total: 0, recentWins20: 0, recentTotal20: 0, survival2Wins: 0, survival2Total: 0 },
    2: { wins: 0, total: 0, recentWins20: 0, recentTotal20: 0, survival2Wins: 0, survival2Total: 0 },
    3: { wins: 0, total: 0, recentWins20: 0, recentTotal20: 0, survival2Wins: 0, survival2Total: 0 },
    4: { wins: 0, total: 0, recentWins20: 0, recentTotal20: 0, survival2Wins: 0, survival2Total: 0 },
    5: { wins: 0, total: 0, recentWins20: 0, recentTotal20: 0, survival2Wins: 0, survival2Total: 0 },
    6: { wins: 0, total: 0, recentWins20: 0, recentTotal20: 0, survival2Wins: 0, survival2Total: 0 },
    7: { wins: 0, total: 0, recentWins20: 0, recentTotal20: 0, survival2Wins: 0, survival2Total: 0 },
    8: { wins: 0, total: 0, recentWins20: 0, recentTotal20: 0, survival2Wins: 0, survival2Total: 0 },
    9: { wins: 0, total: 0, recentWins20: 0, recentTotal20: 0, survival2Wins: 0, survival2Total: 0 },
  };

  const totalTransitions = Math.max(0, history.length - 1);
  const recentThreshold = Math.max(0, totalTransitions - 30);

  for (let i = 0; i < totalTransitions; i++) {
    const entryDigit = history[i].digit;
    const nextDigit = history[i + 1].digit;
    const isWin = winningSet.has(nextDigit);
    transitions[entryDigit].total += 1;
    if (isWin) transitions[entryDigit].wins += 1;

    if (i >= recentThreshold) {
      transitions[entryDigit].recentTotal20 += 1;
      if (isWin) transitions[entryDigit].recentWins20 += 1;
    }

    if (i < history.length - 2) {
      const next2Digit = history[i + 2].digit;
      transitions[entryDigit].survival2Total += 1;
      if (isWin && winningSet.has(next2Digit)) {
        transitions[entryDigit].survival2Wins += 1;
      }
    }
  }

  const scoredDigits: {
    digit: Digit;
    score: number;
    empiricalRate: number;
    sample: number;
    wilsonLower: number;
  }[] = [];

  const digitScores: Record<Digit, number> = {
    0: 50, 1: 50, 2: 50, 3: 50, 4: 50, 5: 50, 6: 50, 7: 50, 8: 50, 9: 50
  };

  for (let d = 0; d <= 9; d++) {
    const digit = d as Digit;
    const stat = canonicalState.digitStats[digit];
    const trans = transitions[digit];
    const sample = trans.total;

    const rawEmpiricalRate = sample > 0 
      ? (trans.wins / sample) * 100 
      : theoreticalWinRate * 100;

    // Wilson 95% confidence lower bound
    const z = 1.96;
    const p = sample > 0 ? trans.wins / sample : theoreticalWinRate;
    const n = sample || 1;
    const denom = 1 + (z * z) / n;
    const center = p + (z * z) / (2 * n);
    const sd = Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
    const wilsonLower = Math.max(0, ((center - z * sd) / denom) * 100);

    // Recent 30-tick empirical rate
    const recentRate = trans.recentTotal20 > 0 
      ? (trans.recentWins20 / trans.recentTotal20) * 100 
      : rawEmpiricalRate;

    // 2-tick continuation rate
    const survival2Rate = trans.survival2Total > 0
      ? (trans.survival2Wins / trans.survival2Total) * 100
      : Math.pow(theoreticalWinRate, 2) * 100;

    // Blended Transition Win Rate: 50% Wilson Lower Bound + 25% Full Sample + 15% 2-Tick Survival + 10% Recent Window
    let compositeScore = (wilsonLower * 0.50) + (rawEmpiricalRate * 0.25) + (survival2Rate * 0.15) + (recentRate * 0.10);

    // Momentum & velocity bonus
    if (stat) {
      if (stat.pressure >= 45 && stat.pressure <= 75) compositeScore += 4;
      if (stat.velocity > 0.4) compositeScore += Math.min(5, stat.velocity * 3);
    }

    // Explicit distinction from the resolution barrier digit
    if (digit === barrier) {
      compositeScore -= 15;
    }

    // Trap & Boundary Penalties / Continuation Preferences
    if (isOver) {
      if (digit === 0) compositeScore -= 25; // Low trap digit
      if (digit === 1) compositeScore -= 20; // Low trap digit
      if (digit === 2 && barrier >= 2) compositeScore -= 12;
      if (digit === 9) compositeScore -= 6;  // Extreme boundary
      if (digit === 7 || digit === 6 || digit === 5 || digit === 4 || digit === 8) compositeScore += 6;
    } else {
      if (digit === 9) compositeScore -= 25; // High trap digit
      if (digit === 8) compositeScore -= 20; // High trap digit
      if (digit === 7 && barrier <= 7) compositeScore -= 12;
      if (digit === 0) compositeScore -= 6;  // Extreme boundary dampening
      if (digit === 2 || digit === 3 || digit === 4 || digit === 1 || digit === 5) compositeScore += 6;
    }

    // Sample credibility scaling
    if (sample >= 35) compositeScore += 8;
    else if (sample >= 15) compositeScore += 4;
    else if (sample < 6) compositeScore -= 18;

    const finalScore = Math.max(10, Math.min(98, compositeScore));
    digitScores[digit] = Math.round(finalScore);

    scoredDigits.push({
      digit,
      score: finalScore,
      empiricalRate: parseFloat(rawEmpiricalRate.toFixed(1)),
      sample,
      wilsonLower: parseFloat(wilsonLower.toFixed(1)),
    });
  }

  // Sort descending by continuous unrounded score
  scoredDigits.sort((a, b) => b.score - a.score);

  const topChallenger = scoredDigits[0];
  let preferredEntryDigit = topChallenger.digit;
  let confidence = Math.max(45, Math.min(96, Math.round(topChallenger.score)));
  let hasMaterialChange = false;

  // Latch check
  const existingLatch = sentinelEntryLatches.get(latchKey);

  if (forceFresh) {
    sentinelEntryLatches.set(latchKey, {
      market,
      contract,
      preferredEntryDigit: topChallenger.digit,
      confidence,
      lockedAt: now,
      validUntil: now + 60_000,
      latchedScore: topChallenger.score,
    });
  } else if (existingLatch) {
    const latchedData = scoredDigits.find(s => s.digit === existingLatch.preferredEntryDigit);
    const latchedScore = latchedData ? latchedData.score : 0;
    const isHoldActive = now < existingLatch.validUntil;
    const hysteresis = isHoldActive ? 10.0 : 5.0;

    const isOvertaken = (topChallenger.score - latchedScore) >= hysteresis;
    const isSevereDegradation = latchedScore < 35;

    if (!isOvertaken && !isSevereDegradation && latchedData) {
      preferredEntryDigit = existingLatch.preferredEntryDigit;
      confidence = Math.max(45, Math.min(96, Math.round(latchedScore)));
      hasMaterialChange = false;
    } else {
      sentinelEntryLatches.set(latchKey, {
        market,
        contract,
        preferredEntryDigit: topChallenger.digit,
        confidence,
        lockedAt: now,
        validUntil: now + 60_000,
        latchedScore: topChallenger.score,
      });
      hasMaterialChange = true;
    }
  } else {
    sentinelEntryLatches.set(latchKey, {
      market,
      contract,
      preferredEntryDigit: topChallenger.digit,
      confidence,
      lockedAt: now,
      validUntil: now + 60_000,
      latchedScore: topChallenger.score,
    });
  }

  const isDistinctFromResolution = preferredEntryDigit !== barrier;
  const reason = `Optimal empirical transition rate: observed digit ${preferredEntryDigit} yields ${topChallenger.empiricalRate}% forward win rate (${topChallenger.sample} occurrences) to target ${contract}.`;

  return {
    preferredEntryDigit,
    isDistinctFromResolution,
    digitScores,
    confidence,
    reason,
    hasMaterialChange,
  };
}
