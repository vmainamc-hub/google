import { 
  ContractType, 
  CanonicalDigitState, 
  MarketRegime, 
  TickRecord, 
  LosingSideAssessment, 
  MarketSimulatorStats 
} from '../../types/sentinel';
import { SentinelCandidateReport } from './types';
import { computeDirection } from './direction';
import { composeDanger } from './danger';
import { computeSetup } from './setup';
import { combinationLearning } from './combination-learning';
import { assessEntryClearance } from './entry-clearance';
import { computeEntryPoint } from './entry-point';
import { classifyTouch } from './touch-classification';
import { evaluateEntryTrigger } from './entry-trigger';
import { computeExecutionSurvival } from './execution-survival';
import { executionIntegration } from './execution-integration';
import { resolveExecutionInstruction } from './execution-instruction';
import { contractPsychology } from './digit-psychology';
import { computePressureField, PRESSURE_WINDOW, PRESSURE_SUB } from '../precision-edge-v2/pressure-engine';
import { computeLosingSidePressure } from './losing-side-pressure';
import { evaluateOperatorSpecialDigits } from './operator-special-digits';
import { computeConvergence } from './convergence';
import { computeRelativeEdge } from './relative-edge';
import { scanMemory } from './scan-memory';
import { operatorLearning } from './operator-learning';
import { resolveSignalState } from './signal-state';
import { CONTRACT_SPECS, SUPPORTED_MARKETS } from '../constants';
import { 
  resolveLeaderLock, 
  LeaderLockState, 
  DEFAULT_LEADER_LOCK_CONFIG, 
  LeaderLockCandidateInput 
} from '../apex/leader-lock';
import { observationLayer } from './observation-layer';

// Module-level leader-lock state across pipeline execution cycles
let pipelineLeaderLockState: LeaderLockState | null = null;

export function resetPipelineLeaderLock(): void {
  pipelineLeaderLockState = null;
}

export function getPipelineLeaderLockState(): LeaderLockState | null {
  return pipelineLeaderLockState;
}

export interface PipelineCandidateInput {
  market: string;
  contract: ContractType;
  canonicalState: CanonicalDigitState;
  losingSide: LosingSideAssessment;
  history: TickRecord[];
  regime?: MarketRegime;
  simulatorStats?: MarketSimulatorStats | null;
  latencyMs?: number;
  recentConsecutiveLosses?: number;
}

/**
 * MASTER ORCHESTRATION PIPELINE — Sentinel Engine (pipeline.ts)
 * 
 * Sequentially executes the full 23-module staged pipeline for every market × contract candidate.
 * Returns typed, fully attributed SentinelCandidateReports.
 */
