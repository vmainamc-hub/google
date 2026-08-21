import { Digit, ContractType, ContractDirection, MarketRegime } from '../../types/sentinel';

// Stage 1 Types
export type DirectionLabel = 'STRONG' | 'MODERATE' | 'WEAK' | 'AGAINST';

export interface EngineVote {
  engineName: string;
  favorsDirection: ContractDirection;
  score: number; // 0 - 100
  weight: number; // 0 - 1
  sampleSize: number;
  measurability: number; // 0 - 1 (0 = unmeasurable/thin sample, 1 = fully measurable)
  reason: string;
}

export interface DirectionReport {
  direction: ContractDirection;
  score: number; // 0 - 100
  label: DirectionLabel;
  votes: EngineVote[];
  opposingEngines: string[];
  agreementFactor: number; // 0 - 1
  detail: string;
}

// Stage 2a Types
export type DangerSeverity = 'MILD' | 'MODERATE' | 'HIGH' | 'SEVERE' | 'AUTO_BLOCK';

export interface DangerComponent {
  code: string;
  label: string;
  severity: DangerSeverity;
  points: number; // Point contribution to danger score (0 - 30)
  isAutoBlock: boolean;
  measuredValue: number | string;
  detail: string;
}

export interface DangerReport {
  overallDangerScore: number; // 0 - 100
  components: DangerComponent[];
  autoBlock: DangerComponent[];
  severe: DangerComponent[];
  isHardBlocked: boolean;
  dangerFactor: number; // 0 - 1 (0 = zero danger, 1 = maximum danger)
  summary: string;
}

// Stage 2 Types
export type SetupGrade = 'PRIME' | 'GOOD' | 'MARGINAL' | 'POOR' | 'UNUSABLE';

export interface SetupFactor {
  code: string;
  label: string;
  points: number;
  measuredValue: number | string;
  detail: string;
}

export interface SetupReport {
  setupScore: number; // 0 - 100
  grade: SetupGrade;
  factors: SetupFactor[];
  rawDirectionScore: number;
  dangerDiscount: number;
  severePenalty: number;
  evidenceMaturity: number; // 0 - 1
  realisedEdgePct: number; // Wilson lower bound vs theoretical
  deteriorationPenalty: number;
  isAutoBlocked: boolean;
  summary: string;
}

// Stage 3.5 Types
export interface CombinationKey {
  market: string;
  contract: ContractType;
  regime: MarketRegime;
  entryCondition: string;
}

export interface CombinationRecord {
  comboKey: string;
  market: string;
  contract: ContractType;
  regime: MarketRegime;
  entryCondition: string;
  totalTrades: number;
  weightedTrades: number;
  wins: number;
  winRate: number;
  wilsonLowerBound: number;
  theoreticalWinRate: number;
  edge: number;
  lastUpdatedEpoch: number;
}

export interface CombinationLearningReport {
  record: CombinationRecord | null;
  hasSufficientSample: boolean;
  wilsonLowerBound: number;
  weightedSample: number;
  recencyWeightFactor: number;
  combinationEdgeBonus: number; // Bounded points
  detail: string;
}

// Stage 3 Types
export type EntryVerdict = 'CLEARED' | 'WAIT' | 'BLOCKED';

export interface EntryClearanceReport {
  verdict: EntryVerdict;
  cleared: boolean;
  blockingReasons: string[];
  waitingReasons: string[];
  clearedFactors: string[];
  evidenceMaturityRequirementMet: boolean;
  triggerRequirementMet: boolean;
  dangerRequirementMet: boolean;
  comboRequirementMet: boolean;
  verdictSentence: string;
}

// Execution / Timing Types
export type TouchClass = 'FIRST_TOUCH' | 'SUBSEQUENT_TOUCH' | 'NO_MEASURED_DIFFERENCE' | 'INSUFFICIENT_HISTORY';

export type EntryTriggerState = 
  | 'ARMED' 
  | 'ENTER_NOW' 
  | 'WAIT_FOR_FIRST_TOUCH' 
  | 'WAIT_FOR_SUBSEQUENT_TOUCH' 
  | 'SKIP_NEXT_TOUCH' 
  | 'INSUFFICIENT_TRIGGER_HISTORY';

export interface EntryPointReport {
  preferredEntryDigit: Digit | null;
  isDistinctFromResolution: boolean;
  digitScores: Record<Digit, number>;
  confidence: number;
  reason: string;
  hasMaterialChange: boolean;
}

