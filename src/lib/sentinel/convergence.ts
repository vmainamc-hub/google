import { ConvergenceReport, DirectionReport, DigitPsychologyReport, EntryTriggerReport, SetupReport } from './types';

/**
 * SECONDARY DIMENSION — Multi-Dimensional Convergence Engine (convergence.ts)
 * Question: Are all independent evidence dimensions pointing in the same direction?
 * 
 * Rules:
 * - Purely explanatory transformation of readings already produced.
 * - Influence strictly capped at ±2 points.
 */
export function computeConvergence(
  direction: DirectionReport,
  psychology: DigitPsychologyReport,
  entryTrigger: EntryTriggerReport,
  setup: SetupReport,
  persistenceScore: number
): ConvergenceReport {
  const distributionChange = direction.score >= 60;
  const psychologyVerdict = psychology.psychologyModifier > 0;
  const priceAction = setup.realisedEdgePct > 0;
  const entryValidation = entryTrigger.triggerState === 'ARMED' || entryTrigger.triggerState === 'ENTER_NOW';
  const persistence = persistenceScore >= 60;

  const dimensions = [
    distributionChange,
    psychologyVerdict,
    priceAction,
    entryValidation,
    persistence,
  ];

  const alignmentCount = dimensions.filter(Boolean).length;
  const convergenceScore = Math.round((alignmentCount / 5) * 100);

  let convergenceModifier = 0;
  if (alignmentCount === 5) convergenceModifier = +2;
  else if (alignmentCount === 4) convergenceModifier = +1;
  else if (alignmentCount <= 1) convergenceModifier = -2;
  else if (alignmentCount === 2) convergenceModifier = -1;

  const detail = `Multi-Dimensional Convergence: ${alignmentCount}/5 dimensions aligned (${convergenceScore}%, modifier: ${convergenceModifier >= 0 ? '+' : ''}${convergenceModifier} pts).`;

  return {
    convergenceScore,
    convergenceModifier,
    dimensionsAligned: {
      distributionChange,
      psychologyVerdict,
      priceAction,
      entryValidation,
      persistence,
    },
    alignmentCount,
    detail,
  };
}