export function runSentinelPipeline(
  inputs: PipelineCandidateInput[],
  forceFresh: boolean = false
): SentinelCandidateReport[] {
  // Pre-pass: Evaluate each candidate sequentially
  const rawReports: {
    report: SentinelCandidateReport;
    riskAdjustedEdge: number;
  }[] = [];

  for (const input of inputs) {
    const { 
      market, 
      contract, 
      canonicalState, 
      losingSide, 
      history, 
      regime = 'CALM',
      simulatorStats,
      latencyMs = 0,
      recentConsecutiveLosses = 0 
    } = input;

    const contractMeta = CONTRACT_SPECS[contract];
    const marketMeta = SUPPORTED_MARKETS.find(m => m.symbol === market);
    const marketDisplayName = marketMeta ? marketMeta.displayName : market;
    const isOver = contract.startsWith('OVER');
    const barrier = contractMeta.barrier;
    const theoreticalWinRate = isOver ? (10 - barrier - 1) * 10 : barrier * 10;

    const sampleN = simulatorStats?.totalTrades || canonicalState.totalTicks;
    const lifetimeWinRate = simulatorStats?.winRate || (isOver ? 72.0 : 68.0);
    const recentWinRate = simulatorStats?.rolling20m?.winRate || lifetimeWinRate;

    // 1. Stage 1 — Direction Engine
    const recentQuoteTicks = history.slice(-50).map(t => t.quote);
    const directionStage = computeDirection(market, contract, canonicalState, regime, recentQuoteTicks);

    // 2. Stage 2a — Danger Composition
    const dangerStage = composeDanger(
      market,
      contract,
      canonicalState,
      losingSide,
      regime,
      recentConsecutiveLosses,
      latencyMs
    );

    // 3. Stage 2 — Setup Score
    const setupStage = computeSetup(
      directionStage,
      dangerStage,
      sampleN,
      lifetimeWinRate,
      recentWinRate,
      theoreticalWinRate
    );

    // 4. Stage 3.5 — Combination Learning Lookup
    const comboStage = combinationLearning.lookup(
      market,
      contract,
      regime,
      losingSide.explanation,
      theoreticalWinRate
    );

    // 5. Execution & Timing: Entry Point, Touch Classification, Entry Trigger
    const entryPoint = computeEntryPoint(market, contract, canonicalState, history, null, forceFresh);
    const touchClassification = classifyTouch(entryPoint.preferredEntryDigit || (isOver ? 7 : 2), history);
    const entryTrigger = evaluateEntryTrigger(market, contract, entryPoint.preferredEntryDigit || (isOver ? 7 : 2), history);

    // 6. Stage 3 — Entry Clearance
    const clearanceStage = assessEntryClearance(setupStage, dangerStage, comboStage, entryTrigger);

    // 7. Execution: Survival, Integration, Instruction
    const executionSurvival = computeExecutionSurvival(
      market,
      contract,
      entryPoint.preferredEntryDigit || (isOver ? 7 : 2),
      history
    );
    const executionIntegrationReport = executionIntegration.integrate(
      market,
      contract,
      entryPoint.preferredEntryDigit || (isOver ? 7 : 2),
      history.length,
      executionSurvival
    );
    const executionInstruction = resolveExecutionInstruction(entryPoint, entryTrigger);

    // 8. Secondary Evidence Dimensions with Scarcity & Pressure Field Engine
    const pressureField = computePressureField(history.map(t => t.digit), PRESSURE_WINDOW, PRESSURE_SUB);
    const digitPsychology = contractPsychology(contract, canonicalState, pressureField);
    const losingSidePressure = computeLosingSidePressure(contract, canonicalState);
    const specialDigits = evaluateOperatorSpecialDigits(contract, canonicalState);

    // Scan Memory Derivation
    const scanDerivation = scanMemory.derive(
      market,
      contract,
      setupStage.setupScore,
      entryPoint.preferredEntryDigit
    );

    // Convergence
    const convergence = computeConvergence(
      directionStage,
      digitPsychology as any,
      entryTrigger,
      setupStage,
      scanDerivation.persistenceScore
    );

    // Operator Learning Modifiers
    const operatorMods = operatorLearning.getModifiersForContext(
      market,
      contract,
      entryPoint.preferredEntryDigit || (isOver ? 7 : 2)
    );

    // Final Aggregate Score Calculation
    let calculatedFinalScore = setupStage.setupScore 
      + comboStage.combinationEdgeBonus 
      + executionIntegrationReport.survivalRankingModifier
      + digitPsychology.rankingDelta
      + specialDigits.penaltyPoints
      + convergence.convergenceModifier
      + operatorMods.rankingAdjustment
      - scanDerivation.stagnationPenalty; // Subtract stagnation / entropy decay penalty

    // Hard cap if auto-blocked or unusable
    if (dangerStage.isHardBlocked || setupStage.isAutoBlocked || digitPsychology.hardBlock) {
      calculatedFinalScore = Math.min(25, calculatedFinalScore);
    }

    const finalScore = Math.max(0, Math.min(100, Math.round(calculatedFinalScore)));

    // Risk-Adjusted Edge for relative ranking
    const riskAdjustedEdge = Math.max(0, (finalScore / 100) * (setupStage.realisedEdgePct || 4.5) * (1 - dangerStage.dangerFactor));

    // Signal State Normalization
    const signalState = resolveSignalState(
      setupStage.grade,
      clearanceStage.verdict,
      entryPoint,
      finalScore,
      canonicalState.totalTicks
    );

    // Single-Sentence Explanatory Verdict
    const freshnessNote = scanDerivation.freshnessStatus === 'STAGNANT_DECAYING' ? ` [Alpha Edge Decayed - ${scanDerivation.freshnessStatus}]` : '';
    const singleSentenceVerdict = `${marketDisplayName} ${contract.replace('_', ' ')}: ${clearanceStage.verdictSentence} Entry on digit ${entryPoint.preferredEntryDigit} (${executionInstruction.actionCode}).${freshnessNote}`;

    const report: SentinelCandidateReport = {
      id: `${market}_${contract}`,
      market,
      marketDisplayName,
      contract,
      direction: isOver ? 'OVER' : 'UNDER',
      barrier,
      directionStage,
      dangerStage,
      setupStage,
      comboStage,
      clearanceStage,
      entryPoint,
      touchClassification,
      entryTrigger,
      executionSurvival,
      executionIntegration: executionIntegrationReport,
      executionInstruction,
      digitPsychology,
      pressureField,
      losingSidePressure,
      specialDigits,
      convergence,
      relativeEdge: {
        candidateRiskAdjustedEdge: parseFloat(riskAdjustedEdge.toFixed(1)),
        bestAlternativeComparableEdge: 0,
        relativeEdge: 0,
        relativeEdgeLabel: 'NONE',
        runnerUpDescription: '',
      },
      scanMemory: scanDerivation,
      finalScore,
      signalState,
      singleSentenceVerdict,
      timestamp: Date.now(),
    };

    rawReports.push({ report, riskAdjustedEdge });
  }

  // Sort by final score descending
  rawReports.sort((a, b) => b.report.finalScore - a.report.finalScore);

  // Compute Relative Edges across all evaluated candidates
  const rankedReports: SentinelCandidateReport[] = rawReports.map((item, index) => {
    const report = item.report;
    const runnerUp = index === 0 && rawReports.length > 1 
      ? rawReports[1] 
      : rawReports[0];

    const relEdge = computeRelativeEdge(
      item.riskAdjustedEdge,
      runnerUp ? runnerUp.riskAdjustedEdge : 0,
      runnerUp ? runnerUp.report.marketDisplayName : '',
      runnerUp ? runnerUp.report.contract : ''
    );

    report.relativeEdge = relEdge;
    return report;
  });

  // Record top candidate in scan memory
  if (rankedReports.length > 0) {
    const top = rankedReports[0];
    scanMemory.recordScan(
      top.market,
      top.contract,
      top.finalScore,
      top.entryPoint.preferredEntryDigit
    );
  }

  if (forceFresh) {
    pipelineLeaderLockState = null;
  }

  // Resolve Non-Destructive Leader Lock Layer
  if (rankedReports.length > 0) {
    const candidateInputs: LeaderLockCandidateInput[] = rankedReports.map(r => ({
      key: r.id,
      score: r.finalScore,
      blocked: r.dangerStage.isHardBlocked || r.setupStage.isAutoBlocked || r.digitPsychology.hardBlock,
      changeClass: r.scanMemory.updateType === 'MATERIAL_CHANGE' ? 'MATERIAL CHANGE' : 'NORMAL UPDATE',
    }));

    const { result: leaderLock, nextState } = resolveLeaderLock(
      candidateInputs,
      pipelineLeaderLockState,
      DEFAULT_LEADER_LOCK_CONFIG,
      Date.now()
    );

    pipelineLeaderLockState = nextState;

    rankedReports.forEach(r => {
      r.leaderLock = leaderLock;
    });
  }

  // 3. Stateful Market/Proposition Observation Layer
  if (rankedReports.length > 0) {
    const { propositionStates } = observationLayer.observeCandidates(rankedReports);
    rankedReports.forEach(r => {
      r.observationState = propositionStates.get(r.id);
    });
  }

  return rankedReports;
}