export interface TouchClassificationReport {
  touchClass: TouchClass;
  observedGap: number;
  measuredMeanGap: number;
  absenceThreshold: number;
  detail: string;
}

export interface EntryTriggerReport {
  preferredTouch: TouchClass;
  triggerState: EntryTriggerState;
  firstTouchWinRate: number;
  firstTouchSample: number;
  subsequentTouchWinRate: number;
  subsequentTouchSample: number;
  rankingModifier: number; // Bounded -4 to +4
  detail: string;
}

export interface ExecutionSurvivalReport {
  market: string;
  contract: ContractType;
  entryDigit: Digit;
  totalSequences: number;
  run1WinRate: number;
  run2WinRate: number;
  run3WinRate: number;
  deteriorationPoint: number; // e.g. run 3
  averageSurvivalRuns: number;
  survivalLabel: 'STRONG' | 'MODERATE' | 'FRAGILE' | 'INSUFFICIENT_HISTORY';
  postEntryExpectancy: number;
  detail: string;
}

export interface ExecutionIntegrationReport {
  survivalRankingModifier: number; // Bounded -6 to +6
  validityWindowSeconds: number;
  alertPriority: 'HIGH' | 'STANDARD' | 'SUPPRESSED';
  memoKey: string;
}

export interface ExecutionInstructionReport {
  unifiedInstruction: string;
  actionCode: 'ENTER_NOW' | 'WAIT_DIGIT' | 'WAIT_TOUCH' | 'SKIP_TOUCH' | 'ARMED' | 'STAND_DOWN';
  entryDigit: Digit | null;
  touchRule: TouchClass;
  conflictResolved: boolean;
  explanation: string;
}

// Secondary Evidence Dimensions Types
export type DigitPsychologyStability = 'STABLE' | 'STRENGTHENING' | 'WEAKENING' | 'ROTATING' | 'INVALIDATED';

export interface DigitPsychologyReport {
  greenDigit: Digit;
  redDigit: Digit;
  secondGreenDigit: Digit;
  secondRedDigit: Digit;
  mostIncreasingDigit: Digit;
  mostDecreasingDigit: Digit;
  stability: DigitPsychologyStability;
  psychologyModifier: number; // Bounded -3 to +3
  hardBlock: boolean;
  hardBlockReason: string | null;
  detail: string;
}

export interface ContractPsychology {
  verdict: 'SUPPORT' | 'NEUTRAL' | 'CONFLICT';
  score: number;
  rankingDelta: number; // -4 to +4
  hardBlock: boolean;
  hardBlockReason: string | null;
  detail: string;
}

export type LosingPressureLevel = 'CALM' | 'BUILDING' | 'PRESSURED' | 'HOSTILE';

export interface LosingSidePressureReport {
  contract: ContractType;
  losingDigits: Digit[];
  winningDigits: Digit[];
  aggregateLosingPressure: number; // 0 - 100
  pressureLevel: LosingPressureLevel;
  pressureMultiplier: number; // Hard-bounded 0.72x to 1.03x
  specialRiskDigit: Digit | null; // 1 for Over, 8 for Under
  specialRiskActive: boolean;
  detail: string;
}

export interface OperatorSpecialDigitsReport {
  specialDigit: Digit; // 1 for OVER, 8 for UNDER
  isActive: boolean;
  penaltyPoints: number; // Bounded 0 to -6
  consecutiveOccurrences: number;
  recentBurstCount: number;
  detail: string;
}

export interface ConvergenceReport {
  convergenceScore: number; // 0 - 100
  convergenceModifier: number; // Capped at ±2
  dimensionsAligned: {
    distributionChange: boolean;
    psychologyVerdict: boolean;
    priceAction: boolean;
    entryValidation: boolean;
    persistence: boolean;
  };
  alignmentCount: number; // 0 to 5
  detail: string;
}

export interface RelativeEdgeReport {
  candidateRiskAdjustedEdge: number;
  bestAlternativeComparableEdge: number;
  relativeEdge: number; // candidate - bestAlternative
  relativeEdgeLabel: 'DECISIVE' | 'MODERATE' | 'SLIGHT' | 'NONE';
  runnerUpDescription: string;
}

export interface ScanMemoryDerivation {
  persistenceScore: number; // 0 - 100
  edgeStabilityScore: number; // 0 - 100
  marketRotationFrequency: number; // times rotated in last N scans
  updateType: 'NORMAL_UPDATE' | 'MATERIAL_CHANGE';
  scansTracked: number;
  dominanceDurationSeconds: number; // Duration continuous top rank
  freshnessStatus: 'FRESH' | 'MATURING' | 'SATURATED' | 'STAGNANT_DECAYING';
  stagnationPenalty: number; // Discount applied if edge is over-saturated
  detail: string;
}

