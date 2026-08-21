import { 
  ContractType, 
  Digit, 
  LosingPressureLevel, 
  MarketRegime, 
  SignalState, 
  TouchClass 
} from '../../types/sentinel';
import { SentinelCandidateReport } from './types';
import { OpportunityCandidate } from '../../types/sentinel';

export type PropositionLifecycleStage =
  | 'UNOBSERVED'        // < 3 observations
  | 'OBSERVING'         // Gathering baseline evidence across ticks
  | 'QUALIFYING'        // Positive edge, low danger, accumulating required confirmation ticks
  | 'CONFIRMED'         // Passed required confirmation window & governance checks
  | 'READY_FOR_ENTRY'   // Confirmed + valid entry point & cleared trigger/touch
  | 'ACTIVE_LEADER'     // Top locked hero opportunity
  | 'DECAYING'          // Saturated or decaying edge over time
  | 'STAND_DOWN'        // Regime transition, choppy, or elevated danger
  | 'INVALIDATED';      // Hard blocked, global veto, or severe defect

export type MarketLifecycleStage =
  | 'COLD_START'
  | 'STABLE_ACTIVE'
  | 'VOLATILE_TRANSITION'
  | 'CHOPPY_STAND_DOWN'
  | 'HOSTILE';

export interface ObservationSnapshot {
  timestamp: number;
  score: number;
  dangerScore: number;
  absoluteEdge: number;
  relativeEdge: number;
  signalState: SignalState;
  selectedEntryDigit: Digit | null;
  stage: PropositionLifecycleStage;
  losingPressure: LosingPressureLevel;
  isHardBlocked: boolean;
  isVetoed: boolean;
  touchClass: TouchClass | string;
}

export interface ObservationWindowAnalytics {
  windowSize: number;
  windowDurationSeconds: number;
  meanScore: number;
  minScore: number;
  maxScore: number;
  scoreVelocity: number;      // Points change per 10 observations
  scoreVariance: number;      // Standard deviation of score
  scoreTrend: 'RISING' | 'STEADY' | 'DECLINING';
  meanDanger: number;
  dangerTrend: 'RISING' | 'STEADY' | 'DECLINING';
  qualificationRate: number;  // 0 - 100% (% of observations score >= 60 & danger < 45)
  entryReadinessRate: number; // 0 - 100% (% of observations with confirmed entry digit)
  edgeStabilityScore: number; // 0 - 100
}

export interface PropositionTransitionEvent {
  id: string;
  timestamp: number;
  fromStage: PropositionLifecycleStage;
  toStage: PropositionLifecycleStage;
  triggerReason: string;
  triggerCategory: 
    | 'CONFIRMATION' 
    | 'DANGER_SPIKE' 
    | 'REGIME_SHIFT' 
    | 'GLOBAL_VETO' 
    | 'DECAY' 
    | 'ENTRY_READY' 
    | 'LEADER_LOCK' 
    | 'INITIAL_DISCOVERY';
  scoreAtTransition: number;
  dangerAtTransition: number;
}

export interface PropositionObservationState {
  id: string; // `${market}_${contract}`
  market: string;
  contract: ContractType;
  currentStage: PropositionLifecycleStage;
  stageEnteredEpoch: number;
  timeInCurrentStageMs: number;
  totalObservations: number;
  consecutiveQualifiedCount: number;
  consecutiveUnqualifiedCount: number;
  requiredConfirmations: number;
  confirmationProgress: number; // 0 - 100%
  snapshots: ObservationSnapshot[];
  analytics: ObservationWindowAnalytics;
  transitions: PropositionTransitionEvent[];
  lastObservedEpoch: number;
}

export interface MarketObservationState {
  market: string;
  displayName: string;
  marketStage: MarketLifecycleStage;
  ticksObserved: number;
  regime: MarketRegime;
  consecutiveStableTicks: number;
  activePropositionsCount: number;
  dominantPropositionKey: string | null;
  averageMarketDanger: number;
  regimeStabilityScore: number;
  lastUpdatedEpoch: number;
}

