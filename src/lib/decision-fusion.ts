import { 
  OpportunityCandidate, 
  CanonicalDigitState, 
  ContractType, 
  TickRecord, 
  SignalState, 
  EngineAgreementState,
  ScanMemoryRecord 
} from '../types/sentinel';
import { CONTRACT_LIST, CONTRACT_SPECS, SUPPORTED_MARKETS, DEFAULT_CONFIG } from './constants';
import { LosingSideIntelligenceEngine } from './losing-side';
import { EntryTriggerEngine } from './entry-trigger';
import { ExecutionSurvivalEngine } from './execution-survival';
import { FinalDecisionEngine } from './sentinel/final-decision';
import { CircuitBreakerEngine } from './risk/circuit-breaker';
import { scanMemory } from './sentinel/scan-memory';
import { contractPsychology } from './sentinel/digit-psychology';
import { computePressureField, PRESSURE_WINDOW, PRESSURE_SUB } from './precision-edge-v2/pressure-engine';
import { CircuitBreakerState } from '../types/sentinel';
import {
  resolveLeaderLock,
  LeaderLockState,
  LeaderLockResult,
  DEFAULT_LEADER_LOCK_CONFIG,
  LeaderLockCandidateInput,
} from './apex/leader-lock';
import { buildDigitIntel } from './apex/digit-intel';
import { winningSideMomentum, applyWinningSideMomentum } from './sentinel/winning-side-momentum';
import { evaluateSignalGovernance } from './apex/global-veto';
import { observationLayer } from './sentinel/observation-layer';

export class DecisionFusionEngine {
  private scanMemory: ScanMemoryRecord[] = [];
  private leaderLockState: LeaderLockState | null = null;
  private currentCircuitBreaker: CircuitBreakerState = {
    tripped: false,
    reason: null,
    consecutiveLosses: 0,
    sessionDrawdownPct: 0,
    sustainedGlobalDanger: 25,
    cooldownUntil: null,
  };

  public updateCircuitBreaker(state: CircuitBreakerState) {
    this.currentCircuitBreaker = state;
  }

  public getCircuitBreaker(): CircuitBreakerState {
    return this.currentCircuitBreaker;
  }

  public lockLeader(key: string, lockedAt: number = Date.now()): void {
    this.leaderLockState = {
      lockedKey: key,
      lockedAt,
    };
  }

  public resetLeaderLock(): void {
    this.leaderLockState = null;
  }

  public getLeaderLockState(): LeaderLockState | null {
    return this.leaderLockState;
  }