// Learning & Feedback Types
export interface TradeFeedbackRecord {
  id: string;
  timestamp: number;
  market: string;
  contract: ContractType;
  entryDigit: Digit;
  isConfirmedTrade: boolean;
  result?: 'WIN' | 'LOSS';
  outcomeCategory: 
    | 'WIN_CLEAN' 
    | 'WIN_RECOVERY' 
    | 'LOSS_ENTRY_TIMING' 
    | 'LOSS_LATER_DETERIORATION' 
    | 'LOSS_LOSING_DIGIT_SPIKE' 
    | 'NOT_TRADED_OBSERVATION';
  notes: string;
  frozenSnapshot: {
    score: number;
    touchClass: TouchClass;
    losingPressure: LosingPressureLevel;
    regime: MarketRegime;
  };
}

export type HypothesisStatus = 'OBSERVATION' | 'EMERGING' | 'SUPPORTED' | 'VALIDATED' | 'DISCOUNTED';

export interface OperatorHypothesis {
  id: string;
  createdEpoch: number;
  lastUpdatedEpoch: number;
  category: 'TOUCH_PREFERENCE' | 'SPECIAL_DIGIT' | 'LOSING_PRESSURE' | 'ENTRY_DIGIT_STABILITY';
  description: string;
  status: HypothesisStatus;
  sampleCount: number;
  winRate: number;
  causalTradesAfterEpoch: number;
  rankingModifier: number; // Bounded ±2.5
  entryDigitModifier: number; // Bounded ±6.0
  decayFactor: number; // 7-day half-life decay
}

export interface OperatorLearningSummary {
  totalConfirmedTrades: number;
  totalObservations: number;
  activeHypothesesCount: number;
  validatedPatternsCount: number;
  winRateOnValidatedTrades: number;
  hypotheses: OperatorHypothesis[];
}

// Proactive Alert Layer
export interface OpportunityAlert {
  id: string;
  timestamp: number;
  market: string;
  contract: ContractType;
  score: number;
  signalState: 'STRONG' | 'VALID' | 'WATCH' | 'EXPLORATORY' | 'BLOCKED' | 'VALID_WAIT_ENTRY';
  relativeEdge: number;
  entryDigit: Digit | null;
  instruction: string;
  isNewEpisode: boolean;
  priority: 'CRITICAL' | 'HIGH' | 'INFO';
  verdictSentence: string;
}

// Master Sentinel Candidate Profile
export interface SentinelCandidateReport {
  id: string;
  market: string;
  marketDisplayName: string;
  contract: ContractType;
  direction: ContractDirection;
  barrier: number;
  
  // Pipeline Stages
  directionStage: DirectionReport;
  dangerStage: DangerReport;
  setupStage: SetupReport;
  comboStage: CombinationLearningReport;
  clearanceStage: EntryClearanceReport;
  
  // Execution & Timing
  entryPoint: EntryPointReport;
  touchClassification: TouchClassificationReport;
  entryTrigger: EntryTriggerReport;
  executionSurvival: ExecutionSurvivalReport;
  executionIntegration: ExecutionIntegrationReport;
  executionInstruction: ExecutionInstructionReport;
  
  // Secondary Dimensions
  digitPsychology: ContractPsychology;
  pressureField?: import('../precision-edge-v2/pressure-engine').PressureField;
  losingSidePressure: LosingSidePressureReport;
  specialDigits: OperatorSpecialDigitsReport;
  convergence: ConvergenceReport;
  relativeEdge: RelativeEdgeReport;
  scanMemory: ScanMemoryDerivation;
  
  // Final Presentation Normalization
  finalScore: number; // 0 - 100
  signalState: 'STRONG' | 'VALID' | 'VALID_WAIT_ENTRY' | 'WATCH' | 'EXPLORATORY' | 'BLOCKED';
  singleSentenceVerdict: string;
  leaderLock?: import('../apex/leader-lock').LeaderLockResult;
  winningMomentum?: import('./winning-side-momentum').WinningSideMomentum;
  evidenceProfile?: import('../apex/market-state-evidence').EvidenceProfile;
  governance?: import('../apex/global-veto').SignalGovernanceResult;
  entryAssessment?: import('../apex/entry').EntryAssessment;
  digitIntel?: import('../apex/digit-intel').DigitIntel;
  observationState?: import('./observation-layer').PropositionObservationState;
  
  timestamp: number;
}
