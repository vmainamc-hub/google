import { SetupGrade, EntryVerdict, EntryPointReport } from './types';

export type NormalizedSignalState = 
  | 'STRONG' 
  | 'VALID' 
  | 'VALID_WAIT_ENTRY' 
  | 'WATCH' 
  | 'EXPLORATORY' 
  | 'BLOCKED';

/**
 * PRESENTATION LAYER — Signal State Normalizer (signal-state.ts)
 * Question: How to translate multi-engine statuses into a clean, uniform presentation vocabulary?
 * 
 * Vocabulary:
 * - STRONG: Prime setup, cleared verdict, verified entry digit
 * - VALID: Good setup, cleared verdict
 * - VALID_WAIT_ENTRY: Qualified setup, but entry digit awaiting touch/print
 * - WATCH: Marginal setup or thin evidence
 * - EXPLORATORY: High score with thin history (<20 ticks)
 * - BLOCKED: Active danger or auto-block
 */
export function resolveSignalState(
  setupGrade: SetupGrade,
  entryVerdict: EntryVerdict,
  entryPoint: EntryPointReport,
  finalScore: number,
  sampleSize: number
): NormalizedSignalState {
  if (entryVerdict === 'BLOCKED' || setupGrade === 'UNUSABLE') {
    return 'BLOCKED';
  }

  if (sampleSize < 25 && finalScore >= 70) {
    return 'EXPLORATORY';
  }

  if (entryVerdict === 'WAIT' && finalScore >= 60) {
    return 'VALID_WAIT_ENTRY';
  }

  if (entryVerdict === 'CLEARED') {
    if (finalScore >= 80 && setupGrade === 'PRIME' && entryPoint.preferredEntryDigit !== null) {
      return 'STRONG';
    }
    if (finalScore >= 60) {
      return 'VALID';
    }
  }

  if (finalScore >= 45) {
    return 'WATCH';
  }

  return 'BLOCKED';
}
