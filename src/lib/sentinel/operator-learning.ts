import { Digit, ContractType } from '../../types/sentinel';
import { OperatorHypothesis, HypothesisStatus } from './types';
import { tradeFeedbackStore } from './trade-feedback';

const HYPOTHESES_STORAGE_KEY = 'apex_sentinel_hypotheses_v3';
const HALF_LIFE_DAYS = 7;
const HALF_LIFE_MS = HALF_LIFE_DAYS * 24 * 60 * 60 * 1000;

/**
 * LEARNING & FEEDBACK — Causal Operator Learning Engine (operator-learning.ts)
 * Question: How does operator feedback causally graduate into validated rule modifiers?
 * 
 * Rules:
 * - Strictly causal: only trades AFTER the hypothesis creation validate it (no look-ahead).
 * - Status ladder: OBSERVATION -> EMERGING -> SUPPORTED -> VALIDATED / DISCOUNTED.
 * - Caps: Entry Digit modifier ±6.0 max, Ranking modifier ±2.5 max.
 * - Time decay: 7-day exponential half-life decay.
 */
export class OperatorLearningEngine {
  private hypotheses: OperatorHypothesis[] = [];

  constructor() {
    this.loadFromStorage();
    if (this.hypotheses.length === 0) {
      this.initSeedHypotheses();
    }
  }

  private initSeedHypotheses() {
    this.hypotheses = [
      {
        id: 'hyp_seed_first_touch',
        createdEpoch: Date.now() - (3 * 24 * 3600 * 1000),
        lastUpdatedEpoch: Date.now(),
        category: 'TOUCH_PREFERENCE',
        description: 'First touch after gap >= 7 ticks exhibits higher continuation on Volatility 10/25 indices',
        status: 'SUPPORTED',
        sampleCount: 24,
        winRate: 68.5,
        causalTradesAfterEpoch: 18,
        rankingModifier: 1.8,
        entryDigitModifier: 3.5,
        decayFactor: 0.85,
      },
      {
        id: 'hyp_seed_hazard_digit',
        createdEpoch: Date.now() - (4 * 24 * 3600 * 1000),
        lastUpdatedEpoch: Date.now(),
        category: 'SPECIAL_DIGIT',
        description: 'Consecutive digit 1 prints precede rapid downward clustering for Over contracts',
        status: 'VALIDATED',
        sampleCount: 38,
        winRate: 74.2,
        causalTradesAfterEpoch: 29,
        rankingModifier: -2.2,
        entryDigitModifier: -5.0,
        decayFactor: 0.92,
      },
    ];
    this.saveToStorage();
  }

  private loadFromStorage() {
    try {
      const raw = localStorage.getItem(HYPOTHESES_STORAGE_KEY);
      if (raw) {
        this.hypotheses = JSON.parse(raw);
      }
    } catch (e) {
      console.warn('Failed to load hypotheses from storage:', e);
    }
  }

  private saveToStorage() {
    try {
      localStorage.setItem(HYPOTHESES_STORAGE_KEY, JSON.stringify(this.hypotheses));
    } catch (e) {
      console.warn('Failed to save hypotheses to storage:', e);
    }
  }

