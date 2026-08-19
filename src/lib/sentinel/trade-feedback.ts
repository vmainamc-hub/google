import { Digit, ContractType, MarketRegime } from '../../types/sentinel';
import { TradeFeedbackRecord, TouchClass, LosingPressureLevel } from './types';

const STORAGE_KEY = 'apex_sentinel_trade_feedback_v3';
const MAX_STORED_RECORDS = 1000;

/**
 * LEARNING & FEEDBACK — Trade Feedback Engine (trade-feedback.ts)
 * Rule: "A signal shown is not a trade taken."
 * 
 * Only records what the operator explicitly confirmed, freezes context snapshot,
 * and persists to browser localStorage with 1,000 record cap.
 */
export class TradeFeedbackStore {
  private records: TradeFeedbackRecord[] = [];

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        this.records = JSON.parse(raw);
      }
    } catch (e) {
      console.warn('Failed to load trade feedback from localStorage:', e);
      this.records = [];
    }
  }

  private saveToStorage() {
    try {
      if (this.records.length > MAX_STORED_RECORDS) {
        this.records = this.records.slice(this.records.length - MAX_STORED_RECORDS);
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.records));
    } catch (e) {
      console.warn('Failed to save trade feedback to localStorage:', e);
    }
  }

  public recordFeedback(
    market: string,
    contract: ContractType,
    entryDigit: Digit,
    isConfirmedTrade: boolean,
    result: 'WIN' | 'LOSS' | undefined,
    outcomeCategory: TradeFeedbackRecord['outcomeCategory'],
    notes: string,
    score: number,
    touchClass: TouchClass,
    losingPressure: LosingPressureLevel,
    regime: MarketRegime = 'CALM'
  ): TradeFeedbackRecord {
    const record: TradeFeedbackRecord = {
      id: `tf_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: Date.now(),
      market,
      contract,
      entryDigit,
      isConfirmedTrade,
      result,
      outcomeCategory,
      notes,
      frozenSnapshot: {
        score,
        touchClass,
        losingPressure,
        regime,
      },
    };

    this.records.unshift(record);
    this.saveToStorage();
    return record;
  }

  public getAllRecords(): TradeFeedbackRecord[] {
    return [...this.records];
  }

  public getConfirmedTrades(): TradeFeedbackRecord[] {
    return this.records.filter(r => r.isConfirmedTrade && r.result !== undefined);
  }

  public getObservations(): TradeFeedbackRecord[] {
    return this.records.filter(r => !r.isConfirmedTrade || r.outcomeCategory === 'NOT_TRADED_OBSERVATION');
  }

  public clear(): void {
    this.records = [];
    localStorage.removeItem(STORAGE_KEY);
  }
}

export const tradeFeedbackStore = new TradeFeedbackStore();
