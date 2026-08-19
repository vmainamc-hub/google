import { RelativeEdgeReport } from './types';

/**
 * SECONDARY DIMENSION — Relative Edge Comparator (relative-edge.ts)
 * Question: Is this the BEST opportunity right now compared to alternatives?
 * 
 * Rules:
 * - relativeEdge = candidateRiskAdjustedEdge - bestAlternativeComparableEdge
 * - Lowest danger is not double-counted; danger is already priced into risk-adjusted edge.
 */
export function computeRelativeEdge(
  candidateRiskAdjustedEdge: number,
  bestAlternativeEdge: number,
  runnerUpMarket: string,
  runnerUpContract: string
): RelativeEdgeReport {
  const relativeEdge = parseFloat((candidateRiskAdjustedEdge - bestAlternativeEdge).toFixed(1));

  let relativeEdgeLabel: 'DECISIVE' | 'MODERATE' | 'SLIGHT' | 'NONE' = 'NONE';
  if (relativeEdge >= 6.0) relativeEdgeLabel = 'DECISIVE';
  else if (relativeEdge >= 3.0) relativeEdgeLabel = 'MODERATE';
  else if (relativeEdge >= 1.0) relativeEdgeLabel = 'SLIGHT';
  else relativeEdgeLabel = 'NONE';

  const runnerUpDescription = bestAlternativeEdge > 0
    ? `Runner-up: ${runnerUpMarket} on ${runnerUpContract} (Edge: ${bestAlternativeEdge}%)`
    : 'No comparable competitor above threshold.';

  return {
    candidateRiskAdjustedEdge,
    bestAlternativeComparableEdge: bestAlternativeEdge,
    relativeEdge,
    relativeEdgeLabel,
    runnerUpDescription,
  };
}