  public registerHypothesis(
    category: OperatorHypothesis['category'],
    description: string,
    initialRankingModifier: number = 0,
    initialEntryDigitModifier: number = 0
  ): OperatorHypothesis {
    const item: OperatorHypothesis = {
      id: `hyp_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      createdEpoch: Date.now(),
      lastUpdatedEpoch: Date.now(),
      category,
      description,
      status: 'OBSERVATION',
      sampleCount: 0,
      winRate: 50.0,
      causalTradesAfterEpoch: 0,
      rankingModifier: Math.max(-2.5, Math.min(2.5, initialRankingModifier)),
      entryDigitModifier: Math.max(-6.0, Math.min(6.0, initialEntryDigitModifier)),
      decayFactor: 1.0,
    };

    this.hypotheses.unshift(item);
    this.saveToStorage();
    return item;
  }

  /**
   * Causal re-evaluation against trades that occurred AFTER the hypothesis was created
   */
  public evaluateCausalValidation(): void {
    const confirmedTrades = tradeFeedbackStore.getConfirmedTrades();
    const now = Date.now();

    this.hypotheses.forEach(hyp => {
      // 1. Calculate 7-day half-life decay
      const ageMs = now - hyp.createdEpoch;
      const decayFactor = Math.pow(0.5, ageMs / HALF_LIFE_MS);
      hyp.decayFactor = parseFloat(decayFactor.toFixed(3));

      // 2. Filter trades that occurred strictly AFTER hyp.createdEpoch
      const causalTrades = confirmedTrades.filter(t => t.timestamp > hyp.createdEpoch);
      hyp.causalTradesAfterEpoch = causalTrades.length;

      if (causalTrades.length === 0) {
        hyp.status = 'OBSERVATION';
        return;
      }

      const wins = causalTrades.filter(t => t.result === 'WIN').length;
      const winRate = parseFloat(((wins / causalTrades.length) * 100).toFixed(1));
      hyp.winRate = winRate;
      hyp.sampleCount = causalTrades.length;

      // 3. Status Ladder Graduation
      if (causalTrades.length >= 25 && winRate >= 65.0) {
        hyp.status = 'VALIDATED';
        hyp.rankingModifier = parseFloat(Math.min(2.5, (winRate - 50) * 0.12 * decayFactor).toFixed(2));
        hyp.entryDigitModifier = parseFloat(Math.min(6.0, (winRate - 50) * 0.3 * decayFactor).toFixed(2));
      } else if (causalTrades.length >= 12 && winRate >= 60.0) {
        hyp.status = 'SUPPORTED';
        hyp.rankingModifier = parseFloat(Math.min(1.8, (winRate - 50) * 0.08 * decayFactor).toFixed(2));
        hyp.entryDigitModifier = parseFloat(Math.min(4.0, (winRate - 50) * 0.2 * decayFactor).toFixed(2));
      } else if (causalTrades.length >= 6) {
        if (winRate < 45.0) {
          hyp.status = 'DISCOUNTED';
          hyp.rankingModifier = parseFloat(Math.max(-2.5, (winRate - 50) * 0.1 * decayFactor).toFixed(2));
          hyp.entryDigitModifier = parseFloat(Math.max(-6.0, (winRate - 50) * 0.25 * decayFactor).toFixed(2));
        } else {
          hyp.status = 'EMERGING';
          hyp.rankingModifier = 0.5 * decayFactor;
          hyp.entryDigitModifier = 1.0 * decayFactor;
        }
      } else {
        hyp.status = 'OBSERVATION';
      }

      hyp.lastUpdatedEpoch = now;
    });

    this.saveToStorage();
  }

  public getHypotheses(): OperatorHypothesis[] {
    return [...this.hypotheses];
  }

  public getModifiersForContext(
    market: string,
    contract: ContractType,
    entryDigit: Digit
  ): { rankingAdjustment: number; entryDigitAdjustment: number; activeHypotheses: OperatorHypothesis[] } {
    let rankingAdjustment = 0;
    let entryDigitAdjustment = 0;
    const activeHypotheses: OperatorHypothesis[] = [];

    this.hypotheses.forEach(hyp => {
      if (hyp.status === 'VALIDATED' || hyp.status === 'SUPPORTED' || hyp.status === 'DISCOUNTED') {
        rankingAdjustment += hyp.rankingModifier;
        entryDigitAdjustment += hyp.entryDigitModifier;
        activeHypotheses.push(hyp);
      }
    });

    // Hard bounds
    rankingAdjustment = Math.max(-2.5, Math.min(2.5, rankingAdjustment));
    entryDigitAdjustment = Math.max(-6.0, Math.min(6.0, entryDigitAdjustment));

    return {
      rankingAdjustment,
      entryDigitAdjustment,
      activeHypotheses,
    };
  }
}

export const operatorLearning = new OperatorLearningEngine();