export interface ObservationLayerConfig {
  windowCapacity: number;            // Number of rolling snapshots (default 30)
  requiredConfirmations: number;     // Consecutive qualified ticks to reach CONFIRMED (default 3)
  qualifyingScoreThreshold: number;  // Min score to qualify (default 60)
  qualifyingDangerThreshold: number; // Max danger to qualify (default 45)
  readyScoreThreshold: number;       // Score to reach READY_FOR_ENTRY (default 68)
  standDownDangerThreshold: number;  // Danger threshold to trigger STAND_DOWN (default 55)
  maxTransitionHistory: number;      // Maximum transitions logged per proposition (default 15)
}

export const DEFAULT_OBSERVATION_CONFIG: ObservationLayerConfig = {
  windowCapacity: 30,
  requiredConfirmations: 3,
  qualifyingScoreThreshold: 60,
  qualifyingDangerThreshold: 45,
  readyScoreThreshold: 68,
  standDownDangerThreshold: 55,
  maxTransitionHistory: 15,
};

/**
 * STATEFUL MARKET / PROPOSITION OBSERVATION LAYER
 * 
 * Tracks temporal progression, observation windows, stage transitions, and multi-observation
 * confirmation stability across consecutive scans/ticks without duplicating or competing with
 * existing engines.
 */
export class ObservationLayerEngine {
  private propositionStates: Map<string, PropositionObservationState> = new Map();
  private marketStates: Map<string, MarketObservationState> = new Map();
  private config: ObservationLayerConfig;

  constructor(config: Partial<ObservationLayerConfig> = {}) {
    this.config = { ...DEFAULT_OBSERVATION_CONFIG, ...config };
  }

  /**
   * Observe a batch of candidate outputs from Sentinel / Decision Fusion
   */
  public observeCandidates(
    candidates: (OpportunityCandidate | SentinelCandidateReport)[],
    timestamp: number = Date.now()
  ): {
    propositionStates: Map<string, PropositionObservationState>;
    marketStates: Map<string, MarketObservationState>;
  } {
    const activeMarketSymbols = new Set<string>();
    const marketCandidateMap = new Map<string, (OpportunityCandidate | SentinelCandidateReport)[]>();

    // 1. Process each candidate observation
    for (const cand of candidates) {
      const market = cand.market;
      const contract = cand.contract;
      const key = `${market}_${contract}`;
      activeMarketSymbols.add(market);

      if (!marketCandidateMap.has(market)) {
        marketCandidateMap.set(market, []);
      }
      marketCandidateMap.get(market)!.push(cand);

      this.processPropositionObservation(key, market, contract, cand, timestamp);
    }

    // 2. Process market-level aggregations
    for (const [market, cands] of marketCandidateMap.entries()) {
      this.processMarketObservation(market, cands, timestamp);
    }

    return {
      propositionStates: this.propositionStates,
      marketStates: this.marketStates,
    };
  }

