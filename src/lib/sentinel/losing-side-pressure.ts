import { Digit, ContractType, CanonicalDigitState } from '../../types/sentinel';
import { LosingSidePressureReport, LosingPressureLevel } from './types';

/**
 * SECONDARY DIMENSION — Losing Side Pressure Engine (losing-side-pressure.ts)
 * Question: How hostile is the aggregated pool of losing digits right now?
 * 
 * Rules:
 * - Aggregates every losing digit into CALM / BUILDING / PRESSURED / HOSTILE.
 * - Hard-bounded multiplier: strictly between 0.72× and 1.03×.
 * - Single noisy digit cannot dominate the aggregate.
 */
export function computeLosingSidePressure(
  contract: ContractType,
  canonicalState: CanonicalDigitState
): LosingSidePressureReport {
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

  losingDigits.forEach(d => {
    const stat = canonicalState.digitStats[d];
    if (stat) {
      totalLosingShare += stat.percentage;
      if (stat.velocity > maxLosingVelocity) maxLosingVelocity = stat.velocity;
      consecutiveLosingSum += stat.consecutiveCount;
    }
  });

  const theoreticalLosingShare = losingDigits.length * 10.0;
  const losingShareDeviation = totalLosingShare - theoreticalLosingShare;

  let pressureScore = 50 + (losingShareDeviation * 4) + (maxLosingVelocity * 15) + (consecutiveLosingSum * 6);
  pressureScore = Math.max(0, Math.min(100, Math.round(pressureScore)));

  let pressureLevel: LosingPressureLevel = 'CALM';
  let pressureMultiplier = 1.0;

  if (pressureScore >= 75) {
    pressureLevel = 'HOSTILE';
    pressureMultiplier = 0.72;
  } else if (pressureScore >= 60) {
    pressureLevel = 'PRESSURED';
    pressureMultiplier = 0.82;
  } else if (pressureScore >= 45) {
    pressureLevel = 'BUILDING';
    pressureMultiplier = 0.92;
  } else {
    pressureLevel = 'CALM';
    pressureMultiplier = 1.03;
  }

  // Operator special hazard digit (1 for Over, 8 for Under)
  const specialRiskDigit: Digit = (isOver ? 1 : 8) as Digit;
  const specialStat = canonicalState.digitStats[specialRiskDigit];
  const specialRiskActive = specialStat ? (specialStat.consecutiveCount >= 2 || specialStat.velocity > 0.35) : false;

  const detail = `Losing digits (${losingDigits.join(',')}) represent ${totalLosingShare.toFixed(1)}% share (pressure: ${pressureLevel}, multiplier: ${pressureMultiplier}×).`;

  return {
    contract,
    losingDigits,
    winningDigits,
    aggregateLosingPressure: pressureScore,
    pressureLevel,
    pressureMultiplier,
    specialRiskDigit,
    specialRiskActive,
    detail,
  };
}
