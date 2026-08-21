import React from 'react';
import { CanonicalDigitState, TickRecord, MarketSimulatorStats, OpportunityCandidate } from '../types/sentinel';
import { DigitDistributionPanel } from './DigitDistributionPanel';
import { LosingSidePanel } from './LosingSidePanel';
import { LosingSideIntelligenceEngine } from '../lib/losing-side';
import { ObservationWindowPanel } from './ObservationWindowPanel';
import { observationLayer } from '../lib/sentinel/observation-layer';
import { X, Activity, TrendingUp, Clock, Bot, Shield, CheckCircle2, Eye } from 'lucide-react';
import { CONTRACT_LIST } from '../lib/constants';

interface MarketDetailModalProps {
  symbol: string;
  marketDisplayName: string;
  canonicalState: CanonicalDigitState | null;
  history: TickRecord[];
  simulatorStats: MarketSimulatorStats | null;
  onClose: () => void;
  onSelectCandidateContract?: (contract: any) => void;
}

export const MarketDetailModal: React.FC<MarketDetailModalProps> = ({
  symbol,
  marketDisplayName,
  canonicalState,
  history,
  simulatorStats,
  onClose,
}) => {
  const [selectedContract, setSelectedContract] = React.useState<'UNDER_7' | 'OVER_2' | 'UNDER_8' | 'OVER_1' | 'UNDER_6' | 'OVER_3'>('UNDER_7');

  if (!canonicalState) return null;

  const losingAssessment = LosingSideIntelligenceEngine.evaluateLosingSide(selectedContract, canonicalState);
  const recentTicks = history.slice(-25).reverse();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-800/80 flex items-center justify-center text-cyan-400 font-mono font-black text-sm">
              {symbol.substring(0, 3)}
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-100 uppercase">
                {marketDisplayName} Deep Intelligence
              </h3>
              <p className="text-xs font-mono text-slate-400">
                Symbol: {symbol} • {canonicalState.totalTicks} Ticks Loaded • Parity: {canonicalState.evenPercentage}% Even / {canonicalState.oddPercentage}% Odd
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 text-xs">
          {/* Live Recent Digit Stream */}
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="text-[11px] font-bold text-slate-400 uppercase font-mono flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                Live Digit Stream (Latest 25 Ticks)
              </span>
              <span className="text-[10px] text-slate-500">Most recent on left</span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {recentTicks.map((t, idx) => {
                const isEven = t.digit % 2 === 0;
                return (
                  <div
                    key={idx}
                    className={`min-w-[28px] h-8 rounded-lg flex items-center justify-center font-mono font-bold text-xs border ${
                      idx === 0
                        ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.6)] animate-pulse'
                        : isEven
                        ? 'bg-slate-800/80 text-emerald-400 border-slate-700'
                        : 'bg-slate-900/80 text-indigo-400 border-slate-800'
                    }`}
                  >
                    {t.digit}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Canonical 1,000-Tick Panel */}
          <DigitDistributionPanel canonicalState={canonicalState} selectedContract={selectedContract} />

          {/* Contract Selector Tabs for Losing Side Analysis */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 font-mono uppercase">
                Select Contract to Inspect Losing-Side Threat:
              </span>
              <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                {CONTRACT_LIST.map((c) => (
                  <button
                    key={c}
                    onClick={() => setSelectedContract(c)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors ${
                      selectedContract === c
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {c.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <LosingSidePanel assessment={losingAssessment} />

            {/* Stateful Observation Window for this Contract */}
            <div className="pt-2">
              <ObservationWindowPanel
                observationState={observationLayer.getPropositionObservation(symbol, selectedContract)}
                marketObservation={observationLayer.getMarketObservation(symbol)}
                marketSymbol={symbol}
                contract={selectedContract}
              />
            </div>
          </div>

          {/* Simulator Performance for this symbol */}
          {simulatorStats && (
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 font-mono">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-300 font-bold uppercase text-[11px] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-cyan-400" />
                  Market Isolated Simulator Stats
                </span>
                <span className="text-emerald-400 font-bold">
                  {simulatorStats.winRate}% Win Rate ({simulatorStats.totalTrades} Trades)
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-[10px] text-slate-500">WINS / LOSSES</div>
                  <div className="font-bold text-slate-200">{simulatorStats.wins}W / {simulatorStats.losses}L</div>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-[10px] text-slate-500">NET P/L</div>
                  <div className={`font-bold ${simulatorStats.netPnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    ${simulatorStats.netPnl.toFixed(2)}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-[10px] text-slate-500">CURRENT STREAK</div>
                  <div className="font-bold text-cyan-300">
                    {simulatorStats.currentStreak >= 0 ? `+${simulatorStats.currentStreak}` : simulatorStats.currentStreak}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-[10px] text-slate-500">ROLLING 20M</div>
                  <div className="font-bold text-slate-200">{simulatorStats.rolling20m.winRate}% ({simulatorStats.rolling20m.trades}T)</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
};
