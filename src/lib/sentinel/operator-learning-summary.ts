import { OperatorLearningSummary } from './types';
import { tradeFeedbackStore } from './trade-feedback';
import { operatorLearning } from './operator-learning';

/**
 * LEARNING & FEEDBACK — Presentation Summary Aggregator (operator-learning-summary.ts)
 * Question: How to present operator learning metrics to the operator clearly?
 * 
 * Rules:
 * - Pure read-only presentation aggregation.
 * - Computes no new maths; persists nothing.
 */
export function getOperatorLearningSummary(): OperatorLearningSummary {
  const confirmedTrades = tradeFeedbackStore.getConfirmedTrades();
  const observations = tradeFeedbackStore.getObservations();
  const hypotheses = operatorLearning.getHypotheses();

  const validatedPatternsCount = hypotheses.filter(h => h.status === 'VALIDATED' || h.status === 'SUPPORTED').length;
  const activeHypothesesCount = hypotheses.length;

  let validatedWins = 0;
  let validatedTotal = 0;

  hypotheses.forEach(h => {
    if (h.status === 'VALIDATED' || h.status === 'SUPPORTED') {
      validatedTotal += h.sampleCount;
      validatedWins += Math.round((h.winRate / 100) * h.sampleCount);
    }
  });

  const winRateOnValidatedTrades = validatedTotal > 0
    ? parseFloat(((validatedWins / validatedTotal) * 100).toFixed(1))
    : 0;

  return {
    totalConfirmedTrades: confirmedTrades.length,
    totalObservations: observations.length,
    activeHypothesesCount,
    validatedPatternsCount,
    winRateOnValidatedTrades,
    hypotheses,
  };
}