  /**
   * Process a single proposition candidate observation
   */
  private processPropositionObservation(
    key: string,
    market: string,
    contract: ContractType,
    cand: OpportunityCandidate | SentinelCandidateReport,
    timestamp: number
  ): PropositionObservationState {
    const isSentinelReport = 'finalScore' in cand && 'dangerStage' in cand;
    const score = isSentinelReport ? (cand as SentinelCandidateReport).finalScore : (cand as OpportunityCandidate).opportunityScore;
    const dangerScore = isSentinelReport 
      ? ((cand as SentinelCandidateReport).dangerStage?.overallDangerScore ?? 20)
      : (cand as OpportunityCandidate).dangerScore;
    const absoluteEdge = isSentinelReport
      ? ((cand as SentinelCandidateReport).relativeEdge?.candidateRiskAdjustedEdge ?? 0)
      : (cand as OpportunityCandidate).absoluteEdge;
    const relativeEdge = isSentinelReport
      ? ((cand as SentinelCandidateReport).relativeEdge?.relativeEdge ?? 0)
      : (cand as OpportunityCandidate).relativeEdge;
    const signalState = isSentinelReport
      ? ((cand as SentinelCandidateReport).signalState as SignalState)
      : (cand as OpportunityCandidate).signalState;
    const selectedEntryDigit = isSentinelReport
      ? (cand as SentinelCandidateReport).entryPoint?.preferredEntryDigit ?? null
      : (cand as OpportunityCandidate).selectedEntryDigit;
    const losingPressure = isSentinelReport
      ? ((cand as SentinelCandidateReport).losingSidePressure?.pressureLevel as LosingPressureLevel ?? 'NORMAL')
      : (cand as OpportunityCandidate).losingSide?.losingPressureLevel ?? 'NORMAL';
    const isHardBlocked = isSentinelReport
      ? ((cand as SentinelCandidateReport).dangerStage?.isHardBlocked || (cand as SentinelCandidateReport).digitPsychology?.hardBlock || false)
      : ((cand as OpportunityCandidate).governance?.vetoed || false);
    const isVetoed = isSentinelReport
      ? ((cand as SentinelCandidateReport).governance?.vetoed || false)
      : ((cand as OpportunityCandidate).governance?.vetoed || false);
    const touchClass = isSentinelReport
      ? ((cand as SentinelCandidateReport).touchClassification?.touchClass ?? 'FIRST_TOUCH')
      : ((cand as OpportunityCandidate).entryTrigger?.preferredTouch ?? 'FIRST_TOUCH');
    const isLeader = cand.leaderLock ? cand.leaderLock.displayedKey === cand.id : false;
    const freshnessStatus = isSentinelReport
      ? (cand as SentinelCandidateReport).scanMemory?.freshnessStatus
      : undefined;

    // Get or initialize existing state
    let state = this.propositionStates.get(key);
    if (!state) {
      state = {
        id: key,
        market,
        contract,
        currentStage: 'UNOBSERVED',
        stageEnteredEpoch: timestamp,
        timeInCurrentStageMs: 0,
        totalObservations: 0,
        consecutiveQualifiedCount: 0,
        consecutiveUnqualifiedCount: 0,
        requiredConfirmations: this.config.requiredConfirmations,
        confirmationProgress: 0,
        snapshots: [],
        analytics: this.computeInitialAnalytics(),
        transitions: [],
        lastObservedEpoch: timestamp,
      };
      this.propositionStates.set(key, state);
    }

    state.totalObservations += 1;
    state.lastObservedEpoch = timestamp;

    // Evaluate qualification criteria for current tick
    const isQualifyingThisTick = 
      score >= this.config.qualifyingScoreThreshold && 
      dangerScore < this.config.qualifyingDangerThreshold && 
      !isHardBlocked && 
      !isVetoed;

    if (isQualifyingThisTick) {
      state.consecutiveQualifiedCount += 1;
      state.consecutiveUnqualifiedCount = 0;
    } else {
      state.consecutiveUnqualifiedCount += 1;
      state.consecutiveQualifiedCount = Math.max(0, state.consecutiveQualifiedCount - 1);
    }

    state.confirmationProgress = Math.min(100, Math.round(
      (state.consecutiveQualifiedCount / this.config.requiredConfirmations) * 100
    ));

    // Determine target lifecycle stage
    const nextStage = this.resolveLifecycleStage(
      state.currentStage,
      state.totalObservations,
      state.consecutiveQualifiedCount,
      score,
      dangerScore,
      isHardBlocked,
      isVetoed,
      selectedEntryDigit,
      isLeader,
      freshnessStatus,
      losingPressure
    );

    // If stage changed, record transition event
    if (nextStage !== state.currentStage) {
      const { reason, category } = this.deriveTransitionReason(
        state.currentStage,
        nextStage,
        score,
        dangerScore,
        isHardBlocked,
        isVetoed,
        state.consecutiveQualifiedCount,
        selectedEntryDigit,
        isLeader,
        freshnessStatus
      );

      const event: PropositionTransitionEvent = {
        id: `${key}_${timestamp}`,
        timestamp,
        fromStage: state.currentStage,
        toStage: nextStage,
        triggerReason: reason,
        triggerCategory: category,
        scoreAtTransition: score,
        dangerAtTransition: dangerScore,
      };

      state.transitions.unshift(event);
      if (state.transitions.length > this.config.maxTransitionHistory) {
        state.transitions.pop();
      }

      state.currentStage = nextStage;
      state.stageEnteredEpoch = timestamp;
    }

    state.timeInCurrentStageMs = Math.max(0, timestamp - state.stageEnteredEpoch);

    // Record snapshot
    const snapshot: ObservationSnapshot = {
      timestamp,
      score,
      dangerScore,
      absoluteEdge,
      relativeEdge,
      signalState,
      selectedEntryDigit,
      stage: state.currentStage,
      losingPressure,
      isHardBlocked,
      isVetoed,
      touchClass,
    };

    state.snapshots.push(snapshot);
    if (state.snapshots.length > this.config.windowCapacity) {
      state.snapshots.shift();
    }

    // Recompute observation window analytics
    state.analytics = this.computeWindowAnalytics(state.snapshots);

    return state;
  }

