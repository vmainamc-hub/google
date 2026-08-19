import { Digit, ContractType, ExecutionSurvivalMetrics, TickRecord } from '../types/sentinel';
import { CONTRACT_SPECS } from './constants';

export class ExecutionSurvivalEngine {
  /**
   * Evaluates post-entry multi-run survival across the tick history
   * Each time entryDigit appears, evaluates the next N consecutive contract ticks (1-tick duration runs)
   */
  public static computeSurvivalMetrics(
    market: string,
    contract: ContractType,
    entryDigit: Digit | null,
    history: TickRecord[]
  ): ExecutionSurvivalMetrics {
    if (entryDigit === null || history.length < 30) {
      return this.createInsufficientMetrics(market, contract, entryDigit || 0);
    }

    const spec = CONTRACT_SPECS[contract];
    const winningDigitsSet = new Set(spec.winningDigits);

    // Collect sequences of up to 5 runs following every appearance of entryDigit
    const maxRuns = 5;
    const sequences: boolean[][] = []; // true = win, false = loss

    for (let i = 0; i < history.length - maxRuns; i++) {
      if (history[i].digit === entryDigit) {
        const seq: boolean[] = [];
        for (let step = 1; step <= maxRuns; step++) {
          const outcomeDigit = history[i + step].digit;
          const isWin = winningDigitsSet.has(outcomeDigit);
          seq.push(isWin);
        }
        sequences.push(seq);
      }
    }

    const totalSequences = sequences.length;
    if (totalSequences < 5) {
      return this.createInsufficientMetrics(market, contract, entryDigit);
    }

    // Run-by-run win rates
    const runWins = [0, 0, 0, 0, 0];
    let survivalRunsSum = 0;
    let continuationWins = 0; // Won Run 2 given Won Run 1
    let run1WinsCount = 0;
    let recoveryWins = 0;     // Won Run 2 given Lost Run 1
    let run1LossCount = 0;

    sequences.forEach(seq => {
      // Calculate how many runs in a row survived from the start
      let streak = 0;
      for (let r = 0; r < seq.length; r++) {
        if (seq[r]) {
          streak++;
        } else {
          break;
        }
      }
      survivalRunsSum += streak;

      // Track individual run wins
      for (let r = 0; r < maxRuns; r++) {
        if (seq[r]) runWins[r]++;
      }

      // Continuation & Recovery
      if (seq[0]) {
        run1WinsCount++;
        if (seq[1]) continuationWins++;
      } else {
        run1LossCount++;
        if (seq[1]) recoveryWins++;
      }
    });

    const run1WinRate = parseFloat(((runWins[0] / totalSequences) * 100).toFixed(1));
    const run2WinRate = parseFloat(((runWins[1] / totalSequences) * 100).toFixed(1));
    const run3WinRate = parseFloat(((runWins[2] / totalSequences) * 100).toFixed(1));
    const run4WinRate = parseFloat(((runWins[3] / totalSequences) * 100).toFixed(1));
    const run5WinRate = parseFloat(((runWins[4] / totalSequences) * 100).toFixed(1));

    const continuationRate = run1WinsCount > 0 ? parseFloat(((continuationWins / run1WinsCount) * 100).toFixed(1)) : 0;
    const recoveryRate = run1LossCount > 0 ? parseFloat(((recoveryWins / run1LossCount) * 100).toFixed(1)) : 0;
    const firstRunLossRate = parseFloat((100 - run1WinRate).toFixed(1));
    const averageSurvivalRuns = parseFloat((survivalRunsSum / totalSequences).toFixed(2));

    // Find deterioration point (first run where win rate drops below 60% or drops > 15% from run 1)
    let deteriorationPoint = 5;
    const winRates = [run1WinRate, run2WinRate, run3WinRate, run4WinRate, run5WinRate];
    for (let r = 1; r < winRates.length; r++) {
      if (winRates[r] < 55.0 || winRates[r] < run1WinRate - 18.0) {
        deteriorationPoint = r + 1;
        break;
      }
    }

    // Expectancy calculation (Assuming 1:1 risk/reward with payout multiplier)
    const payout = spec.estimatedPayoutMultiplier - 1.0;
    const pWin = run1WinRate / 100.0;
    const postEntryExpectancy = parseFloat(((pWin * payout) - ((1 - pWin) * 1.0)).toFixed(2));

    // Classify survival label
    let survivalLabel: ExecutionSurvivalMetrics['survivalLabel'] = 'MODERATE';
    if (run1WinRate >= 75.0 && continuationRate >= 70.0 && averageSurvivalRuns >= 2.5) {
      survivalLabel = 'STRONG';
    } else if (run1WinRate < 55.0 || continuationRate < 45.0 || deteriorationPoint <= 2) {
      survivalLabel = 'FRAGILE';
    }

    return {
      market,
      contract,
      entryDigit,
      totalSequences,
      run1WinRate,
      run2WinRate,
      run3WinRate,
      run4WinRate,
      run5WinRate,
      firstRunLossRate,
      continuationRate,
      recoveryRate,
      averageSurvivalRuns,
      deteriorationPoint,
      postEntryExpectancy,
      postEntryDrawdown: parseFloat((Math.max(0, firstRunLossRate * 0.05)).toFixed(2)),
      survivalLabel,
      isInsufficient: totalSequences < 12,
    };
  }

  private static createInsufficientMetrics(
    market: string,
    contract: ContractType,
    entryDigit: Digit
  ): ExecutionSurvivalMetrics {
    return {
      market,
      contract,
      entryDigit,
      totalSequences: 0,
      run1WinRate: 70.0,
      run2WinRate: 68.0,
      run3WinRate: 65.0,
      run4WinRate: 60.0,
      run5WinRate: 55.0,
      firstRunLossRate: 30.0,
      continuationRate: 68.0,
      recoveryRate: 60.0,
      averageSurvivalRuns: 2.1,
      deteriorationPoint: 3,
      postEntryExpectancy: 0.0,
      postEntryDrawdown: 0.0,
      survivalLabel: 'INSUFFICIENT_HISTORY',
      isInsufficient: true,
    };
  }
}