  public scoreAllCandidates(
    marketStates: Map<string, { canonical: CanonicalDigitState; history: TickRecord[] }>,
    openPositions: { market: string; stake: number }[] = [],
    forceFresh: boolean = false
  ): {
    bestOpportunity: OpportunityCandidate | null;
    rankedCandidates: OpportunityCandidate[];
    leaderLock?: LeaderLockResult | null;
    scanTimestamp: number;
  } {
    const candidates: OpportunityCandidate[] = [];
    const now = Date.now();

    if (forceFresh) {
      this.leaderLockState = null;
    }

    marketStates.forEach(({ canonical, history }, symbol) => {
      const marketMeta = SUPPORTED_MARKETS.find(m => m.symbol === symbol);
      if (!marketMeta || !marketMeta.isActive || canonical.totalTicks < 20) return;

      const tailDigit = history.length > 0 ? history[history.length - 1].digit : canonical.greenDigit;

      // Compute Live Scarcity & Pressure Field once per market across the canonical/kinetic window
      const rawDigits = history.map(t => t.digit);
      const pressureField = computePressureField(rawDigits, PRESSURE_WINDOW, PRESSURE_SUB);
      const digitIntel = buildDigitIntel(rawDigits);

      // Evaluate each supported Over/Under contract for this market
      CONTRACT_LIST.forEach((contract) => {
        const spec = CONTRACT_SPECS[contract];
        const isOver = spec.direction === 'OVER';

        // 1. Base Empirical Win Rate
        let winningCount = 0;
        spec.winningDigits.forEach(d => {
          winningCount += canonical.digitStats[d].count;
        });
        const empiricalWinRate = (winningCount / canonical.totalTicks) * 100;
        const theoreticalPct = spec.theoreticalProbability * 100;
        const absoluteEdge = parseFloat((empiricalWinRate - theoreticalPct).toFixed(2));

        // 2. Losing-Side Assessment (Generalized + Special 1/8)
        const losingSide = LosingSideIntelligenceEngine.evaluateLosingSide(contract, canonical);

        // 3. Entry Point & Touch-Aware Entry Trigger
        const entryPointRes = EntryTriggerEngine.selectEntryDigit(symbol, contract, canonical, history, forceFresh, now);
        const entryTrigger = EntryTriggerEngine.evaluateEntryTrigger(
          contract,
          entryPointRes.selectedEntryDigit,
          history,
          tailDigit
        );

        // 4. Level-2 Touch-Aware Execution Survival
        const survivalMetrics = ExecutionSurvivalEngine.computeSurvivalMetrics(
          symbol,
          contract,
          entryPointRes.selectedEntryDigit,
          history
        );

        // 5. Compute Danger Score (0 - 100)
        let dangerScore = losingSide.aggregateLosingScore * 0.55;
        if (canonical.entropy < 0.85) dangerScore += 15; // Extreme concentration risk
        if (losingSide.specialRiskActive) dangerScore += 12;
        if (survivalMetrics.survivalLabel === 'FRAGILE') dangerScore += 15;
        dangerScore = Math.max(5, Math.min(95, Math.round(dangerScore)));

        // 6. Contract Psychology & Behavioral Digit Hard-Blocking with Scarcity/Pressure Engine
        const digitPsychology = contractPsychology(contract, canonical, pressureField);
        const psychologyBonus = digitPsychology.rankingDelta;

        // 7. Winning Side Momentum (strictly reward-only modifier)
        const winningMom = winningSideMomentum(digitIntel, spec.winningDigits);

        // 8. Governance & Global Veto Check (Level 1 & 2)
        const governanceTags: string[] = [
          `CONTRACT:${spec.direction}`,
          `SIDE_DIGIT:${digitPsychology.positions?.find(p => p.role === 'GREEN')?.digit ?? 'NONE'}`,
          `LOSING_SIDE:${losingSide.losingPressureLevel === 'HOSTILE' ? 'RISING' : 'CALM'}`,
        ];
        const governance = evaluateSignalGovernance({
          tags: governanceTags,
          contract,
          symbol,
          entryDigit: entryPointRes.selectedEntryDigit,
        });

        // 9. Engine Agreement
        let engineAgreement: EngineAgreementState = 'NEUTRAL';
        const agreesCount = (absoluteEdge > 0 ? 1 : 0) + 
                            (losingSide.losingPressureLevel === 'CALM' ? 1 : 0) + 
                            (entryPointRes.selectedEntryDigit !== null ? 1 : 0) + 
                            (survivalMetrics.survivalLabel === 'STRONG' ? 1 : 0);

        if (agreesCount >= 3 && dangerScore <= 40 && !digitPsychology.hardBlock && !governance.vetoed) {
          engineAgreement = 'SUPPORT';
        } else if (losingSide.isHardBlocked || digitPsychology.hardBlock || governance.vetoed || dangerScore >= 75) {
          engineAgreement = 'STRONG_CONFLICT';
        } else if (dangerScore >= 55 || absoluteEdge < -2.0) {
          engineAgreement = 'CONFLICT';
        }

        // 10. Bounded Score Fusion
        // Base score anchors around 55 + edge scaled + entry quality - danger penalty
        let baseScore = 55 + (absoluteEdge * 3.0);
        baseScore += psychologyBonus;
        baseScore += (entryPointRes.entryConfidence - 60) * 0.25;
        baseScore += entryTrigger.rankingModifier; // Level 2.5 touch modifier (-4 to +4)
        baseScore -= (dangerScore * 0.35);

        // Survival modifier
        if (survivalMetrics.survivalLabel === 'STRONG') baseScore += 4;
        else if (survivalMetrics.survivalLabel === 'FRAGILE') baseScore -= 6;

        // Apply Winning Side Momentum modifier (reward only 1.0 to 1.06)
        baseScore = baseScore * winningMom.modifier;

        // Apply Level 2 governance penalty (if any)
        baseScore -= governance.suggestedPenalty;

        // Primary preference tie-breaker (+4 for Over 2 / Under 7)
        if (spec.isPrimaryPreference) {
          baseScore += DEFAULT_CONFIG.primaryPreferenceBonus;
        }

        // Derive scan memory freshness and stagnation penalty
        const scanDeriv = scanMemory.derive(symbol, contract, Math.round(baseScore), entryPointRes.selectedEntryDigit);
        baseScore -= scanDeriv.stagnationPenalty;

        // Hard Block check (Losing Side, Digit Psychology, or Level 1 Global Veto)
        const isHardBlocked = losingSide.isHardBlocked || digitPsychology.hardBlock || governance.vetoed;
        if (isHardBlocked) {
          baseScore = Math.min(20, baseScore);
        }

        const opportunityScore = Math.max(10, Math.min(98, Math.round(baseScore)));
        const confidence = Math.max(30, Math.min(95, Math.round(
          70 + (absoluteEdge * 1.5) - (dangerScore * 0.2) + (entryPointRes.selectedEntryDigit !== null ? 5 : -10)
        )));

        // Compute Persistence & Stability from Scan Memory
        const { persistence, stability } = this.calculatePersistenceAndStability(symbol, contract, opportunityScore);
        const freshnessScore = Math.max(20, Math.min(100, 100 - Math.round(scanDeriv.dominanceDurationSeconds / 12)));

        // Classify Unified Signal State
        let signalState: SignalState = 'WATCH';
        if (isHardBlocked || engineAgreement === 'STRONG_CONFLICT') {
          signalState = 'BLOCKED';
        } else if (opportunityScore >= DEFAULT_CONFIG.minScoreForStrong && entryPointRes.selectedEntryDigit !== null && dangerScore < 45) {
          signalState = 'STRONG';
        } else if (opportunityScore >= DEFAULT_CONFIG.minScoreForValid) {
          if (entryPointRes.selectedEntryDigit !== null) {
            signalState = 'VALID';
          } else {
            signalState = 'VALID_WAIT_ENTRY';
          }
        } else if (opportunityScore >= DEFAULT_CONFIG.minScoreForWatch) {
          signalState = 'WATCH';
        } else {
          signalState = 'EXPLORATORY';
        }

        // Structured Evidence & Invalidation Conditions
        const whyNumberOne: string[] = [];
        whyNumberOne.push(`Absolute edge is +${absoluteEdge}% over ${theoreticalPct}% theoretical benchmark.`);
        whyNumberOne.push(`Losing side (${losingSide.losingDigits.join(', ')}) pressure is ${losingSide.losingPressureLevel.toLowerCase()} with aggregate threat at ${losingSide.aggregateLosingScore}/100.`);
        if (winningMom.modifier > 1.0) {
          whyNumberOne.push(`Winning-side momentum confirmed: ${winningMom.reason} (Score boost ×${winningMom.modifier.toFixed(3)}).`);
        }
        if (governance.reasons.length > 0 && !governance.vetoed) {
          whyNumberOne.push(`Governance risk: ${governance.reasons.join('; ')}.`);
        }
        if (entryPointRes.selectedEntryDigit !== null) {
          whyNumberOne.push(`Validated entry point discovered on digit ${entryPointRes.selectedEntryDigit} with ${entryTrigger.preferredTouch.toLowerCase().replace('_', ' ')} preference.`);
        } else {
          whyNumberOne.push(`Directional edge is positive; entry digit is currently waiting for higher statistical clearance.`);
        }
        if (!survivalMetrics.isInsufficient) {
          whyNumberOne.push(`Post-entry survival demonstrates ${survivalMetrics.run1WinRate}% Run 1 win rate and ${survivalMetrics.continuationRate}% continuation.`);
        }
        if (scanDeriv.dominanceDurationSeconds > 300) {
          whyNumberOne.push(`Freshness Status: ${scanDeriv.freshnessStatus} (${Math.floor(scanDeriv.dominanceDurationSeconds / 60)}m continuous active).`);
        }

        const invalidationConditions: string[] = [];
        if (governance.vetoed) {
          invalidationConditions.push(`VETOED BY OPERATOR GLOBAL RISK RULE: ${governance.reasons[0]}`);
        }
        invalidationConditions.push(`Sudden acceleration in losing-side digits (${losingSide.losingDigits.join(', ')}) above velocity +2.0%.`);
        if (losingSide.specialRiskDigit !== null) {
          invalidationConditions.push(`Abnormal clustering or rapid repeat appearances of special watch digit ${losingSide.specialRiskDigit}.`);
        }
        invalidationConditions.push(`Danger score spike exceeding 65/100 or entropy breakdown.`);

        candidates.push({
          id: `${symbol}_${contract}`,
          market: symbol,
          marketDisplayName: marketMeta.displayName,
          contract,
          direction: spec.direction,
          barrier: spec.barrier,
          opportunityScore,
          confidence,
          absoluteEdge,
          relativeEdge: 0, // Populated after sorting
          dangerScore,
          persistenceScore: persistence,
          stabilityScore: stability,
          freshnessScore,
          signalState,
          engineAgreement,
          canonicalState: canonical,
          losingSide,
          pressureField,
          digitPsychology,
          digitIntel,
          winningMomentum: winningMom,
          governance,
          selectedEntryDigit: entryPointRes.selectedEntryDigit,
          entryConfidence: entryPointRes.entryConfidence,
          entryTrigger,
          validityWindowSeconds: entryPointRes.validityWindowSeconds,
          validUntil: now + (entryPointRes.validityWindowSeconds * 1000),
          survivalMetrics,
          whyNumberOne,
          invalidationConditions,
          timestamp: now,
        });
      });
    });

    // Sort descending by opportunityScore
    candidates.sort((a, b) => b.opportunityScore - a.opportunityScore);

    // Calculate relative statistical edge vs runner-up (percentage points)
    if (candidates.length > 0) {
      const topEdge = candidates[0].absoluteEdge;
      const runnerUpEdge = candidates.length > 1 ? candidates[1].absoluteEdge : topEdge - 1.2;
      
      candidates[0].relativeEdge = parseFloat(Math.max(0.2, topEdge - runnerUpEdge).toFixed(1));
      if (candidates.length > 1) {
        candidates[0].whyRunnerUpLost = `${candidates[1].marketDisplayName} (${candidates[1].contract.replace('_', ' ')}) has higher danger (${candidates[1].dangerScore}/100) and lower statistical separation.`;
      }

      for (let i = 1; i < candidates.length; i++) {
        candidates[i].relativeEdge = parseFloat((candidates[i].absoluteEdge - topEdge).toFixed(1));
      }
    }

    // Save scan memory snapshot
    this.recordScanMemory(candidates);

    // Stage 4: Apply Risk-Integrated Final Decision (Sizing, FDR Significance Guard, Exposure Cap, Circuit Breakers)
    const stage4Result = FinalDecisionEngine.evaluateStage4(
      candidates,
      this.currentCircuitBreaker,
      openPositions
    );

    const finalRanked = stage4Result.ranked;

    // Apply Non-Destructive Leader Lock Layer (1-minute hold & hysteresis)
    let leaderLockResult: LeaderLockResult | null = null;
    let displayedOpportunity: OpportunityCandidate | null = finalRanked.length > 0 ? finalRanked[0] : null;

    if (finalRanked.length > 0) {
      const candidateInputs: LeaderLockCandidateInput[] = finalRanked.map(c => ({
        key: c.id,
        score: c.opportunityScore,
        blocked: c.signalState === 'BLOCKED',
        changeClass: scanMemory.derive(c.market, c.contract, c.opportunityScore, c.selectedEntryDigit).updateType === 'MATERIAL_CHANGE' ? 'MATERIAL CHANGE' : 'NORMAL UPDATE',
      }));

      const { result, nextState } = resolveLeaderLock(
        candidateInputs,
        this.leaderLockState,
        DEFAULT_LEADER_LOCK_CONFIG,
        now
      );

      this.leaderLockState = nextState;
      leaderLockResult = result;

      displayedOpportunity = result.displayedKey
        ? (finalRanked.find(c => c.id === result.displayedKey) || finalRanked[0])
        : finalRanked[0];

      finalRanked.forEach(c => {
        c.leaderLock = result;
      });
      if (displayedOpportunity) {
        displayedOpportunity.leaderLock = result;
      }
    }

    // Stateful Market / Proposition Observation Layer
    if (finalRanked.length > 0) {
      const { propositionStates } = observationLayer.observeCandidates(finalRanked, now);
      finalRanked.forEach(c => {
        c.observationState = propositionStates.get(c.id);
      });
      if (displayedOpportunity) {
        displayedOpportunity.observationState = propositionStates.get(displayedOpportunity.id);
      }
    }

    return {
      bestOpportunity: displayedOpportunity,
      rankedCandidates: finalRanked,
      leaderLock: leaderLockResult,
      scanTimestamp: now,
    };
  }

