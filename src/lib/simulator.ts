import { ContractType, Digit, SimulatedTrade, MarketSimulatorStats, TouchClass, LosingPressureLevel, EntryTriggerState } from '../types/sentinel';
import { CONTRACT_SPECS } from './constants';

export class MarketSimulatorManager {
  private marketStats: Map<string, MarketSimulatorStats> = new Map();
  private activePositions: Map<string, {
    entryEpoch: number;
    entryDigit: Digit;
    contract: ContractType;
    touchClass: TouchClass;
    signalScoreAtEntry: number;
    losingPressureAtEntry: LosingPressureLevel;
    entryTriggerState: EntryTriggerState;
    stake: number;
  }> = new Map();

  // Listeners for real-time trade event notifications
  private tradeListeners: Set<(trade: SimulatedTrade) => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  public subscribeTrades(listener: (trade: SimulatedTrade) => void): () => void {
    this.tradeListeners.add(listener);
    return () => {
      this.tradeListeners.delete(listener);
    };
  }

  public getOrCreateStats(symbol: string): MarketSimulatorStats {
    let stats = this.marketStats.get(symbol);
    if (!stats) {
      stats = {
        market: symbol,
        totalTrades: 0,
        wins: 0,
        losses: 0,
        winRate: 0,
        expectancy: 0,
        netPnl: 0,
        maxDrawdown: 0,
        currentStreak: 0,
        longestWinStreak: 0,
        longestLossStreak: 0,
        rolling20m: {
          trades: 0,
          wins: 0,
          winRate: 0,
          expectancy: 0,
        },
        byContract: {
          OVER_1: { trades: 0, wins: 0, winRate: 0, expectancy: 0 },
          OVER_2: { trades: 0, wins: 0, winRate: 0, expectancy: 0 },
          OVER_3: { trades: 0, wins: 0, winRate: 0, expectancy: 0 },
          UNDER_8: { trades: 0, wins: 0, winRate: 0, expectancy: 0 },
          UNDER_7: { trades: 0, wins: 0, winRate: 0, expectancy: 0 },
          UNDER_6: { trades: 0, wins: 0, winRate: 0, expectancy: 0 },
        },
        recentTrades: [],
      };
      this.marketStats.set(symbol, stats);
    }
    return stats;
  }

  public getAllStats(): MarketSimulatorStats[] {
    return Array.from(this.marketStats.values());
  }

