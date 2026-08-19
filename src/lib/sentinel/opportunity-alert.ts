import { OpportunityAlert, SentinelCandidateReport } from './types';

/**
 * ALERT LAYER — Proactive Opportunity Alert Engine (opportunity-alert.ts)
 * Question: When is an opportunity significant enough to actively alert the operator?
 * 
 * Rules:
 * - Computes no new maths — watches pipeline outputs.
 * - Alerts fire only on new episode or material change, never spamming every tick.
 */
export class OpportunityAlertEngine {
  private lastAlertEpisode: {
    market: string;
    contract: string;
    epoch: number;
    score: number;
  } | null = null;

  public evaluateAlert(candidate: SentinelCandidateReport): OpportunityAlert | null {
    if (candidate.signalState === 'BLOCKED' || candidate.finalScore < 70) {
      return null;
    }

    const now = Date.now();
    let isNewEpisode = false;

    if (!this.lastAlertEpisode) {
      isNewEpisode = true;
    } else {
      const isDifferentCandidate = 
        this.lastAlertEpisode.market !== candidate.market || 
        this.lastAlertEpisode.contract !== candidate.contract;
      
      const timeElapsed = now - this.lastAlertEpisode.epoch;
      const materialScoreChange = Math.abs(candidate.finalScore - this.lastAlertEpisode.score) >= 10;

      if (isDifferentCandidate || timeElapsed > 90000 || materialScoreChange) {
        isNewEpisode = true;
      }
    }

    if (!isNewEpisode) return null;

    this.lastAlertEpisode = {
      market: candidate.market,
      contract: candidate.contract,
      epoch: now,
      score: candidate.finalScore,
    };

    let priority: 'CRITICAL' | 'HIGH' | 'INFO' = 'INFO';
    if (candidate.finalScore >= 85 && candidate.relativeEdge.relativeEdge >= 5.0) {
      priority = 'CRITICAL';
    } else if (candidate.finalScore >= 75) {
      priority = 'HIGH';
    }

    return {
      id: `alert_${now}`,
      timestamp: now,
      market: candidate.market,
      contract: candidate.contract,
      score: candidate.finalScore,
      signalState: candidate.signalState,
      relativeEdge: candidate.relativeEdge.relativeEdge,
      entryDigit: candidate.entryPoint.preferredEntryDigit,
      instruction: candidate.executionInstruction.unifiedInstruction,
      isNewEpisode: true,
      priority,
      verdictSentence: candidate.singleSentenceVerdict,
    };
  }
}

export const opportunityAlertEngine = new OpportunityAlertEngine();
