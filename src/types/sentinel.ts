export type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type ContractType = 
  | 'OVER_1' 
  | 'OVER_2' 
  | 'OVER_3' 
  | 'UNDER_8' 
  | 'UNDER_7' 
  | 'UNDER_6';

export type ContractDirection = 'OVER' | 'UNDER';

export type SignalState = 
  | 'STRONG' 
  | 'VALID' 
  | 'VALID_WAIT_ENTRY' 
  | 'WATCH' 
  | 'EXPLORATORY' 
  | 'BLOCKED';

export type EngineAgreementState = 'SUPPORT' | 'NEUTRAL' | 'CONFLICT' | 'STRONG_CONFLICT';

export type LosingPressureLevel = 'NORMAL' | 'WATCH' | 'ACTIVE' | 'ABNORMAL' | 'CALM' | 'BUILDING' | 'PRESSURED' | 'HOSTILE';

export type TouchClass = 'FIRST_TOUCH' | 'SUBSEQUENT_TOUCH' | 'NO_MEASURED_DIFFERENCE' | 'INSUFFICIENT_HISTORY';

export type EntryTriggerState = 
  | 'ARMED' 
  | 'ENTER_NOW' 
  | 'WAIT_FOR_FIRST_TOUCH' 
  | 'WAIT_FOR_SUBSEQUENT_TOUCH' 
  | 'SKIP_NEXT_TOUCH' 
  | 'INSUFFICIENT_TRIGGER_HISTORY';

export type MarketRegime = 
  | 'CALM' 
  | 'TRENDING' 
  | 'RANGING' 
  | 'ACCELERATING' 
  | 'VOLATILITY_COMPRESSION' 
  | 'VOLATILITY_EXPANSION' 
  | 'CHAOTIC' 
  | 'UNSTABLE';

export type HypothesisStatus = 
  | 'OBSERVATION' 
  | 'TESTING' 
  | 'SUPPORTED' 
  | 'VALIDATED' 
  | 'DISCOUNTED';

export interface MarketSymbol {
  symbol: string;
  displayName: string;
  category: 'Volatility' | 'Volatility_1s' | 'Jump' | 'Step';
  pipSize: number;
  isActive: boolean;
}

export interface TickRecord {
  epoch: number;
  quote: number;
  digit: Digit;
  symbol: string;
}

export interface DigitStat {
  digit: Digit;
  count: number;
  percentage: number;
  deviation: number; // percentage - 10.0
  velocity: number;  // change in frequency over short window
  acceleration: number;
  pressure: number;  // 0 - 100
  recentCount20: number;
  recentCount50: number;
  recentCount100: number;
  consecutiveCount: number;
  ticksSinceLast: number;
  isGreen: boolean;
  isSecondGreen: boolean;
  isRed: boolean;
  isSecondRed: boolean;
  isMostIncreasing: boolean;
  isMostDecreasing: boolean;
}

export interface CanonicalDigitState {
  greenDigit: Digit;
  secondGreenDigit: Digit;
  redDigit: Digit;
  secondRedDigit: Digit;
  mostIncreasingDigit: Digit;
  mostDecreasingDigit: Digit;
  digitStats: Record<Digit, DigitStat>;
  totalTicks: number;
  lastUpdated: number;
  entropy: number; // 0 - 1 normalized entropy
  evenPercentage: number;
  oddPercentage: number;
}

export interface LosingSideAssessment {
  contract: ContractType;
  losingDigits: Digit[];
  winningDigits: Digit[];
  losingPressureLevel: LosingPressureLevel;
  aggregateLosingScore: number; // 0 - 100 (higher = more dangerous)
  specialRiskDigit: Digit | null; // 1 for Over, 8 for Under
  specialRiskActive: boolean;
  specialRiskNote: string;
  perDigitThreat: Record<number, {
    digit: Digit;
    threatScore: number; // 0 - 100
    pressureLevel: LosingPressureLevel;
    recentBurst: boolean;
    consecutiveCount: number;
    velocity: number;
  }>;
  explanation: string;
  isHardBlocked: boolean;
}

export interface EntryTriggerIntelligence {
  preferredTouch: TouchClass;
  triggerState: EntryTriggerState;
  instruction: string;
  firstTouchWinRate: number;
  firstTouchSample: number;
  subsequentTouchWinRate: number;
  subsequentTouchSample: number;
  measuredMeanGap: number;
  expectancyAdvantage: number;
  wilsonLowerBound: number;
  rankingModifier: number; // Bounded -4 to +4
}

export interface ExecutionSurvivalMetrics {
  market: string;
  contract: ContractType;
  entryDigit: Digit;
  totalSequences: number;
  run1WinRate: number;
  run2WinRate: number;
  run3WinRate: number;
  run4WinRate: number;
  run5WinRate: number;
  firstRunLossRate: number;
  continuationRate: number;
  recoveryRate: number;
  averageSurvivalRuns: number;
  deteriorationPoint: number; // e.g., run 3
  postEntryExpectancy: number;
  postEntryDrawdown: number;
  survivalLabel: 'STRONG' | 'MODERATE' | 'FRAGILE' | 'INSUFFICIENT_HISTORY';
  isInsufficient: boolean;
}

export type EntryVerdict = 'CLEARED' | 'WAIT' | 'BLOCKED';

export type FinalVerdict =
  | EntryVerdict            // pass-through of Stage 3's own verdicts
  | "HELD_CIRCUIT_BREAKER"
  | "HELD_EXPOSURE_CAP"
  | "HELD_UNCONFIRMED_SIGNIFICANCE";

export interface SetupFactor {
  code: string;
  label: string;
  points: number;
  measuredValue: number | string;
  detail: string;
}