  /**
   * Evaluates if a paper trade should be opened or settled on a new tick
   */
  public onTick(
    symbol: string,
    digit: Digit,
    epoch: number,
    candidateContract?: ContractType,
    triggerState?: EntryTriggerState,
    touchClass?: TouchClass,
    signalScore?: number,
    losingPressure?: LosingPressureLevel
  ) {
    const stats = this.getOrCreateStats(symbol);
    const existingPosition = this.activePositions.get(symbol);

    // 1. Resolve open position if one exists (1-tick duration)
    if (existingPosition) {
      this.activePositions.delete(symbol);

      const spec = CONTRACT_SPECS[existingPosition.contract];
      const isWin = spec.winningDigits.includes(digit);
      const stake = existingPosition.stake;
      const payout = isWin ? stake * spec.estimatedPayoutMultiplier : 0;
      const pnl = isWin ? payout - stake : -stake;

      // Unique idempotent clientKey
      const clientKey = `${symbol}_${existingPosition.contract}_${existingPosition.entryEpoch}_${epoch}`;

      const trade: SimulatedTrade = {
        id: `sim_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        clientKey,
        market: symbol,
        contract: existingPosition.contract,
        entryEpoch: existingPosition.entryEpoch,
        entryDigit: existingPosition.entryDigit,
        exitEpoch: epoch,
        exitDigit: digit,
        result: isWin ? 'WIN' : 'LOSS',
        stake,
        payout: parseFloat(payout.toFixed(2)),
        pnl: parseFloat(pnl.toFixed(2)),
        touchClass: existingPosition.touchClass,
        signalScoreAtEntry: existingPosition.signalScoreAtEntry,
        losingPressureAtEntry: existingPosition.losingPressureAtEntry,
        entryTriggerState: existingPosition.entryTriggerState,
      };

      this.recordTrade(stats, trade);
      this.tradeListeners.forEach(fn => fn(trade));
    }

    // 2. Open new simulated trade only if valid conditions trigger
    if (!existingPosition && candidateContract && triggerState === 'ENTER_NOW' && signalScore && signalScore >= 65) {
      this.activePositions.set(symbol, {
        entryEpoch: epoch,
        entryDigit: digit,
        contract: candidateContract,
        touchClass: touchClass || 'FIRST_TOUCH',
        signalScoreAtEntry: signalScore,
        losingPressureAtEntry: losingPressure || 'NORMAL',
        entryTriggerState: triggerState,
        stake: 2.0,
      });
    }
  }

  private recordTrade(stats: MarketSimulatorStats, trade: SimulatedTrade) {
    // Check if clientKey already recorded to ensure strict idempotency
    const isDuplicate = stats.recentTrades.some(t => t.clientKey === trade.clientKey);
    if (isDuplicate) return;

    stats.totalTrades++;
    if (trade.result === 'WIN') {
      stats.wins++;
      stats.currentStreak = stats.currentStreak >= 0 ? stats.currentStreak + 1 : 1;
      if (stats.currentStreak > stats.longestWinStreak) {
        stats.longestWinStreak = stats.currentStreak;
      }
    } else {
      stats.losses++;
      stats.currentStreak = stats.currentStreak <= 0 ? stats.currentStreak - 1 : -1;
      const absLossStreak = Math.abs(stats.currentStreak);
      if (absLossStreak > stats.longestLossStreak) {
        stats.longestLossStreak = absLossStreak;
      }
    }

    stats.netPnl = parseFloat((stats.netPnl + trade.pnl).toFixed(2));
    stats.winRate = parseFloat(((stats.wins / stats.totalTrades) * 100).toFixed(1));

    // Update contract breakdown
    const cStats = stats.byContract[trade.contract];
    if (cStats) {
      cStats.trades++;
      if (trade.result === 'WIN') cStats.wins++;
      cStats.winRate = parseFloat(((cStats.wins / cStats.trades) * 100).toFixed(1));
    }

    // Add to recent list (cap at 200)
    stats.recentTrades.unshift(trade);
    if (stats.recentTrades.length > 200) {
      stats.recentTrades.pop();
    }

    // Recompute rolling 20m stats
    const nowEpoch = Math.floor(Date.now() / 1000);
    const window20m = nowEpoch - (20 * 60);
    const trades20m = stats.recentTrades.filter(t => t.entryEpoch >= window20m);
    const wins20m = trades20m.filter(t => t.result === 'WIN').length;

    stats.rolling20m = {
      trades: trades20m.length,
      wins: wins20m,
      winRate: trades20m.length > 0 ? parseFloat(((wins20m / trades20m.length) * 100).toFixed(1)) : 0,
      expectancy: trades20m.length > 0 ? parseFloat(((wins20m / trades20m.length) * 0.38 - ((trades20m.length - wins20m) / trades20m.length)).toFixed(2)) : 0,
    };

    this.saveToStorage();
  }

  private saveToStorage() {
    try {
      const data: Record<string, MarketSimulatorStats> = {};
      this.marketStats.forEach((v, k) => {
        data[k] = {
          ...v,
          recentTrades: v.recentTrades.slice(0, 50), // Store up to 50 recent per market
        };
      });
      localStorage.setItem('sentinel_simulator_stats_v3', JSON.stringify(data));
    } catch (e) {
      console.warn('Storage save failed:', e);
    }
  }

  private loadFromStorage() {
    try {
      const raw = localStorage.getItem('sentinel_simulator_stats_v3');
      if (raw) {
        const parsed = JSON.parse(raw);
        Object.keys(parsed).forEach(symbol => {
          this.marketStats.set(symbol, parsed[symbol]);
        });
      }
    } catch (e) {
      console.warn('Storage load failed:', e);
    }
  }
}

export const simulatorManager = new MarketSimulatorManager();
