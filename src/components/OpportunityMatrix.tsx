import React, { useState } from 'react';
import { OpportunityCandidate, ContractType } from '../types/sentinel';
import { SUPPORTED_MARKETS, CONTRACT_SPECS, CONTRACT_LIST } from '../lib/constants';
import { LayoutGrid, Target, Sparkles, TrendingUp, ShieldAlert, ArrowUpRight, CheckCircle2 } from 'lucide-react';

interface OpportunityMatrixProps {
  candidates: OpportunityCandidate[];
  onSelectCandidate: (candidate: OpportunityCandidate) => void;
  selectedCandidateId?: string;
}

export const OpportunityMatrix: React.FC<OpportunityMatrixProps> = ({
  candidates,
  onSelectCandidate,
  selectedCandidateId,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'Volatility' | 'Volatility_1s' | 'Jump'>('ALL');

  // Fast candidate lookup map: `${market}_${contract}` -> OpportunityCandidate
  const candidateMap = new Map<string, OpportunityCandidate>();
  candidates.forEach(c => {
    candidateMap.set(`${c.market}_${c.contract}`, c);
  });

  const filteredMarkets = SUPPORTED_MARKETS.filter(m => {
    if (categoryFilter === 'ALL') return true;
    return m.category === categoryFilter;
  });

  const top1Candidate = candidates.length > 0 ? candidates[0] : null;

  return (
    <div className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-black text-slate-100 uppercase tracking-wide">
              15-Market × 6-Contract Live Opportunity Matrix (90 Setups)
            </h3>
            <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 text-[10px] font-mono font-bold">
              90 ACTIVE SETUPS
            </span>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            Real-time multi-dimensional scoring across all 15 Deriv indices (Over 1, 2, 3 & Under 8, 7, 6). Click any cell to inspect.
          </p>
        </div>

        {/* Market Category Selector */}
        <div className="flex flex-wrap items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-mono">
          <span className="text-[10px] text-slate-500 font-bold px-2 uppercase">CATEGORY:</span>
          <button
            onClick={() => setCategoryFilter('ALL')}
            className={`px-2.5 py-1 rounded-lg transition-colors font-bold ${
              categoryFilter === 'ALL' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            ALL 15 MARKETS (90)
          </button>
          <button
            onClick={() => setCategoryFilter('Volatility')}
            className={`px-2.5 py-1 rounded-lg transition-colors font-bold ${
              categoryFilter === 'Volatility' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            VOLATILITY (30)
          </button>
          <button
            onClick={() => setCategoryFilter('Volatility_1s')}
            className={`px-2.5 py-1 rounded-lg transition-colors font-bold ${
              categoryFilter === 'Volatility_1s' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            1S VOLATILITY (30)
          </button>
          <button
            onClick={() => setCategoryFilter('Jump')}
            className={`px-2.5 py-1 rounded-lg transition-colors font-bold ${
              categoryFilter === 'Jump' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            JUMP INDICES (30)
          </button>
        </div>
      </div>

      {/* 90-Cell Matrix Grid */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-mono border-collapse min-w-[760px]">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] text-slate-400 uppercase">
              <th className="py-2.5 px-3 bg-slate-950/80 sticky left-0 z-10 w-44">Market / Index</th>
              <th className="py-2 px-2 text-center bg-emerald-950/30 text-emerald-300 border-x border-slate-800">
                Over 1 <span className="text-[9px] text-slate-500 block font-normal">(Wins: 2–9)</span>
              </th>
              <th className="py-2 px-2 text-center bg-emerald-950/50 text-emerald-300 border-r border-slate-800">
                Over 2 ⭐ <span className="text-[9px] text-emerald-400 block font-bold">(Wins: 3–9 • Primary)</span>
              </th>
              <th className="py-2 px-2 text-center bg-emerald-950/30 text-emerald-300 border-r border-slate-800">
                Over 3 <span className="text-[9px] text-slate-500 block font-normal">(Wins: 4–9)</span>
              </th>
              <th className="py-2 px-2 text-center bg-indigo-950/30 text-indigo-300 border-r border-slate-800">
                Under 8 <span className="text-[9px] text-slate-500 block font-normal">(Wins: 0–7)</span>
              </th>
              <th className="py-2 px-2 text-center bg-indigo-950/50 text-indigo-300 border-r border-slate-800">
                Under 7 ⭐ <span className="text-[9px] text-indigo-400 block font-bold">(Wins: 0–6 • Primary)</span>
              </th>
              <th className="py-2 px-2 text-center bg-indigo-950/30 text-indigo-300 border-r border-slate-800">
                Under 6 <span className="text-[9px] text-slate-500 block font-normal">(Wins: 0–5)</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filteredMarkets.map((market) => {
              const contractsOrdered: ContractType[] = ['OVER_1', 'OVER_2', 'OVER_3', 'UNDER_8', 'UNDER_7', 'UNDER_6'];

              return (
                <tr key={market.symbol} className="hover:bg-slate-800/30 transition-colors">
                  {/* Market Column Header */}
                  <td className="py-2.5 px-3 bg-slate-950/90 font-sans sticky left-0 z-10 border-r border-slate-800">
                    <div className="font-bold text-slate-200 text-xs truncate">
                      {market.displayName}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500">
                      <span className="text-cyan-400 font-bold">{market.symbol}</span>
                      <span>•</span>
                      <span className="text-slate-400">{market.category.replace('_', ' ')}</span>
                    </div>
                  </td>

                  {/* 6 Contract Cells */}
                  {contractsOrdered.map((contract) => {
                    const key = `${market.symbol}_${contract}`;
                    const candidate = candidateMap.get(key);
                    const isTop1 = top1Candidate && top1Candidate.id === candidate?.id;
                    const isSelected = selectedCandidateId === candidate?.id;

                    if (!candidate) {
                      return (
                        <td key={contract} className="p-1.5 text-center text-[10px] text-slate-600 border-r border-slate-800/40">
                          -
                        </td>
                      );
                    }

                    const isOver = candidate.direction === 'OVER';
                    const score = candidate.opportunityScore;
                    const isHigh = score >= 80;
                    const isMed = score >= 65;

                    return (
                      <td
                        key={contract}
                        onClick={() => onSelectCandidate(candidate)}
                        className={`p-1.5 text-center border-r border-slate-800/60 cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-cyan-950/90 ring-2 ring-cyan-400 shadow-lg'
                            : isTop1
                            ? 'bg-cyan-950/70 border-cyan-500/80 shadow-[0_0_15px_rgba(6,182,212,0.25)]'
                            : 'hover:bg-slate-800/60'
                        }`}
                      >
                        <div className={`p-1.5 rounded-lg border flex flex-col justify-between h-full min-h-[58px] ${
                          isTop1
                            ? 'bg-slate-900 border-cyan-400/80 shadow'
                            : isHigh
                            ? (isOver ? 'bg-emerald-950/40 border-emerald-700/60' : 'bg-indigo-950/40 border-indigo-700/60')
                            : isMed
                            ? 'bg-slate-900/80 border-slate-800'
                            : 'bg-slate-950/60 border-slate-850 opacity-75'
                        }`}>
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            {isTop1 ? (
                              <span className="px-1 rounded bg-cyan-500 text-slate-950 font-black text-[9px] flex items-center gap-0.5">
                                <Sparkles className="w-2.5 h-2.5" /> #1 TOP
                              </span>
                            ) : (
                              <span className={`font-bold ${isHigh ? (isOver ? 'text-emerald-400' : 'text-indigo-400') : 'text-slate-400'}`}>
                                {score}
                              </span>
                            )}
                            <span className="text-slate-400 text-[9px]">
                              {candidate.selectedEntryDigit !== null ? `D${candidate.selectedEntryDigit}` : 'Wait'}
                            </span>
                          </div>

                          <div className="my-0.5 flex items-baseline justify-between text-[10px]">
                            <span className="text-emerald-400 font-semibold">
                              +{candidate.absoluteEdge}%
                            </span>
                            <span className={`text-[9px] ${candidate.dangerScore >= 45 ? 'text-red-400 font-bold' : 'text-slate-400'}`}>
                              {candidate.dangerScore}% D
                            </span>
                          </div>

                          <div className="text-[9px] text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-0.5">
                            <span className={`truncate text-[8px] font-bold flex items-center gap-1 ${
                              candidate.finalDecision?.verdict === 'CLEARED' ? 'text-emerald-400' : 'text-slate-400'
                            }`}>
                              {candidate.observationState?.currentStage === 'ACTIVE_LEADER' && (
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" title="Stage: ACTIVE LEADER" />
                              )}
                              {candidate.observationState?.currentStage === 'READY_FOR_ENTRY' && (
                                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" title="Stage: READY FOR ENTRY" />
                              )}
                              {candidate.observationState?.currentStage === 'CONFIRMED' && (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Stage: CONFIRMED" />
                              )}
                              {candidate.finalDecision?.verdict === 'CLEARED' ? '✓ CLEARED' : candidate.finalDecision?.verdict?.replace('HELD_', '') || 'WAIT'}
                            </span>
                            <span className="text-slate-300 font-bold">
                              ${candidate.recommendedStake?.drawdownAdjustedStake.toFixed(1) || '2.0'}
                            </span>
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
