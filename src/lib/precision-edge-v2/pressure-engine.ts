/**
 * PRECISION EDGE V2 — Live Digit Pressure & Scarcity Engine (pressure-engine.ts)
 * 
 * The PRIMARY reasoning substrate for Precision Edge and Sentinel Scarcity Intelligence.
 * Evaluates 1,000-tick empirical baseline vs. 150-tick kinetic sub-window to quantify
 * digit exhaustion, dominance, accumulation, and suppression across live ticks.
 */

import { Digit } from '../../types/sentinel';

/**
 * 1,000-tick canonical sample window for long-run distribution baseline.
 * Captures true stationary expectations and structural role definitions.
 */
export const PRESSURE_WINDOW = 1000;

/**
 * 150-tick kinetic momentum sub-window for short-term scarcity and pressure dynamics.
 * Deliberately set to 150 ticks (distinct from 200-tick structural recency) to isolate
 * high-frequency kinetic clustering and phase transitions before structural canonical shifts.
 */
export const PRESSURE_SUB = 150;

export type PressureState = 
  | 'dominant' 
  | 'building' 
  | 'recovering' 
  | 'neutral' 
  | 'exhausting' 
  | 'suppressed' 
  | 'fading';

export const BUILDING_STATES: readonly PressureState[] = ['building', 'dominant', 'recovering'] as const;
export const FADING_STATES: readonly PressureState[] = ['exhausting', 'suppressed', 'fading'] as const;

export interface PressureDigit {
  digit: Digit;
  count: number;
  percentage: number;
  subCount: number;
  subPercentage: number;
  momentum: number; // subPercentage - percentage
  pressure: number; // 0 to 100 normalized scarcity/pressure metric
  state: PressureState;
  ticksSinceLast: number;
  consecutiveCount: number;
}

export interface PressureField {
  digits: Record<Digit, PressureDigit>;
  dominantDigits: Digit[];
  suppressedDigits: Digit[];
  buildingDigits: Digit[];
  fadingDigits: Digit[];
  totalTicks: number;
  windowSize: number;
  subWindowSize: number;
  entropy: number;
  lastUpdated: number;
}

/**
 * Computes a standardized PressureField from a stream of raw digit values or tick records.
 */
export function computePressureField(
  rawDigits: (Digit | number)[] | { digit: Digit | number }[],
  windowSize: number = PRESSURE_WINDOW,
  subWindowSize: number = PRESSURE_SUB
): PressureField {
  // Normalize input array to numeric digits 0-9
  const digitsList: Digit[] = [];
  for (let i = 0; i < rawDigits.length; i++) {
    const item = rawDigits[i];
    const val = typeof item === 'object' && item !== null ? Number(item.digit) : Number(item);
    if (!isNaN(val) && val >= 0 && val <= 9) {
      digitsList.push(val as Digit);
    }
  }

  const totalTicks = digitsList.length;
  const longSlice = totalTicks > windowSize ? digitsList.slice(-windowSize) : digitsList;
  const subSlice = totalTicks > subWindowSize ? digitsList.slice(-subWindowSize) : digitsList;

  const longCount: Record<Digit, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
  const subCount: Record<Digit, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };

  for (let i = 0; i < longSlice.length; i++) {
    longCount[longSlice[i]]++;
  }
  for (let i = 0; i < subSlice.length; i++) {
    subCount[subSlice[i]]++;
  }

  const longLen = longSlice.length || 1;
  const subLen = subSlice.length || 1;

  const digitsRecord: Partial<Record<Digit, PressureDigit>> = {};
  const dominantDigits: Digit[] = [];
  const suppressedDigits: Digit[] = [];
  const buildingDigits: Digit[] = [];
  const fadingDigits: Digit[] = [];

  // Calculate Shannon entropy on long slice
  let entropySum = 0;

  for (let d = 0; d <= 9; d++) {
    const digit = d as Digit;
    const count = longCount[digit];
    const subC = subCount[digit];

    const percentage = parseFloat(((count / longLen) * 100).toFixed(2));
    const subPercentage = parseFloat(((subC / subLen) * 100).toFixed(2));
    const momentum = parseFloat((subPercentage - percentage).toFixed(2));

    // Calculate ticks since last appearance and consecutive tail
    let ticksSinceLast = totalTicks;
    let consecutiveCount = 0;

    for (let i = totalTicks - 1; i >= 0; i--) {
      if (digitsList[i] === digit) {
        ticksSinceLast = totalTicks - 1 - i;
        break;
      }
    }

    for (let i = totalTicks - 1; i >= 0; i--) {
      if (digitsList[i] === digit) {
        consecutiveCount++;
      } else {
        break;
      }
    }

    // Pressure calculation: baseline 50, scaled by deviation and kinetic momentum
    let pressure = 50 + (subPercentage - 10.0) * 3.5 + momentum * 2.5;
    if (ticksSinceLast <= 2) pressure += 5;
    if (consecutiveCount >= 2) pressure += 10;
    pressure = Math.max(0, Math.min(100, Math.round(pressure)));

    // Categorize State
    let state: PressureState = 'neutral';

    if (subPercentage >= 13.0 && momentum >= 0) {
      state = 'dominant';
      dominantDigits.push(digit);
    } else if (momentum >= 1.5 || (subPercentage >= 11.0 && momentum > 0.4)) {
      state = 'building';
      buildingDigits.push(digit);
    } else if (percentage <= 8.5 && momentum >= 1.2) {
      state = 'recovering';
      buildingDigits.push(digit);
    } else if (percentage >= 11.5 && momentum <= -1.2) {
      state = 'exhausting';
      fadingDigits.push(digit);
    } else if (subPercentage <= 7.0 && momentum <= 0) {
      state = 'suppressed';
      suppressedDigits.push(digit);
    } else if (momentum <= -1.5) {
      state = 'fading';
      fadingDigits.push(digit);
    } else {
      state = 'neutral';
    }

    digitsRecord[digit] = {
      digit,
      count,
      percentage,
      subCount: subC,
      subPercentage,
      momentum,
      pressure,
      state,
      ticksSinceLast,
      consecutiveCount,
    };

    const p = count / longLen;
    if (p > 0) {
      entropySum -= p * Math.log2(p);
    }
  }

  const maxEntropy = Math.log2(10);
  const normalizedEntropy = parseFloat((entropySum / maxEntropy).toFixed(4));

  return {
    digits: digitsRecord as Record<Digit, PressureDigit>,
    dominantDigits,
    suppressedDigits,
    buildingDigits,
    fadingDigits,
    totalTicks,
    windowSize: longLen,
    subWindowSize: subLen,
    entropy: normalizedEntropy,
    lastUpdated: Date.now(),
  };
}
