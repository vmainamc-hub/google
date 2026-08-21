import { describe, it, expect, beforeEach } from 'vitest';
import { ObservationLayerEngine, DEFAULT_OBSERVATION_CONFIG } from './observation-layer';
import { OpportunityCandidate, CanonicalDigitState, LosingSideAssessment } from '../../types/sentinel';

const mockCanonical: CanonicalDigitState = {
  totalTicks: 500,
  evenCount: 250,
  oddCount: 250,
  evenPercentage: 50,
  oddPercentage: 50,
  distribution: [],
  greenDigits: [2, 3],
  redDigits: [0, 9],
  primaryGreenDigit: 2,
  primaryRedDigit: 0,
  greenScore: 75,
  redScore: 25,
  entropy: 0.95,
  entropyStatus: 'NORMAL',
  distributionAnomaly: false,
};

const mockLosingSide: LosingSideAssessment = {
  contract: 'UNDER_7',
  losingDigits: [7, 8, 9],
  losingProbabilitySum: 22,
  maxLosingVelocity: 0.5,
  isSensitiveLosingAccelerating: false,
  losingPressureLevel: 'NORMAL',
  aggregateLosingScore: 25,
  specialRiskDigit: null,
  summary: 'Normal losing side',
};

function createMockCandidate(overrides: Partial<OpportunityCandidate> = {}): OpportunityCandidate {
  return {
    id: 'R_100_UNDER_7',
    market: 'R_100',
    marketDisplayName: 'Volatility 100 Index',
    contract: 'UNDER_7',
    direction: 'UNDER',
    barrier: 7,
    opportunityScore: 72,
    confidence: 85,
    absoluteEdge: 8.5,
    relativeEdge: 4.2,
    dangerScore: 20,
    persistenceScore: 90,
    stabilityScore: 92,
    freshnessScore: 95,
    signalState: 'VALID',
    engineAgreement: 'SUPPORT',
    canonicalState: mockCanonical,
    losingSide: mockLosingSide,
    selectedEntryDigit: 2,
    entryConfidence: 80,
    entryTrigger: {
      state: 'ARMED',
      preferredTouch: 'FIRST_TOUCH',
      consecutiveTouches: 1,
      triggerReason: 'Touch confirmed',
      isReadyNow: true,
    },
    validityWindowSeconds: 60,
    validUntil: Date.now() + 60000,
    survivalMetrics: {
      run1WinRate: 78,
      run2WinRate: 72,
      run3WinRate: 68,
      continuationRate: 85,
      twoInThreeRate: 90,
      survivalScore: 82,
      survivalLabel: 'STRONG',
      isInsufficient: false,
      sampleSize: 100,
      notes: [],
    },
    whyNumberOne: ['High edge'],
    invalidationConditions: ['Loss of edge'],
    timestamp: Date.now(),
    ...overrides,
  };
}

