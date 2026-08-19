import { Digit, ContractType, CanonicalDigitState } from '../../types/sentinel';
import { OperatorSpecialDigitsReport } from './types';

/**
 * SECONDARY DIMENSION — Operator Special Risk Digits Engine (operator-special-digits.ts)
 * Question: Is the critical operator hazard digit (1 for Over, 8 for Under) showing anomalous clustering?
 * 
 * Rules:
 * - Always negative or zero penalty (0 to -6 points).
 * - Encodes operator domain insight without creating repetitive intrusive UI popups.
 */
export function evaluateOperatorSpecialDigits(
  contract: ContractType,
  canonicalState: CanonicalDigitState
): OperatorSpecialDigitsReport {
  const isOver = contract.startsWith('OVER');
  const specialDigit: Digit = (isOver ? 1 : 8) as Digit;
  const stat = canonicalState.digitStats[specialDigit];

  if (!stat) {
    return {
      specialDigit,
      isActive: false,
      penaltyPoints: 0,
      consecutiveOccurrences: 0,
      recentBurstCount: 0,
      detail: `Special digit ${specialDigit} is quiescent.`,
    };
  }

  const consecutiveOccurrences = stat.consecutiveCount;
  const recentBurstCount = stat.recentCount20;
  const velocity = stat.velocity;

  let penaltyPoints = 0;
  let isActive = false;

  if (consecutiveOccurrences >= 2 || recentBurstCount >= 4 || velocity >= 0.4) {
    isActive = true;
    if (consecutiveOccurrences >= 3 || recentBurstCount >= 6) {
      penaltyPoints = -6;
    } else if (consecutiveOccurrences >= 2 || recentBurstCount >= 4) {
      penaltyPoints = -4;
    } else {
      penaltyPoints = -2;
    }
  }

  const detail = isActive
    ? `Operator Special Hazard Digit ${specialDigit} is active (burst: ${recentBurstCount}/20, consecutive: ${consecutiveOccurrences}, penalty: ${penaltyPoints} pts).`
    : `Special hazard digit ${specialDigit} is calm (normal dispersion).`;

  return {
    specialDigit,
    isActive,
    penaltyPoints,
    consecutiveOccurrences,
    recentBurstCount,
    detail,
  };
}
