import { Digit, DigitStat, CanonicalDigitState, TickRecord } from '../types/sentinel';

/**
 * RECENCY_WINDOW = 200 ticks.
 * Deliberately captures macro structural distribution rotation and canonical baseline stability.
 * Distinct from PRESSURE_SUB (150 ticks in precision-edge-v2/pressure-engine.ts), which isolates
 * rapid kinetic momentum and short-term scarcity phase transitions before structural canonical shifts.
 */
export const RECENCY_WINDOW = 200;

export class CanonicalDigitEngine {
  private symbol: string;
  private maxHistory: number = 1000;
  private tickHistory: TickRecord[] = [];

  constructor(symbol: string, maxHistory: number = 1000) {
    this.symbol = symbol;
    this.maxHistory = maxHistory;
  }

  public addTick(tick: TickRecord) {
    this.tickHistory.push(tick);
    if (this.tickHistory.length > this.maxHistory) {
      this.tickHistory.shift();
    }
  }

  public addBatch(ticks: TickRecord[]) {
    this.tickHistory.push(...ticks);
    if (this.tickHistory.length > this.maxHistory) {
      this.tickHistory = this.tickHistory.slice(-this.maxHistory);
    }
  }

  public getHistory(): TickRecord[] {
    return this.tickHistory;
  }