  /**
   * Resolve lifecycle stage based on multi-observation rules and hysteresis
   */
  private resolveLifecycleStage(
    currentStage: PropositionLifecycleStage,
    totalObservations: number,
    consecutiveQualifiedCount: number,
    score: number,
    dangerScore: number,
    isHardBlocked: boolean,
    isVetoed: boolean,
    selectedEntryDigit: Digit | null,
    isLeader: boolean,
    freshnessStatus?: string,
    losingPressure?: LosingPressureLevel
  ): PropositionLifecycleStage {
    // 1. Hard Block / Global Veto -> INVALIDATED
    if (isHardBlocked || isVetoed) {
      return 'INVALIDATED';
    }

    // 2. High Danger or Hostile Loser -> STAND_DOWN
    if (dangerScore >= this.config.standDownDangerThreshold || losingPressure === 'HOSTILE') {
      return 'STAND_DOWN';
    }

    // 3. Stagnant Decaying -> DECAYING
    if (freshnessStatus === 'STAGNANT_DECAYING' || (currentStage === 'ACTIVE_LEADER' && score < 45)) {
      return 'DECAYING';
    }

    // 4. Initial observations -> UNOBSERVED / OBSERVING
    if (totalObservations < 3) {
      return 'UNOBSERVED';
    }

    // 5. Active Leader Lock priority
    if (isLeader && consecutiveQualifiedCount >= this.config.requiredConfirmations && score >= this.config.readyScoreThreshold) {
      return 'ACTIVE_LEADER';
    }

    // 6. Ready for Entry: Confirmed + Valid Entry Digit + High Score
    if (consecutiveQualifiedCount >= this.config.requiredConfirmations && selectedEntryDigit !== null && score >= this.config.readyScoreThreshold) {
      return 'READY_FOR_ENTRY';
    }

    // 7. Confirmed: Consecutive confirmations met
    if (consecutiveQualifiedCount >= this.config.requiredConfirmations && score >= this.config.qualifyingScoreThreshold) {
      return 'CONFIRMED';
    }

    // 8. Qualifying: Score qualifies but confirmation count pending
    if (score >= this.config.qualifyingScoreThreshold && dangerScore < this.config.qualifyingDangerThreshold) {
      return 'QUALIFYING';
    }

    // 9. Low score or observing baseline
    if (score < this.config.qualifyingScoreThreshold) {
      return 'OBSERVING';
    }

    return currentStage;
  }

