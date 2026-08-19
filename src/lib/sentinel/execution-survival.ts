import { Digit, ContractType, TickRecord } from '../../types/sentinel';
import { ExecutionSurvivalReport } from './types';

/**
 * EXECUTION LAYER — Sequence Survival Engine (execution-survival.ts - Level 2)
 * Question: If handed to a bot, how did the sequence behave before deteriorating?
 * 
 * Rules:
 * - Isolation: market × contract × entry digit
 * - Strictly causal (no look-ahead)
 * - Derives run 1-3 win rates, deterioration point, and average survival runs
 */
export function computeExecutionSurvival(
  market: string,
  contract: ContractType,
  entryDigit: Digit,
  history: TickRecord[]
): ExecutionSurvivalReport {
  if (history.length < 40) {
    return {
      market,
      contract,
      entryDigit,
      totalSequences: 0,
      run1WinRate: 50.0,
      run2WinRate: 50.0,
      run3WinRate: 50.0,
      deteriorationPoint: 3,
      averageSurvivalRuns: 3.0,
      survivalLabel: 'INSUFFICIENT_HISTORY',
      postEntryExpectancy: 0,
      detail: 'Insufficient sequences to evaluate multi-run survival.',
    };
  }

  const isOver = contract.startsWith('OVER');
  const barrier = parseInt(contract.split('_')[1], 10);
  const winningDigits = isOver 
    ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d > barrier) 
    : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d < barrier);

  let run1Wins = 0;
  let run1Total = 0;
  let run2Wins = 0;
  let run2Total = 0;
  let run3Wins = 0;
  let run3Total = 0;
  let totalRunsSum = 0;

  for (let i = 0; i < history.length - 4; i++) {
    if (history[i].digit === entryDigit) {
      run1Total++;
      const res1 = winningDigits.includes(history[i + 1].digit);
      if (res1) run1Wins++;

      run2Total++;
      const res2 = winningDigits.includes(history[i + 2].digit);
      if (res2) run2Wins++;

      run3Total++;
      const res3 = winningDigits.includes(history[i + 3].digit);
      if (res3) run3Wins++;

      let survivalCount = 0;
      if (res1) {
        survivalCount++;
        if (res2) {
          survivalCount++;
          if (res3) survivalCount++;
        }
      }
      totalRunsSum += Math.max(1, survivalCount);
    }
  }

  const run1WinRate = run1Total >= 4 ? parseFloat(((run1Wins / run1Total) * 100).toFixed(1)) : 50.0;
  const run2WinRate = run2Total >= 4 ? parseFloat(((run2Wins / run2Total) * 100).toFixed(1)) : 50.0;
  const run3WinRate = run3Total >= 4 ? parseFloat(((run3Wins / run3Total) * 100).toFixed(1)) : 50.0;

  const averageSurvivalRuns = run1Total >= 4 ? parseFloat((totalRunsSum / run1Total).toFixed(1)) : 3.0;

  // Deterioration point is when win rate drops by more than 12% from Run 1
  let deteriorationPoint = 3;
  if (run2WinRate < run1WinRate - 12) {
    deteriorationPoint = 1;
  } else if (run3WinRate < run1WinRate - 12) {
    deteriorationPoint = 2;
  } else {
    deteriorationPoint = 3;
  }

  let survivalLabel: 'STRONG' | 'MODERATE' | 'FRAGILE' | 'INSUFFICIENT_HISTORY' = 'MODERATE';
  if (run1Total < 4) survivalLabel = 'INSUFFICIENT_HISTORY';
  else if (deteriorationPoint >= 3 && run1WinRate >= 65) survivalLabel = 'STRONG';
  else if (deteriorationPoint <= 1 || run1WinRate < 45) survivalLabel = 'FRAGILE';

  const payoutFactor = isOver ? (10 / (10 - barrier - 1)) : (10 / barrier);
  const postEntryExpectancy = parseFloat(((run1WinRate / 100) * payoutFactor - 1).toFixed(2));

  const detail = `Bot Sequence Survival: Run 1 Win Rate = ${run1WinRate}%, Run 2 = ${run2WinRate}%, Run 3 = ${run3WinRate}%. Deterioration occurs at Run ${deteriorationPoint} (Max supported DBot limit: ${deteriorationPoint} runs).`;

  return {
    market,
    contract,
    entryDigit,
    totalSequences: run1Total,
    run1WinRate,
    run2WinRate,
    run3WinRate,
    deteriorationPoint,
    averageSurvivalRuns,
    survivalLabel,
    postEntryExpectancy,
    detail,
  };
}
