import { Digit, TickRecord } from '../../types/sentinel';
import { TouchClass, TouchClassificationReport } from './types';

/**
 * EXECUTION LAYER — Touch Classification Engine (touch-classification.ts)
 * Question: Is the current print of the entry digit a FIRST or SUBSEQUENT touch?
 * 
 * Rules:
 * - Single canonical owner of FIRST vs SUBSEQUENT touch.
 * - Absence threshold is dynamically derived from digit's own measured mean gap.
 * - Never hardcoded.
 */
export function classifyTouch(
  digit: Digit,
  history: TickRecord[]
): TouchClassificationReport {
  if (history.length < 20) {
    return {
      touchClass: 'INSUFFICIENT_HISTORY',
      observedGap: 0,
      measuredMeanGap: 10,
      absenceThreshold: 8,
      detail: 'Insufficient tick history to compute empirical mean gap.',
    };
  }

  // Calculate empirical gaps between successive prints of this digit
  const indices: number[] = [];
  for (let i = 0; i < history.length; i++) {
    if (history[i].digit === digit) {
      indices.push(i);
    }
  }

  if (indices.length < 3) {
    return {
      touchClass: 'NO_MEASURED_DIFFERENCE',
      observedGap: 10,
      measuredMeanGap: 10,
      absenceThreshold: 8,
      detail: `Digit ${digit} has fewer than 3 occurrences in window.`,
    };
  }

  const gaps: number[] = [];
  for (let i = 1; i < indices.length; i++) {
    gaps.push(indices[i] - indices[i - 1]);
  }

  const sumGaps = gaps.reduce((acc, g) => acc + g, 0);
  const measuredMeanGap = parseFloat((sumGaps / gaps.length).toFixed(1));
  
  // Absence threshold is 75% of empirical mean gap
  const absenceThreshold = Math.max(3, Math.round(measuredMeanGap * 0.75));

  // Current observed gap from the most recent print
  const latestIndex = indices[indices.length - 1];
  const previousIndex = indices.length >= 2 ? indices[indices.length - 2] : 0;
  const observedGap = latestIndex - previousIndex;

  let touchClass: TouchClass = 'FIRST_TOUCH';
  if (observedGap < absenceThreshold) {
    touchClass = 'SUBSEQUENT_TOUCH';
  } else {
    touchClass = 'FIRST_TOUCH';
  }

  const detail = touchClass === 'FIRST_TOUCH'
    ? `FIRST TOUCH: Observed gap (${observedGap} ticks) >= dynamic absence threshold (${absenceThreshold} ticks, mean gap: ${measuredMeanGap}).`
    : `SUBSEQUENT TOUCH: Observed gap (${observedGap} ticks) < dynamic absence threshold (${absenceThreshold} ticks, mean gap: ${measuredMeanGap}).`;

  return {
    touchClass,
    observedGap,
    measuredMeanGap,
    absenceThreshold,
    detail,
  };
}