  /**
   * Derive human-readable transition reason & category
   */
  private deriveTransitionReason(
    from: PropositionLifecycleStage,
    to: PropositionLifecycleStage,
    score: number,
    dangerScore: number,
    isHardBlocked: boolean,
    isVetoed: boolean,
    qualifiedCount: number,
    selectedEntryDigit: Digit | null,
    isLeader: boolean,
    freshnessStatus?: string
  ): { reason: string; category: PropositionTransitionEvent['triggerCategory'] } {
    if (to === 'INVALIDATED') {
      return {
        reason: isVetoed ? 'Global risk veto condition triggered' : 'Statistical hard-block engaged',
        category: 'GLOBAL_VETO',
      };
    }

    if (to === 'STAND_DOWN') {
      return {
        reason: `Danger elevated to ${dangerScore}/100 exceeding threshold (${this.config.standDownDangerThreshold})`,
        category: 'DANGER_SPIKE',
      };
    }

    if (to === 'DECAYING') {
      return {
        reason: freshnessStatus === 'STAGNANT_DECAYING' 
          ? 'Alpha edge decayed via entropy dissipation over prolonged duration' 
          : 'Score deteriorated below support levels',
        category: 'DECAY',
      };
    }

    if (to === 'ACTIVE_LEADER') {
      return {
        reason: `Elected as #1 candidate with score ${score} and active leader-lock`,
        category: 'LEADER_LOCK',
      };
    }

    if (to === 'READY_FOR_ENTRY') {
      return {
        reason: `Confirmed with valid entry trigger on digit ${selectedEntryDigit} (Score: ${score})`,
        category: 'ENTRY_READY',
      };
    }

    if (to === 'CONFIRMED') {
      return {
        reason: `Maintained edge for ${qualifiedCount}/${this.config.requiredConfirmations} consecutive confirmations (Score: ${score})`,
        category: 'CONFIRMATION',
      };
    }

    if (to === 'QUALIFYING') {
      return {
        reason: `Score crossed qualification threshold (${score} >= ${this.config.qualifyingScoreThreshold})`,
        category: 'CONFIRMATION',
      };
    }

    if (to === 'OBSERVING') {
      return {
        reason: 'Reset to baseline observation window',
        category: 'INITIAL_DISCOVERY',
      };
    }

    return {
      reason: `Stage transition from ${from} to ${to}`,
      category: 'CONFIRMATION',
    };
  }

  /**
   * Process market level state
   */
  private processMarketObservation(
    market: string,
    cands: (OpportunityCandidate | SentinelCandidateReport)[],
    timestamp: number
  ): MarketObservationState {
    const marketDisplayName = cands[0]?.marketDisplayName || market;
    const avgDanger = Math.round(
      cands.reduce((acc, c) => {
        const isSentinel = 'dangerStage' in c;
        const d = isSentinel 
          ? ((c as SentinelCandidateReport).dangerStage?.overallDangerScore ?? 20)
          : (c as OpportunityCandidate).dangerScore;
        return acc + d;
      }, 0) / Math.max(1, cands.length)
    );

    // Count propositions in qualified stages
    let activePropositionsCount = 0;
    let topScore = -1;
    let topKey: string | null = null;

    for (const c of cands) {
      const key = `${c.market}_${c.contract}`;
      const propState = this.propositionStates.get(key);
      const isSentinel = 'finalScore' in c;
      const score = isSentinel ? (c as SentinelCandidateReport).finalScore : (c as OpportunityCandidate).opportunityScore;

      if (score > topScore) {
        topScore = score;
        topKey = key;
      }

      if (propState && ['QUALIFYING', 'CONFIRMED', 'READY_FOR_ENTRY', 'ACTIVE_LEADER'].includes(propState.currentStage)) {
        activePropositionsCount += 1;
      }
    }

    let mState = this.marketStates.get(market);
    if (!mState) {
      mState = {
        market,
        displayName: marketDisplayName,
        marketStage: 'COLD_START',
        ticksObserved: 0,
        regime: 'CALM',
        consecutiveStableTicks: 0,
        activePropositionsCount: 0,
        dominantPropositionKey: null,
        averageMarketDanger: avgDanger,
        regimeStabilityScore: 100,
        lastUpdatedEpoch: timestamp,
      };
      this.marketStates.set(market, mState);
    }

    mState.ticksObserved += 1;
    mState.activePropositionsCount = activePropositionsCount;
    mState.dominantPropositionKey = topKey;
    mState.averageMarketDanger = avgDanger;
    mState.lastUpdatedEpoch = timestamp;

    // Classify Market Stage
    if (mState.ticksObserved < 30) {
      mState.marketStage = 'COLD_START';
    } else if (avgDanger >= 60) {
      mState.marketStage = 'HOSTILE';
    } else if (avgDanger >= 45) {
      mState.marketStage = 'CHOPPY_STAND_DOWN';
    } else if (activePropositionsCount >= 1) {
      mState.marketStage = 'STABLE_ACTIVE';
    } else {
      mState.marketStage = 'VOLATILE_TRANSITION';
    }

    return mState;
  }

