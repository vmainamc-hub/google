import { describe, it, expect, beforeEach } from 'vitest';
import { EntryTriggerEngine } from './entry-trigger';
import { CanonicalDigitState, TickRecord, Digit } from '../types/sentinel';

describe('EntryTriggerEngine — Entry Digit Latching & DBot Win Expectancy', () => {
  beforeEach(() => {
    EntryTriggerEngine.resetLatches();
  });

  const mockDigitStats: Record<Digit, any> = {
    0: { digit: 0, count: 10, percentage: 10, pressure: 50, velocity: 0, lastOccurrenceIndex: 5 },
    1: { digit: 1, count: 10, percentage: 10, pressure: 50, velocity: 0, lastOccurrenceIndex: 5 },
    2: { digit: 2, count: 10, percentage: 10, pressure: 50, velocity: 0, lastOccurrenceIndex: 5 },
    3: { digit: 3, count: 10, percentage: 10, pressure: 50, velocity: 0, lastOccurrenceIndex: 5 },
    4: { digit: 4, count: 10, percentage: 10, pressure: 50, velocity: 0, lastOccurrenceIndex: 5 },
    5: { digit: 5, count: 10, percentage: 10, pressure: 50, velocity: 0, lastOccurrenceIndex: 5 },
    6: { digit: 6, count: 10, percentage: 10, pressure: 50, velocity: 0.5, lastOccurrenceIndex: 5 },
    7: { digit: 7, count: 10, percentage: 10, pressure: 55, velocity: 0.8, lastOccurrenceIndex: 2 },
    8: { digit: 8, count: 10, percentage: 10, pressure: 50, velocity: 0, lastOccurrenceIndex: 5 },
    9: { digit: 9, count: 10, percentage: 10, pressure: 50, velocity: 0, lastOccurrenceIndex: 5 },
  };

  const canonicalState: CanonicalDigitState = {
    totalTicks: 100,
    digitStats: mockDigitStats,
    greenDigit: 7,
    secondGreenDigit: 6,
    redDigit: 1,
    secondRedDigit: 0,
    mostIncreasingDigit: 7,
    mostDecreasingDigit: 1,
    evenPercentage: 50,
    oddPercentage: 50,
    entropy: 0.98,
    lastUpdated: Date.now(),
  };

  // Generate 60 ticks where digit 7 is consistently followed by 8 or 9 (winning for OVER_2)
  const history: TickRecord[] = [];
  for (let i = 0; i < 60; i++) {
    if (i % 6 === 0) {
      history.push({ epoch: i, quote: 100 + i, digit: 7, symbol: '1HZ10V' });
      history.push({ epoch: i + 1, quote: 100 + i + 1, digit: 8, symbol: '1HZ10V' });
      history.push({ epoch: i + 2, quote: 100 + i + 2, digit: 9, symbol: '1HZ10V' });
      i += 2;
    } else {
      history.push({ epoch: i, quote: 100 + i, digit: ((i % 5) + 3) as Digit, symbol: '1HZ10V' });
    }
  }

  it('selects a high-expectancy entry digit for OVER_2 (e.g. 7) avoiding trap digits 0 and 1', () => {
    const res = EntryTriggerEngine.selectEntryDigit('1HZ10V', 'OVER_2', canonicalState, history);
    expect(res.selectedEntryDigit).not.toBeNull();
    // Must not select trap digits 0, 1, or barrier 2
    expect(res.selectedEntryDigit).not.toBe(0);
    expect(res.selectedEntryDigit).not.toBe(1);
    expect(res.selectedEntryDigit).not.toBe(2);
    expect(res.entryConfidence).toBeGreaterThanOrEqual(50);
  });

  it('maintains the latched entry digit across subsequent ticks within the 60s hold window', () => {
    const start = 1_000_000;
    // Tick 1
    const res1 = EntryTriggerEngine.selectEntryDigit('1HZ10V', 'OVER_2', canonicalState, history, false, start);
    const chosenDigit = res1.selectedEntryDigit;
    expect(chosenDigit).not.toBeNull();

    // Tick 2: 15 seconds later with slight tick noise
    const modifiedHistory = [...history, { epoch: 100, quote: 200, digit: 6 as Digit, symbol: '1HZ10V' }];
    const res2 = EntryTriggerEngine.selectEntryDigit('1HZ10V', 'OVER_2', canonicalState, modifiedHistory, false, start + 15_000);

    // Entry digit must stay latched!
    expect(res2.selectedEntryDigit).toBe(chosenDigit);
    expect(res2.isLocked).toBe(true);
    expect(res2.lockRemainingSeconds).toBe(45);
  });

  it('allows manual scan forceFresh=true to re-evaluate and start a new 60s latch', () => {
    const start = 1_000_000;
    EntryTriggerEngine.selectEntryDigit('1HZ10V', 'OVER_2', canonicalState, history, false, start);

    // Force fresh manual scan
    const resFresh = EntryTriggerEngine.selectEntryDigit('1HZ10V', 'OVER_2', canonicalState, history, true, start + 10_000);
    expect(resFresh.selectedEntryDigit).not.toBeNull();
    expect(resFresh.lockRemainingSeconds).toBe(60);
  });
});