  private recordScanMemory(candidates: OpportunityCandidate[]) {
    const record: ScanMemoryRecord = {
      scanEpoch: Date.now(),
      rankedCandidates: candidates.slice(0, 10).map((c, idx) => ({
        market: c.market,
        contract: c.contract,
        score: c.opportunityScore,
        rank: idx + 1,
      })),
    };

    this.scanMemory.push(record);
    if (this.scanMemory.length > DEFAULT_CONFIG.maxScanHistory) {
      this.scanMemory.shift();
    }
  }

  private calculatePersistenceAndStability(
    symbol: string,
    contract: ContractType,
    currentScore: number
  ): { persistence: number; stability: number } {
    if (this.scanMemory.length < 2) {
      return { persistence: 80, stability: 85 };
    }

    let top3Appearances = 0;
    const pastScores: number[] = [];

    this.scanMemory.forEach(scan => {
      const match = scan.rankedCandidates.find(c => c.market === symbol && c.contract === contract);
      if (match) {
        if (match.rank <= 3) top3Appearances++;
        pastScores.push(match.score);
      }
    });

    const persistence = Math.round((top3Appearances / this.scanMemory.length) * 100);

    // Stability: Variance of score
    if (pastScores.length > 1) {
      const mean = pastScores.reduce((a, b) => a + b, 0) / pastScores.length;
      const variance = pastScores.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / pastScores.length;
      const stdDev = Math.sqrt(variance);
      const stability = Math.max(20, Math.min(98, Math.round(100 - (stdDev * 8))));
      return { persistence, stability };
    }

    return { persistence: Math.max(50, persistence), stability: 82 };
  }
}

export const decisionFusionEngine = new DecisionFusionEngine();