export interface SignificanceAssessment {
  comboKey: string;
  rawWilsonLower: number;
  fdrAdjustedThreshold: number;
  passesCorrection: boolean;
  activeComparisons: number;
  detail: string;
}

export interface PositionSizeReport {
  baseStake: number;
  drawdownAdjustedStake: number;
  kellyFraction: number;
  maxBankrollPct: number;
  maturityFactor: number;
  confidenceFactor: number;
  factors: SetupFactor[];
  summary: string;
}

export interface PortfolioExposureReport {
  totalProposedExposure: number;
  byCorrelationGroup: {
    group: string;
    combinedExposure: number;
    ceiling: number;
    breached: boolean;
    members: string[];
  }[];
  recommendation: "OK" | "TRIM" | "BLOCK_NEW";
  detail: string;
}

export interface CircuitBreakerState {
  tripped: boolean;
  reason: string | null;
  consecutiveLosses: number;
  sessionDrawdownPct: number;
  sustainedGlobalDanger: number;
  cooldownUntil: number | null;
}

export interface FinalDecision {
  verdict: FinalVerdict;
  stage3Verdict: EntryVerdict;      // always preserved, untouched
  recommendedStake: PositionSizeReport | null;
  significance: SignificanceAssessment | null;
  exposure: PortfolioExposureReport | null;
  circuitBreaker: CircuitBreakerState;
  factors: SetupFactor[];           // same attributed pattern as setup.ts
  summary: string;
}

export interface OpportunityCandidate {
  id: string;
  market: string;
  marketDisplayName: string;
  contract: ContractType;
  direction: ContractDirection;
  barrier: number;
  opportunityScore: number; // 0 - 100
  confidence: number;      // 0 - 100
  absoluteEdge: number;    // % edge above baseline
  relativeEdge: number;    // % advantage over #2 alternative
  dangerScore: number;     // 0 - 100
  persistenceScore: number;// 0 - 100 across scans
  stabilityScore: number;  // 0 - 100
  freshnessScore: number;  // 0 - 100
  signalState: SignalState;
  engineAgreement: EngineAgreementState;
  
  // Canonical & Losing Side
  canonicalState: CanonicalDigitState;
  losingSide: LosingSideAssessment;
  pressureField?: import('../lib/precision-edge-v2/pressure-engine').PressureField;
  digitPsychology?: import('../lib/sentinel/types').ContractPsychology;
  
  // Entry & Trigger
  selectedEntryDigit: Digit | null;
  entryConfidence: number;
  entryTrigger: EntryTriggerIntelligence;
  validityWindowSeconds: number;
  validUntil: number;
  
  // Execution Survival
  survivalMetrics: ExecutionSurvivalMetrics;

  // Risk & Stage 4 Additive Fields
  finalDecision?: FinalDecision;
  recommendedStake?: PositionSizeReport;
  leaderLock?: import('../lib/apex/leader-lock').LeaderLockResult;
  winningMomentum?: import('../lib/sentinel/winning-side-momentum').WinningSideMomentum;
  evidenceProfile?: import('../lib/apex/market-state-evidence').EvidenceProfile;
  governance?: import('../lib/apex/global-veto').SignalGovernanceResult;
  digitIntel?: import('../lib/apex/digit-intel').DigitIntel;
  observationState?: import('../lib/sentinel/observation-layer').PropositionObservationState;
  
  // Explanations
  whyNumberOne: string[];
  invalidationConditions: string[];
  whyRunnerUpLost?: string;
  
  timestamp: number;
}

export interface SimulatedTrade {
  id: string;
  clientKey: string;
  market: string;
  contract: ContractType;
  entryEpoch: number;
  entryDigit: Digit;
  exitEpoch: number;
  exitDigit: Digit;
  result: 'WIN' | 'LOSS';
  stake: number;
  payout: number;
  pnl: number;
  touchClass: TouchClass;
  signalScoreAtEntry: number;
  losingPressureAtEntry: LosingPressureLevel;
  entryTriggerState: EntryTriggerState;
}

export interface MarketSimulatorStats {
  market: string;
  totalTrades: number;
  wins: number;
  losses: number;
  winRate: number;
  expectancy: number;
  netPnl: number;
  maxDrawdown: number;
  currentStreak: number;
  longestWinStreak: number;
  longestLossStreak: number;
  rolling20m: {
    trades: number;
    wins: number;
    winRate: number;
    expectancy: number;
  };
  byContract: Record<ContractType, {
    trades: number;
    wins: number;
    winRate: number;
    expectancy: number;
  }>;
  recentTrades: SimulatedTrade[];
}

export interface OperatorFeedback {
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
  };
}

export interface LearnedHypothesis {
  id: string;
  category: 'TOUCH_PREFERENCE' | 'SPECIAL_DIGIT' | 'LOSING_PRESSURE' | 'ENTRY_DIGIT_STABILITY';
  description: string;
  status: HypothesisStatus;
  sampleCount: number;
  winRate: number;
  evidenceScore: number;
  marketSymbol?: string;
  contractType?: ContractType;
  lastTestedEpoch: number;
}

export interface DBotExecutionPlan {
  market: string;
  marketDisplayName: string;
  contractType: string;
  contractCode: 'DIGITOVER' | 'DIGITUNDER';
  predictionBarrier: number;
  entryDigit: Digit;
  triggerInstruction: string;
  touchRule: TouchClass;
  recommendedStake: number;
  targetProfit: number;
  stopLoss: number;
  validitySeconds: number;
  validUntilTimestamp: number;
  xmlSnippet: string;
  jsonConfig: string;
}

export interface ScanMemoryRecord {
  scanEpoch: number;
  rankedCandidates: {
    market: string;
    contract: ContractType;
    score: number;
    rank: number;
  }[];
}
