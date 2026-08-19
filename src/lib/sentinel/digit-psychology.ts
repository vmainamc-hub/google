import { CanonicalDigitState } from '../../types/sentinel';
import { DigitPsychologyReport, DigitPsychologyStability } from './types';

/**
 * SECONDARY DIMENSION — Digit Psychology Engine (digit-psychology.ts)
 * Question: What is the canonical 1,000-tick role configuration and is it stable?
 * 
 * Rules:
 * - Roles earned from live empirical distribution, never assigned by rule.
 * - Recency window tests STABLE, STRENGTHENING, WEAKENING, ROTATING, INVALIDATED.
 * - Bounded modifier: ±3 points max.
 */
export function computeDigitPsychology(
  canonicalState: CanonicalDigitState
): DigitPsychologyReport {
  const greenDigit = canonicalState.greenDigit;
  const redDigit = canonicalState.redDigit;
  const secondGreenDigit = canonicalState.secondGreenDigit;
  const secondRedDigit = canonicalState.secondRedDigit;
  const mostIncreasingDigit = canonicalState.mostIncreasingDigit;
  const mostDecreasingDigit = canonicalState.mostDecreasingDigit;

  const greenStat = canonicalState.digitStats[greenDigit];
  const redStat = canonicalState.digitStats[redDigit];

  // Compare 50-tick recent frequency vs 1,000-tick lifetime percentage
  const greenRecentFreq = greenStat ? (greenStat.recentCount50 / 50) * 100 : 10.0;
  const greenLifetimePct = greenStat ? greenStat.percentage : 10.0;
  const greenDrift = greenRecentFreq - greenLifetimePct;

  let stability: DigitPsychologyStability = 'STABLE';
  let psychologyModifier = 0;

  if (greenDrift >= 3.0) {
    stability = 'STRENGTHENING';
    psychologyModifier = +3;
  } else if (greenDrift <= -3.5) {
    stability = 'WEAKENING';
    psychologyModifier = -2;
  } else if (mostIncreasingDigit !== greenDigit && (canonicalState.digitStats[mostIncreasingDigit]?.velocity || 0) > 0.4) {
    stability = 'ROTATING';
    psychologyModifier = -1;
  } else if (canonicalState.entropy > 0.95) {
    stability = 'INVALIDATED';
    psychologyModifier = -3;
  } else {
    stability = 'STABLE';
    psychologyModifier = +1;
  }

  const detail = `Canonical Configuration: Green = ${greenDigit} (${greenLifetimePct.toFixed(1)}%), Red = ${redDigit} (${redStat ? redStat.percentage.toFixed(1) : 10}%). Stability: ${stability} (drift: ${greenDrift >= 0 ? '+' : ''}${greenDrift.toFixed(1)}%).`;

  return {
    greenDigit,
    redDigit,
    secondGreenDigit,
    secondRedDigit,
    mostIncreasingDigit,
    mostDecreasingDigit,
    stability,
    psychologyModifier,
    detail,
  };
}
