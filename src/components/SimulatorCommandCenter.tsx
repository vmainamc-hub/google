import React, { useState } from 'react';
import { MarketSimulatorStats, SimulatedTrade } from '../types/sentinel';
import { SUPPORTED_MARKETS } from '../lib/constants';
import { Activity, CheckCircle2, XCircle, TrendingUp, DollarSign, Clock, Shield } from 'lucide-react';

interface SimulatorCommandCenterProps {
  statsList: MarketSimulatorStats[];
  onSelectMarket: (symbol: string) => void;
}

export const SimulatorCommandCenter: React.FC<SimulatorCommandCenterProps> = ({
  statsList,
  onSelectMarket,
}) => {
  const [selectedSymbol, setSelectedSymbol] = useState<string>('ALL');

  // Compute aggregate stats across all markets
  let totalTrades = 0;
  let totalWins = 0;
  let totalNetPnl = 0;
  let allRecentTrades: SimulatedTrade[] = [];

  statsList.forEach(s => {
    totalTrades += s.totalTrades;
    totalWins += s.wins;
    totalNetPnl += s.netPnl;
    allRecentTrades.push(...s.recentTrades);
  });

  allRecentTrades.sort((a, b) => b.exitEpoch - a.exitEpoch);

  const aggregateWinRate = totalTrades > 0 ? parseFloat(((totalWins / totalTrades) * 100).toFixed(1)) : 0;

  // Filtered by selected market
  const activeMarketStats = selectedSymbol !== 'ALL' ? statsList.find(s => s.market === selectedSymbol) : null;
  const displayTrades = selectedSymbol === 'ALL' 
    ? allRecentTrades.slice(0, 50) 
    : (activeMarketStats?.recentTrades || []).slice(0, 50);

  return (
    <div className="w-full space-y-5">
      {/* Top Aggregate Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              TOTAL SIMULATED TRADES
            </div>
            <div className="text-2xl font-black text-slate-100 font-mono mt-1">
              {totalTrades}
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
              1-TICK CONTRACT SETTLEMENT
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-800/80 flex items-center justify-center text-cyan-400">
            <Activity className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              OVERALL WIN RATE
            </div>
            <div className="text-2xl font-black text-emerald-400 font-mono mt-1">
              {aggregateWinRate}%
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
              {totalWins} WINS / {totalTrades - totalWins} LOSSES
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-950/80 border border-emerald-800/80 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              SIMULATED NET P/L
            </div>
            <div className={`text-2xl font-black font-mono mt-1 ${totalNetPnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {totalNetPnl >= 0 ? `+$${totalNetPnl.toFixed(2)}` : `-$${Math.abs(totalNetPnl).toFixed(2)}`}
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
              $2.00 FIXED UNIT STAKE
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-950/80 border border-indigo-800/80 flex items-center justify-center text-indigo-400">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              ISOLATED SIMULATORS
            </div>
            <div className="text-2xl font-black text-cyan-300 font-mono mt-1">
              {statsList.length}
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
              INDEPENDENT RUNTIMES
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-300">
            <Shield className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Market Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
        <button
          onClick={() => setSelectedSymbol('ALL')}
          className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold whitespace-nowrap transition-colors border ${
            selectedSymbol === 'ALL'
              ? 'bg-cyan-600 text-white border-cyan-500 shadow-md'
              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
          }`}
        >
          ALL MARKETS ({totalTrades})
        </button>
        {SUPPORTED_MARKETS.map(m => {
          const s = statsList.find(x => x.market === m.symbol);
          const count = s ? s.totalTrades : 0;
          return (
            <button
              key={m.symbol}
              onClick={() => setSelectedSymbol(m.symbol)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold whitespace-nowrap transition-colors border ${
                selectedSymbol === m.symbol
                  ? 'bg-cyan-600 text-white border-cyan-500 shadow-md'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {m.symbol} ({count})
            </button>
          );
        })}
      </div>

      {/* Market Specific Breakdown (if selected) */}
      {activeMarketStats && (
        <div className="bg-slate-900/90 border border-cyan-800/60 rounded-2xl p-5 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-800">
            <div>
              <h4 className="text-base font-bold text-slate-100 uppercase">
                {activeMarketStats.market} Simulator Performance
              </h4>
              <span className="text-xs font-mono text-slate-400">
                Rolling 20m: {activeMarketStats.rolling20m.trades} trades • {activeMarketStats.rolling20m.winRate}% win rate
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-slate-400">MAX WIN STREAK: <strong className="text-emerald-400">+{activeMarketStats.longestWinStreak}</strong></span>
              <span className="text-slate-400">MAX LOSS STREAK: <strong className="text-red-400">-{activeMarketStats.longestLossStreak}</strong></span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-xs font-mono">
            {Object.keys(activeMarketStats.byContract).map(contractKey => {
              const cs = activeMarketStats.byContract[contractKey as any];
              return (
                <div key={contractKey} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-500 uppercase">{contractKey.replace('_', ' ')}</div>
                  <div className="font-bold text-slate-200 mt-1">{cs.winRate}%</div>
                  <div className="text-[9px] text-slate-500">{cs.wins}W / {cs.trades - cs.wins}L</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Chronological Trade Ledger */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
          <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wide flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            Chronological Contract Settlement Ledger
          </h3>
          <span className="text-xs font-mono text-slate-400">
            Showing latest {displayTrades.length} paper trades
          </span>
        </div>

        {displayTrades.length === 0 ? (
          <div className="py-12 text-center text-slate-500 font-mono text-xs">
            NO SIMULATED TRADES RESOLVED YET. Simulator runs continuously on qualified trigger events.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-400 font-bold uppercase">
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Market</th>
                  <th className="py-2 px-3">Contract</th>
                  <th className="py-2 px-3">Entry Digit</th>
                  <th className="py-2 px-3">Exit Digit</th>
                  <th className="py-2 px-3">Touch Class</th>
                  <th className="py-2 px-3">Score @ Entry</th>
                  <th className="py-2 px-3">Result</th>
                  <th className="py-2 px-3 text-right">P/L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {displayTrades.map((t) => {
                  const isWin = t.result === 'WIN';
                  const timeStr = new Date(t.exitEpoch * 1000).toLocaleTimeString();

                  return (
                    <tr key={t.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3 text-slate-400">{timeStr}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-200">{t.market}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300">
                          {t.contract.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-cyan-300">
                        Digit {t.entryDigit}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-100">
                        Digit {t.exitDigit}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400 text-[11px]">
                        {t.touchClass.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{t.signalScoreAtEntry}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          isWin ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' : 'bg-red-950 text-red-400 border border-red-800'
                        }`}>
                          {t.result}
                        </span>
                      </td>
                      <td className={`py-2.5 px-3 text-right font-bold ${isWin ? 'text-emerald-400' : 'text-red-400'}`}>
                        {t.pnl >= 0 ? `+$${t.pnl.toFixed(2)}` : `-$${Math.abs(t.pnl).toFixed(2)}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
