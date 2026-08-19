import { Digit } from '../../types/sentinel';
import { EntryPointReport, EntryTriggerReport, ExecutionInstructionReport, TouchClass } from './types';

/**
 * EXECUTION LAYER — Execution Instruction Conflict Resolver (execution-instruction.ts)
 * Question: How to resolve Entry Point ("which digit to wait for") and Entry Trigger ("which print to act on")
 * into exactly ONE non-contradictory instruction for the operator and DBot?
 * 
 * Rules:
 * - Pure conflict resolver (computes no new maths)
 * - Single source of truth for all UI action badges and DBot XML payloads
 */
export function resolveExecutionInstruction(
  entryPoint: EntryPointReport,
  entryTrigger: EntryTriggerReport
): ExecutionInstructionReport {
  const entryDigit = entryPoint.preferredEntryDigit;
  const touchRule = entryTrigger.preferredTouch;
  const triggerState = entryTrigger.triggerState;

  if (entryDigit === null) {
    return {
      unifiedInstruction: 'STAND DOWN: No statistically validated entry digit currently active.',
      actionCode: 'STAND_DOWN',
      entryDigit: null,
      touchRule: 'INSUFFICIENT_HISTORY',
      conflictResolved: false,
      explanation: 'Market is lacking a valid entry candidate.',
    };
  }

  let unifiedInstruction = '';
  let actionCode: 'ENTER_NOW' | 'WAIT_DIGIT' | 'WAIT_TOUCH' | 'SKIP_TOUCH' | 'ARMED' | 'STAND_DOWN' = 'ARMED';
  let conflictResolved = false;

  if (triggerState === 'ENTER_NOW') {
    unifiedInstruction = `EXECUTE TRADE NOW: Enter on digit ${entryDigit} (${touchRule.replace(/_/g, ' ')})`;
    actionCode = 'ENTER_NOW';
  } else if (triggerState === 'SKIP_NEXT_TOUCH') {
    unifiedInstruction = `SKIP THIS PRINT: Digit ${entryDigit} printed as subsequent touch; wait for absence reset.`;
    actionCode = 'SKIP_TOUCH';
    conflictResolved = true;
  } else if (triggerState === 'WAIT_FOR_FIRST_TOUCH') {
    unifiedInstruction = `WAIT FOR FIRST TOUCH: Arm bot to trigger when digit ${entryDigit} prints after absence.`;
    actionCode = 'WAIT_TOUCH';
  } else if (triggerState === 'WAIT_FOR_SUBSEQUENT_TOUCH') {
    unifiedInstruction = `WAIT FOR CONFIRMATION: Arm bot to trigger on 2nd print of digit ${entryDigit}.`;
    actionCode = 'WAIT_TOUCH';
  } else {
    unifiedInstruction = `ARMED: Awaiting digit ${entryDigit} on ${touchRule.replace(/_/g, ' ')}.`;
    actionCode = 'ARMED';
  }

  return {
    unifiedInstruction,
    actionCode,
    entryDigit,
    touchRule,
    conflictResolved,
    explanation: `Resolved from entry digit ${entryDigit} and trigger state ${triggerState}.`,
  };
}