  /**
   * Compute rolling observation window analytics
   */
  private computeWindowAnalytics(snapshots: ObservationSnapshot[]): ObservationWindowAnalytics {
    if (snapshots.length === 0) {
      return this.computeInitialAnalytics();
    }

    const n = snapshots.length;
    const scores = snapshots.map(s => s.score);
    const dangers = snapshots.map(s => s.dangerScore);
    const minScore = Math.min(...scores);
    const maxScore = Math.max(...scores);
    const sumScore = scores.reduce((a, b) => a + b, 0);
    const meanScore = Math.round(sumScore / n);

    const sumDanger = dangers.reduce((a, b) => a + b, 0);
    const meanDanger = Math.round(sumDanger / n);

    // Variance & StdDev of score
    const variance = scores.reduce((acc, val) => acc + Math.pow(val - meanScore, 2), 0) / n;
    const scoreVariance = parseFloat(Math.sqrt(variance).toFixed(1));

    // Score velocity: change across last 10 snapshots or available span
    const sampleSpan = Math.min(10, n);
    const recentScore = snapshots[n - 1].score;
    const pastScore = snapshots[n - sampleSpan].score;
    const scoreVelocity = parseFloat(((recentScore - pastScore) / (sampleSpan / 10)).toFixed(1));

    // Trend classifications
    const scoreTrend: 'RISING' | 'STEADY' | 'DECLINING' = 
      scoreVelocity > 2.0 ? 'RISING' : scoreVelocity < -2.0 ? 'DECLINING' : 'STEADY';

    // Danger trend
    const recentDanger = snapshots[n - 1].dangerScore;
    const pastDanger = snapshots[n - sampleSpan].dangerScore;
    const dangerDelta = recentDanger - pastDanger;
    const dangerTrend: 'RISING' | 'STEADY' | 'DECLINING' =
      dangerDelta > 3 ? 'RISING' : dangerDelta < -3 ? 'DECLINING' : 'STEADY';

    // Qualification rate
    const qualifiedCount = snapshots.filter(s => s.score >= this.config.qualifyingScoreThreshold && s.dangerScore < this.config.qualifyingDangerThreshold).length;
    const qualificationRate = Math.round((qualifiedCount / n) * 100);

    // Entry readiness rate
    const readyCount = snapshots.filter(s => s.selectedEntryDigit !== null).length;
    const entryReadinessRate = Math.round((readyCount / n) * 100);

    // Edge stability score (0-100) penalized by score variance and danger
    const edgeStabilityScore = Math.max(0, Math.min(100, Math.round(
      100 - (scoreVariance * 4) - (meanDanger * 0.3)
    )));

    const firstTime = snapshots[0].timestamp;
    const lastTime = snapshots[n - 1].timestamp;
    const windowDurationSeconds = Math.max(1, Math.round((lastTime - firstTime) / 1000));

    return {
      windowSize: n,
      windowDurationSeconds,
      meanScore,
      minScore,
      maxScore,
      scoreVelocity,
      scoreVariance,
      scoreTrend,
      meanDanger,
      dangerTrend,
      qualificationRate,
      entryReadinessRate,
      edgeStabilityScore,
    };
  }

  private computeInitialAnalytics(): ObservationWindowAnalytics {
    return {
      windowSize: 0,
      windowDurationSeconds: 0,
      meanScore: 0,
      minScore: 0,
      maxScore: 0,
      scoreVelocity: 0,
      scoreVariance: 0,
      scoreTrend: 'STEADY',
      meanDanger: 20,
      dangerTrend: 'STEADY',
      qualificationRate: 0,
      entryReadinessRate: 0,
      edgeStabilityScore: 100,
    };
  }

  public getPropositionObservation(market: string, contract: ContractType): PropositionObservationState | null {
    return this.propositionStates.get(`${market}_${contract}`) || null;
  }

  public getMarketObservation(market: string): MarketObservationState | null {
    return this.marketStates.get(market) || null;
  }

  public getAllPropositionObservations(): PropositionObservationState[] {
    return Array.from(this.propositionStates.values());
  }

  public getAllMarketObservations(): MarketObservationState[] {
    return Array.from(this.marketStates.values());
  }

  public clear(): void {
    this.propositionStates.clear();
    this.marketStates.clear();
  }
}

export const observationLayer = new ObservationLayerEngine();
