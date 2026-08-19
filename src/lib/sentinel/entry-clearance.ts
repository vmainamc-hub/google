import { SetupReport, DangerReport, CombinationLearningReport, EntryClearanceReport, EntryVerdict, EntryTriggerReport } from './types';

/**
 * STAGE 3 — Entry Clearance Engine (entry-clearance.ts)
 * Question: Given everything above, do we actually clear entry?
 * 
 * Verdicts:
 * - CLEARED: All safety & edge conditions confirmed
 * - WAIT: Safe, but awaiting trigger touch or evidence maturity
 * - BLOCKED: Active danger or auto-block rules out trade
 */
export function assessEntryClearance(
  setup: SetupReport,
  danger: DangerReport,
  combo: CombinationLearningReport,
  entryTrigger?: EntryTriggerReport
): EntryClearanceReport {
  const blockingReasons: string[] = [];
  const waitingReasons: string[] = [];
  const clearedFactors: string[] = [];

  // 1. Auto-Block / Hard Danger Gate
  const dangerRequirementMet = !danger.isHardBlocked && danger.autoBlock.length === 0 && danger.overallDangerScore < 65;
  if (!dangerRequirementMet) {
    if (danger.autoBlock.length > 0) {
      blockingReasons.push(`Auto-blocked: ${danger.autoBlock.map(c => c.label).join('; ')}`);
    } else {
      blockingReasons.push(`Excessive overall danger score (${danger.overallDangerScore}/100)`);
    }
  } else {
    clearedFactors.push(`Danger level within acceptable boundaries (${danger.overallDangerScore}/100)`);
  }

  // 2. Setup Score & Grade Gate
  if (setup.grade === 'UNUSABLE' || setup.setupScore < 30) {
    blockingReasons.push(`Setup score below viable execution threshold (${setup.setupScore}/100 - ${setup.grade})`);
  } else if (setup.grade === 'POOR') {
    waitingReasons.push(`Setup grade is POOR (${setup.setupScore}/100); awaiting positive score acceleration`);
  } else {
    clearedFactors.push(`Setup score qualified (${setup.setupScore}/100 - ${setup.grade})`);
  }

  // 3. Evidence Maturity Gate
  const evidenceMaturityRequirementMet = setup.evidenceMaturity >= 0.25;
  if (!evidenceMaturityRequirementMet) {
    waitingReasons.push(`Evidence maturity thin (${(setup.evidenceMaturity * 100).toFixed(0)}%); accumulating tick samples`);
  } else {
    clearedFactors.push(`Evidence maturity confirmed (${(setup.evidenceMaturity * 100).toFixed(0)}%)`);
  }

  // 4. Trigger State Gate
  let triggerRequirementMet = true;
  if (entryTrigger) {
    if (entryTrigger.triggerState === 'SKIP_NEXT_TOUCH') {
      waitingReasons.push(`Entry trigger is SKIP_NEXT_TOUCH; awaiting cluster reset`);
      triggerRequirementMet = false;
    } else if (entryTrigger.triggerState === 'WAIT_FOR_FIRST_TOUCH' || entryTrigger.triggerState === 'WAIT_FOR_SUBSEQUENT_TOUCH') {
      waitingReasons.push(`Awaiting designated ${entryTrigger.preferredTouch.replace(/_/g, ' ')} print`);
      triggerRequirementMet = false;
    } else if (entryTrigger.triggerState === 'INSUFFICIENT_TRIGGER_HISTORY') {
      waitingReasons.push(`Trigger history building; awaiting touch classification`);
      triggerRequirementMet = false;
    } else {
      clearedFactors.push(`Entry trigger ARMED / ENTER_NOW on ${entryTrigger.preferredTouch.replace(/_/g, ' ')}`);
    }
  }

  // 5. Combination Learning Gate
  const comboRequirementMet = !combo.hasSufficientSample || combo.wilsonLowerBound >= 45.0;
  if (combo.hasSufficientSample && combo.wilsonLowerBound < 40.0) {
    blockingReasons.push(`Granular combo history shows persistent underperformance (Wilson lower bound ${combo.wilsonLowerBound}%)`);
  }

  // Determine Verdict
  let verdict: EntryVerdict = 'BLOCKED';
  if (blockingReasons.length > 0) {
    verdict = 'BLOCKED';
  } else if (waitingReasons.length > 0 || !triggerRequirementMet) {
    verdict = 'WAIT';
  } else {
    verdict = 'CLEARED';
  }

  const cleared = verdict === 'CLEARED';

  // Build Single-Sentence Verdict
  let verdictSentence = '';
  if (verdict === 'CLEARED') {
    verdictSentence = `CLEARED FOR ENTRY: ${setup.grade} setup (${setup.setupScore}/100) with confirmed directional consensus and controlled risk profile.`;
  } else if (verdict === 'WAIT') {
    verdictSentence = `WAIT FOR CONDITIONS: ${waitingReasons.join('; ')}.`;
  } else {
    verdictSentence = `ENTRY BLOCKED: ${blockingReasons.join('; ')}.`;
  }

  return {
    verdict,
    cleared,
    blockingReasons,
    waitingReasons,
    clearedFactors,
    evidenceMaturityRequirementMet,
    triggerRequirementMet,
    dangerRequirementMet,
    comboRequirementMet,
    verdictSentence,
  };
}
