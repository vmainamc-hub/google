import React, { useState } from 'react';
import { OpportunityCandidate } from '../types/sentinel';
import { Search, Filter, ArrowUpRight, TrendingUp, ShieldAlert, Target, Crosshair, Bot, Layers, CheckCircle2 } from 'lucide-react';

interface ScannerTableProps {
  candidates: OpportunityCandidate[];
  onSelectCandidate: (candidate: OpportunityCandidate) => void;
  onOpenDBotForCandidate: (candidate: OpportunityCandidate) => void;
}

export const ScannerTable: React.FC<ScannerTableProps> = ({
  candidates,
  onSelectCandidate,
  onOpenDBotForCandidate,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [marketCategoryFilter, setMarketCategoryFilter] = useState<'ALL' | 'Volatility' | 'Volatility_1s' | 'Jump'>('ALL');
  const [contractFilter, setContractFilter] = useState<'ALL' | 'OVER' | 'UNDER' | 'PREFERENCE'>('ALL');
  const [displayLimit, setDisplayLimit] = useState<number>(90); // Default to showing all 90!
  const [minScore, setMinScore] = useState(0);

  const filtered = candidates.filter(c => {
    const matchesSearch = c.market.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          c.marketDisplayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          c.contract.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;
    if (c.opportunityScore < minScore) return false;

    // Market category filter
    if (marketCategoryFilter === 'Volatility_1s' && !c.market.startsWith('1HZ')) return false;
    if (marketCategoryFilter === 'Jump' && !c.market.startsWith('JD')) return false;
    if (marketCategoryFilter === 'Volatility' && (c.market.startsWith('1HZ') || c.market.startsWith('JD'))) return false;

    // Contract filter
    if (contractFilter === 'OVER') return c.direction === 'OVER';
    if (contractFilter === 'UNDER') return c.direction === 'UNDER';
    if (contractFilter === 'PREFERENCE') return c.contract === 'UNDER_7' || c.contract === 'OVER_2';
    return true;
  });

  return (
    <div className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
      {/* Table Header & Stats Summary */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-cyan-400" />
            <h3 className="text-base font-black text-slate-100 uppercase tracking-wide">
              Complete Cross-Market Leaderboard (90 Evaluated Opportunities)
            </h3>
            <span className="px-2.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 text-[11px] font-mono font-bold">
              {filtered.length} / {candidates.length} MATCHING
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 font-mono">
            Evaluating all 15 Deriv markets × 6 contracts (Over 1, 2, 3 & Under 8, 7, 6 = 90 total live models).
          </p>
        </div>

        {/* Display limit selector (25, 50, 90) */}
        <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-mono">
          <span className="text-[10px] text-slate-500 font-bold px-2 uppercase">SHOW:</span>
          <button
            onClick={() => setDisplayLimit(25)}
            className={`px-2.5 py-1 rounded-lg transition-colors font-bold ${displayLimit === 25 ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            TOP 25
          </button>
          <button
            onClick={() => setDisplayLimit(50)}
            className={`px-2.5 py-1 rounded-lg transition-colors font-bold ${displayLimit === 50 ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            TOP 50
          </button>
          <button
            onClick={() => setDisplayLimit(90)}
            className={`px-2.5 py-1 rounded-lg transition-colors font-bold ${displayLimit === 90 ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            ALL 90
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/80 p-3 rounded-xl border border-slate-800/80 text-xs font-mono">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search market or contract (e.g. 10 1s, Jump, Over 2)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-full"
          />
        </div>

        {/* Market Category Pills */}
        <div className="flex items-center bg-slate-900 p-1 rounded-lg border border-slate-800">
          <button
            onClick={() => setMarketCategoryFilter('ALL')}
            className={`px-2.5 py-1 rounded transition-colors ${marketCategoryFilter === 'ALL' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            ALL 15 MARKETS
          </button>
          <button
            onClick={() => setMarketCategoryFilter('Volatility')}
            className={`px-2.5 py-1 rounded transition-colors ${marketCategoryFilter === 'Volatility' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            VOLATILITY
          </button>
          <button
            onClick={() => setMarketCategoryFilter('Volatility_1s')}
            className={`px-2.5 py-1 rounded transition-colors ${marketCategoryFilter === 'Volatility_1s' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            1S VOLATILITY
          </button>
          <button
            onClick={() => setMarketCategoryFilter('Jump')}
            className={`px-2.5 py-1 rounded transition-colors ${marketCategoryFilter === 'Jump' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            JUMP INDICES
          </button>
        </div>

        {/* Contract Type Pills */}
        <div className="flex items-center bg-slate-900 p-1 rounded-lg border border-slate-800">
          <button
            onClick={() => setContractFilter('ALL')}
            className={`px-2.5 py-1 rounded transition-colors ${contractFilter === 'ALL' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            ALL 6 CONTRACTS
          </button>
          <button
            onClick={() => setContractFilter('PREFERENCE')}
            className={`px-2.5 py-1 rounded transition-colors ${contractFilter === 'PREFERENCE' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            U7 / O2
          </button>
          <button
            onClick={() => setContractFilter('OVER')}
            className={`px-2.5 py-1 rounded transition-colors ${contractFilter === 'OVER' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            OVER (1,2,3)
          </button>
          <button
            onClick={() => setContractFilter('UNDER')}
            className={`px-2.5 py-1 rounded transition-colors ${contractFilter === 'UNDER' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            UNDER (8,7,6)
          </button>
        </div>
      </div>

      {/* 90-Candidate Ranked Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] text-slate-400 font-bold uppercase">
              <th className="py-2.5 px-3">Rank</th>
              <th className="py-2.5 px-3">Market / Index</th>
              <th className="py-2.5 px-3">Contract</th>
              <th className="py-2.5 px-3">Score</th>
              <th className="py-2.5 px-3">Edge</th>
              <th className="py-2.5 px-3">Stage 4 Verdict</th>
              <th className="py-2.5 px-3">Kelly Stake</th>
              <th className="py-2.5 px-3">Entry Digit</th>
              <th className="py-2.5 px-3">Touch Rule</th>
              <th className="py-2.5 px-3">Danger</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filtered.slice(0, displayLimit).map((candidate, idx) => {
              const isOver = candidate.direction === 'OVER';
              const rank = idx + 1;
              const verdict = candidate.finalDecision?.verdict || 'WAIT';
              const stake = candidate.recommendedStake?.drawdownAdjustedStake || 2.0;

              return (
                <tr
                  key={candidate.id}
                  className="hover:bg-slate-800/40 transition-colors group cursor-pointer"
                  onClick={() => onSelectCandidate(candidate)}
                >
                  <td className="py-3 px-3 font-bold text-slate-400">
                    <span className={`inline-block w-6 text-center ${rank === 1 ? 'text-cyan-400 font-black' : rank <= 3 ? 'text-slate-200' : 'text-slate-500'}`}>
                      #{rank}
                    </span>
                  </td>

                  <td className="py-3 px-3 font-sans">
                    <div className="font-bold text-slate-200 group-hover:text-cyan-300 transition-colors">
                      {candidate.marketDisplayName}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      {candidate.market}
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                      isOver
                        ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/80'
                        : 'bg-indigo-950/80 text-indigo-300 border-indigo-800/80'
                    }`}>
                      {candidate.contract.replace('_', ' ')}
                    </span>
                  </td>

                  <td className="py-3 px-3 font-bold text-slate-100 text-sm">
                    {candidate.opportunityScore}
                  </td>

                  <td className="py-3 px-3 font-semibold text-emerald-400">
                    +{candidate.absoluteEdge}%
                  </td>

                  <td className="py-3 px-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      verdict === 'CLEARED'
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                        : verdict === 'HELD_CIRCUIT_BREAKER'
                        ? 'bg-red-950 text-red-300 border-red-700'
                        : 'bg-amber-950 text-amber-300 border-amber-700'
                    }`}>
                      {verdict.replace(/_/g, ' ')}
                    </span>
                  </td>

                  <td className="py-3 px-3 font-bold text-slate-200">
                    ${stake.toFixed(2)}
                  </td>

                  <td className="py-3 px-3 font-bold text-slate-200">
                    {candidate.selectedEntryDigit !== null ? (
                      <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/80">
                        Digit {candidate.selectedEntryDigit}
                      </span>
                    ) : (
                      <span className="text-slate-500">Wait</span>
                    )}
                  </td>

                  <td className="py-3 px-3 text-slate-300 text-[10px] uppercase truncate max-w-[140px]">
                    {candidate.entryTrigger.preferredTouch.replace(/_/g, ' ')}
                  </td>

                  <td className="py-3 px-3">
                    <span className={`font-semibold ${candidate.dangerScore >= 50 ? 'text-red-400' : candidate.dangerScore >= 35 ? 'text-amber-400' : 'text-slate-300'}`}>
                      {candidate.dangerScore}%
                    </span>
                  </td>

                  <td className="py-3 px-3 text-right">
                    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onOpenDBotForCandidate(candidate)}
                        title="Generate DBot Plan"
                        className="p-1 rounded bg-slate-800 hover:bg-indigo-900 text-slate-300 hover:text-indigo-200 transition-colors"
                      >
                        <Bot className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onSelectCandidate(candidate)}
                        title="View Full Inspection"
                        className="p-1 rounded bg-slate-800 hover:bg-cyan-900 text-slate-300 hover:text-cyan-200 transition-colors"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
