import { Digit, ContractType, TickRecord } from '../../types/sentinel';
import { TouchClass, EntryTriggerState, EntryTriggerReport } from './types';
import { classifyTouch } from './touch-classification';

/**
 * EXECUTION LAYER — Entry Trigger Engine (entry-trigger.ts - Level 2.5)
 * Question: Which print of the entry digit should the operator act on?
 * 
 * Rules:
 * - Compares First Touch vs Subsequent Touch cohorts
 * - Bounded to ±4 ranking points
 * - Refuses to invent preference when not separated by >3% (reports NO_MEASURED_DIFFERENCE)
 */
export function evaluateEntryTrigger(
  market: string,
  contract: ContractType,
  entryDigit: Digit,
  history: TickRecord[]
): EntryTriggerReport {
  if (history.length < 30) {
    return {
      preferredTouch: 'INSUFFICIENT_HISTORY',
      triggerState: 'INSUFFICIENT_TRIGGER_HISTORY',
      firstTouchWinRate: 50.0,
      firstTouchSample: 0,
      subsequentTouchWinRate: 50.0,
      subsequentTouchSample: 0,
      rankingModifier: 0,
      detail: 'Insufficient history for touch cohort segmentation.',
    };
  }

  const isOver = contract.startsWith('OVER');
  const barrier = parseInt(contract.split('_')[1], 10);
  const winningDigits = isOver 
    ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d > barrier) 
    : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d < barrier);

  let firstWins = 0;
  let firstTotal = 0;
  let subWins = 0;
  let subTotal = 0;

  const currentClassification = classifyTouch(entryDigit, history);
  const absenceThreshold = currentClassification.absenceThreshold;

  let lastSeenIndex = -999;

  for (let i = 0; i < history.length - 1; i++) {
    if (history[i].digit === entryDigit) {
      const gap = i - lastSeenIndex;
      const isFirst = gap >= absenceThreshold;
      const nextDigit = history[i + 1].digit;
      const isWin = winningDigits.includes(nextDigit);

      if (isFirst) {
        firstTotal++;
        if (isWin) firstWins++;
      } else {
        subTotal++;
        if (isWin) subWins++;
      }

      lastSeenIndex = i;
    }
  }

  const firstTouchWinRate = firstTotal >= 3 ? parseFloat(((firstWins / firstTotal) * 100).toFixed(1)) : 50.0;
  const subsequentTouchWinRate = subTotal >= 3 ? parseFloat(((subWins / subTotal) * 100).toFixed(1)) : 50.0;

  let preferredTouch: TouchClass = 'NO_MEASURED_DIFFERENCE';
  let rankingModifier = 0;

  const spread = firstTouchWinRate - subsequentTouchWinRate;
  if (Math.abs(spread) >= 4.0 && firstTotal >= 4 && subTotal >= 4) {
    if (spread > 0) {
      preferredTouch = 'FIRST_TOUCH';
      rankingModifier = Math.min(4, Math.max(1, Math.round(spread * 0.4)));
    } else {
      preferredTouch = 'SUBSEQUENT_TOUCH';
      rankingModifier = Math.min(4, Math.max(1, Math.round(Math.abs(spread) * 0.4)));
    }
  } else {
    preferredTouch = 'NO_MEASURED_DIFFERENCE';
    rankingModifier = 0;
  }

  // Trigger state based on latest tick
  const latestTick = history[history.length - 1];
  let triggerState: EntryTriggerState = 'ARMED';

  if (latestTick.digit === entryDigit) {
    if (preferredTouch === 'FIRST_TOUCH' && currentClassification.touchClass === 'FIRST_TOUCH') {
      triggerState = 'ENTER_NOW';
    } else if (preferredTouch === 'SUBSEQUENT_TOUCH' && currentClassification.touchClass === 'SUBSEQUENT_TOUCH') {
      triggerState = 'ENTER_NOW';
    } else if (preferredTouch === 'FIRST_TOUCH' && currentClassification.touchClass === 'SUBSEQUENT_TOUCH') {
      triggerState = 'SKIP_NEXT_TOUCH';
    } else {
      triggerState = 'ENTER_NOW';
    }
  } else {
    triggerState = preferredTouch === 'FIRST_TOUCH' ? 'WAIT_FOR_FIRST_TOUCH' : 'WAIT_FOR_SUBSEQUENT_TOUCH';
  }

  const detail = preferredTouch === 'FIRST_TOUCH'
    ? `FIRST TOUCH favored (+${spread.toFixed(1)}% win rate advantage: ${firstTouchWinRate}% vs ${subsequentTouchWinRate}%, modifier: +${rankingModifier}).`
    : preferredTouch === 'SUBSEQUENT_TOUCH'
    ? `SUBSEQUENT TOUCH favored (+${Math.abs(spread).toFixed(1)}% win rate advantage: ${subsequentTouchWinRate}% vs ${firstTouchWinRate}%, modifier: +${rankingModifier}).`
    : `No statistical advantage between touches (${firstTouchWinRate}% vs ${subsequentTouchWinRate}%).`;

  return {
    preferredTouch,
    triggerState,
    firstTouchWinRate,
    firstTouchSample: firstTotal,
    subsequentTouchWinRate,
    subsequentTouchSample: subTotal,
    rankingModifier,
    detail,
  };
}