  public computeCanonicalState(): CanonicalDigitState {
    const totalTicks = this.tickHistory.length;
    const digitStats: Record<Digit, DigitStat> = {
      0: this.createEmptyStat(0),
      1: this.createEmptyStat(1),
      2: this.createEmptyStat(2),
      3: this.createEmptyStat(3),
      4: this.createEmptyStat(4),
      5: this.createEmptyStat(5),
      6: this.createEmptyStat(6),
      7: this.createEmptyStat(7),
      8: this.createEmptyStat(8),
      9: this.createEmptyStat(9),
    };

    if (totalTicks === 0) {
      return {
        greenDigit: 0,
        secondGreenDigit: 1,
        redDigit: 8,
        secondRedDigit: 9,
        mostIncreasingDigit: 2,
        mostDecreasingDigit: 7,
        digitStats,
        totalTicks: 0,
        lastUpdated: Date.now(),
        entropy: 1.0,
        evenPercentage: 50.0,
        oddPercentage: 50.0,
      };
    }

    // 1. Calculate standard counts across full 1,000 window
    for (let i = 0; i < totalTicks; i++) {
      const d = this.tickHistory[i].digit;
      digitStats[d].count++;
    }

    // 2. Short window slices
    const last20 = this.tickHistory.slice(-20);
    const last50 = this.tickHistory.slice(-50);
    const last100 = this.tickHistory.slice(-100);

    last20.forEach(t => digitStats[t.digit].recentCount20++);
    last50.forEach(t => digitStats[t.digit].recentCount50++);
    last100.forEach(t => digitStats[t.digit].recentCount100++);

    // 3. Ticks since last & consecutive count
    for (let d = 0; d <= 9; d++) {
      const digit = d as Digit;
      let ticksSince = 0;
      let found = false;
      for (let i = totalTicks - 1; i >= 0; i--) {
        if (this.tickHistory[i].digit === digit) {
          found = true;
          break;
        }
        ticksSince++;
      }
      digitStats[digit].ticksSinceLast = found ? ticksSince : totalTicks;

      // Check current consecutive tail
      let consec = 0;
      for (let i = totalTicks - 1; i >= 0; i--) {
        if (this.tickHistory[i].digit === digit) {
          consec++;
        } else {
          break;
        }
      }
      digitStats[digit].consecutiveCount = consec;
    }

    // 4. Compute percentages, deviations, velocities & pressure with adaptive recency weighting
    let evenCount = 0;
    let oddCount = 0;

    for (let d = 0; d <= 9; d++) {
      const digit = d as Digit;
      const raw1000Pct = (digitStats[digit].count / totalTicks) * 100;
      
      const recentPct100 = last100.length > 0 ? (digitStats[digit].recentCount100 / last100.length) * 100 : raw1000Pct;
      const recentPct50 = last50.length > 0 ? (digitStats[digit].recentCount50 / last50.length) * 100 : raw1000Pct;
      const recentPct20 = last20.length > 0 ? (digitStats[digit].recentCount20 / last20.length) * 100 : raw1000Pct;

      // Blended composite percentage: 40% canonical 1000, 35% rolling 100, 25% rolling 50
      const compositePct = totalTicks >= 100
        ? (raw1000Pct * 0.40) + (recentPct100 * 0.35) + (recentPct50 * 0.25)
        : raw1000Pct;

      digitStats[digit].percentage = parseFloat(compositePct.toFixed(2));
      digitStats[digit].deviation = parseFloat((compositePct - 10.0).toFixed(2));

      // Velocity: Compare last 50-tick frequency to overall baseline
      const vel = recentPct50 - raw1000Pct;
      digitStats[digit].velocity = parseFloat(vel.toFixed(2));
      
      // Acceleration: short 20 vs 50
      const accel = recentPct20 - recentPct50;
      digitStats[digit].acceleration = parseFloat(accel.toFixed(2));

      // Pressure formula (0 - 100): Combines baseline frequency + velocity momentum + recency boost
      let pressure = compositePct * 5.0 + (vel * 2.5) + (recentPct20 * 1.5);
      if (digitStats[digit].ticksSinceLast <= 2) pressure += 5;
      digitStats[digit].pressure = Math.max(0, Math.min(100, parseFloat(pressure.toFixed(1))));

      if (d % 2 === 0) evenCount += digitStats[digit].count;
      else oddCount += digitStats[digit].count;
    }

    // 5. Sort digits by percentage to find Green, 2nd Green, Red, 2nd Red
    const sortedByPct = ([0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as Digit[]).sort(
      (a, b) => digitStats[b].percentage - digitStats[a].percentage
    );

    const greenDigit = sortedByPct[0];
    const secondGreenDigit = sortedByPct[1];
    const redDigit = sortedByPct[9];
    const secondRedDigit = sortedByPct[8];

    digitStats[greenDigit].isGreen = true;
    digitStats[secondGreenDigit].isSecondGreen = true;
    digitStats[redDigit].isRed = true;
    digitStats[secondRedDigit].isSecondRed = true;

    // 6. Sort digits by velocity to find Most Increasing & Most Decreasing
    const sortedByVelocity = ([0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as Digit[]).sort(
      (a, b) => digitStats[b].velocity - digitStats[a].velocity
    );

    const mostIncreasingDigit = sortedByVelocity[0];
    const mostDecreasingDigit = sortedByVelocity[9];

    digitStats[mostIncreasingDigit].isMostIncreasing = true;
    digitStats[mostDecreasingDigit].isMostDecreasing = true;

    // 7. Calculate Shannon Entropy normalized to 0-1
    let entropySum = 0;
    for (let d = 0; d <= 9; d++) {
      const p = digitStats[d as Digit].count / totalTicks;
      if (p > 0) {
        entropySum -= p * Math.log2(p);
      }
    }
    const maxEntropy = Math.log2(10); // ~3.3219
    const normalizedEntropy = parseFloat((entropySum / maxEntropy).toFixed(4));

    return {
      greenDigit,
      secondGreenDigit,
      redDigit,
      secondRedDigit,
      mostIncreasingDigit,
      mostDecreasingDigit,
      digitStats,
      totalTicks,
      lastUpdated: Date.now(),
      entropy: normalizedEntropy,
      evenPercentage: parseFloat(((evenCount / totalTicks) * 100).toFixed(1)),
      oddPercentage: parseFloat(((oddCount / totalTicks) * 100).toFixed(1)),
    };
  }

  private createEmptyStat(d: Digit): DigitStat {
    return {
      digit: d,
      count: 0,
      percentage: 10.0,
      deviation: 0.0,
      velocity: 0.0,
      acceleration: 0.0,
      pressure: 50.0,
      recentCount20: 0,
      recentCount50: 0,
      recentCount100: 0,
      consecutiveCount: 0,
      ticksSinceLast: 0,
      isGreen: false,
      isSecondGreen: false,
      isRed: false,
      isSecondRed: false,
      isMostIncreasing: false,
      isMostDecreasing: false,
    };
  }
}