describe('ObservationLayerEngine', () => {
  let engine: ObservationLayerEngine;

  beforeEach(() => {
    engine = new ObservationLayerEngine({
      windowCapacity: 15,
      requiredConfirmations: 3,
      qualifyingScoreThreshold: 60,
      qualifyingDangerThreshold: 45,
      readyScoreThreshold: 68,
      standDownDangerThreshold: 55,
    });
  });

  it('starts in UNOBSERVED for newly discovered candidates (< 3 observations)', () => {
    const cand = createMockCandidate({ opportunityScore: 75 });
    const { propositionStates } = engine.observeCandidates([cand]);

    const state = propositionStates.get('R_100_UNDER_7');
    expect(state).toBeDefined();
    expect(state?.currentStage).toBe('UNOBSERVED');
    expect(state?.totalObservations).toBe(1);
  });

  it('progresses to QUALIFYING when observations reach threshold with high score', () => {
    const cand = createMockCandidate({ opportunityScore: 75, dangerScore: 20 });
    
    // 3 observations
    engine.observeCandidates([cand], 1000);
    engine.observeCandidates([cand], 2000);
    const { propositionStates } = engine.observeCandidates([cand], 3000);

    const state = propositionStates.get('R_100_UNDER_7');
    expect(state?.totalObservations).toBe(3);
    // 3 consecutive confirmations met with score 75 & selectedEntryDigit -> READY_FOR_ENTRY
    expect(state?.currentStage).toBe('READY_FOR_ENTRY');
    expect(state?.consecutiveQualifiedCount).toBe(3);
    expect(state?.confirmationProgress).toBe(100);
  });

  it('requires consecutive confirmations before reaching CONFIRMED without jumping prematurely on a single flash spike', () => {
    const lowCand = createMockCandidate({ opportunityScore: 50, dangerScore: 30, selectedEntryDigit: null });
    // First 3 baseline observations with low score -> OBSERVING
    engine.observeCandidates([lowCand], 1000);
    engine.observeCandidates([lowCand], 2000);
    let { propositionStates } = engine.observeCandidates([lowCand], 3000);
    let state = propositionStates.get('R_100_UNDER_7');
    expect(state?.currentStage).toBe('OBSERVING');

    // 1st spike observation (score 65) -> transitions to QUALIFYING, but NOT CONFIRMED yet
    const spikeCand = createMockCandidate({ opportunityScore: 65, dangerScore: 25, selectedEntryDigit: null });
    ({ propositionStates } = engine.observeCandidates([spikeCand], 4000));
    state = propositionStates.get('R_100_UNDER_7');
    expect(state?.currentStage).toBe('QUALIFYING');
    expect(state?.consecutiveQualifiedCount).toBe(1);
    expect(state?.confirmationProgress).toBe(33);

    // 2nd spike observation -> still QUALIFYING
    ({ propositionStates } = engine.observeCandidates([spikeCand], 5000));
    state = propositionStates.get('R_100_UNDER_7');
    expect(state?.currentStage).toBe('QUALIFYING');
    expect(state?.consecutiveQualifiedCount).toBe(2);
    expect(state?.confirmationProgress).toBe(67);

    // 3rd spike observation -> reaches CONFIRMED (3/3 confirmations)
    ({ propositionStates } = engine.observeCandidates([spikeCand], 6000));
    state = propositionStates.get('R_100_UNDER_7');
    expect(state?.currentStage).toBe('CONFIRMED');
    expect(state?.consecutiveQualifiedCount).toBe(3);
    expect(state?.confirmationProgress).toBe(100);
  });

  it('immediately transitions to INVALIDATED if global veto or hard block triggers', () => {
    const cand = createMockCandidate({ opportunityScore: 75 });
    // Reach confirmed stage
    for (let i = 0; i < 4; i++) {
      engine.observeCandidates([cand], 1000 + i * 1000);
    }
    let state = engine.getPropositionObservation('R_100', 'UNDER_7');
    expect(state?.currentStage).toBe('READY_FOR_ENTRY');

    // Veto triggers
    const vetoedCand = createMockCandidate({
      opportunityScore: 75,
      governance: {
        vetoed: true,
        reasons: ['Operator rule violation'],
        riskFlags: ['TEST_FLAG'],
        suggestedPenalty: 25,
      },
    });

    engine.observeCandidates([vetoedCand], 5000);
    state = engine.getPropositionObservation('R_100', 'UNDER_7');
    expect(state?.currentStage).toBe('INVALIDATED');
    expect(state?.transitions.length).toBeGreaterThan(0);
    expect(state?.transitions[0].triggerCategory).toBe('GLOBAL_VETO');
  });

  it('triggers STAND_DOWN on danger spike or hostile losing side', () => {
    const cand = createMockCandidate({ opportunityScore: 70, dangerScore: 20 });
    for (let i = 0; i < 4; i++) {
      engine.observeCandidates([cand], 1000 + i * 1000);
    }

    // Danger spikes to 65 (> 55 threshold)
    const dangerousCand = createMockCandidate({
      opportunityScore: 70,
      dangerScore: 65,
    });

    engine.observeCandidates([dangerousCand], 5000);
    const state = engine.getPropositionObservation('R_100', 'UNDER_7');
    expect(state?.currentStage).toBe('STAND_DOWN');
    expect(state?.transitions[0].triggerCategory).toBe('DANGER_SPIKE');
  });

  it('correctly calculates observation window analytics including score velocity and edge stability', () => {
    // Feed 5 increasing scores: 60, 64, 68, 72, 76
    for (let i = 0; i < 5; i++) {
      const cand = createMockCandidate({ opportunityScore: 60 + i * 4, dangerScore: 20 });
      engine.observeCandidates([cand], 1000 + i * 1000);
    }

    const state = engine.getPropositionObservation('R_100', 'UNDER_7');
    expect(state).toBeDefined();
    const analytics = state!.analytics;

    expect(analytics.windowSize).toBe(5);
    expect(analytics.meanScore).toBe(68);
    expect(analytics.minScore).toBe(60);
    expect(analytics.maxScore).toBe(76);
    expect(analytics.scoreTrend).toBe('RISING');
    expect(analytics.scoreVelocity).toBeGreaterThan(0);
    expect(analytics.qualificationRate).toBe(100);
  });

  it('aggregates market-level observation state accurately', () => {
    const c1 = createMockCandidate({ market: 'R_100', contract: 'UNDER_7', opportunityScore: 75, dangerScore: 22 });
    const c2 = createMockCandidate({ market: 'R_100', contract: 'OVER_2', opportunityScore: 62, dangerScore: 28 });
    
    for (let i = 0; i < 4; i++) {
      engine.observeCandidates([c1, c2], 1000 + i * 1000);
    }

    const mState = engine.getMarketObservation('R_100');
    expect(mState).toBeDefined();
    expect(mState?.market).toBe('R_100');
    expect(mState?.ticksObserved).toBe(4);
    expect(mState?.activePropositionsCount).toBe(2);
    expect(mState?.dominantPropositionKey).toBe('R_100_UNDER_7');
    expect(mState?.averageMarketDanger).toBe(25); // (22 + 28) / 2
    expect(mState?.marketStage).toBe('COLD_START'); // < 30 ticks
  });
});
