import React, { useState } from 'react';
import { getOperatorLearningSummary } from '../lib/sentinel/operator-learning-summary';
import { combinationLearning } from '../lib/sentinel/combination-learning';
import { operatorLearning } from '../lib/sentinel/operator-learning';
import { OperatorHypothesis } from '../lib/sentinel/types';
import { 
  GraduationCap, 
  BrainCircuit, 
  CheckCircle2, 
  Clock, 
  TrendingUp, 
  AlertCircle, 
  Plus, 
  RefreshCw, 
  Layers, 
  Sparkles,
  ShieldCheck,
  Award
} from 'lucide-react';

export const WhatSentinelLearned: React.FC = () => {
  const [summary, setSummary] = useState(() => getOperatorLearningSummary());
  const [comboRecords, setComboRecords] = useState(() => combinationLearning.getAllRecords());
  const [showAddModal, setShowAddModal] = useState(false);

  // New Hypothesis Form State
  const [category, setCategory] = useState<OperatorHypothesis['category']>('TOUCH_PREFERENCE');
  const [description, setDescription] = useState('');
  const [initialRankMod, setInitialRankMod] = useState(1.0);
  const [initialDigitMod, setInitialDigitMod] = useState(2.0);

  const handleRefresh = () => {
    operatorLearning.evaluateCausalValidation();
    setSummary(getOperatorLearningSummary());
    setComboRecords(combinationLearning.getAllRecords());
  };

  const handleAddHypothesis = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    operatorLearning.registerHypothesis(category, description.trim(), initialRankMod, initialDigitMod);
    setDescription('');
    setShowAddModal(false);
    handleRefresh();
  };

  const getStatusBadge = (status: OperatorHypothesis['status']) => {
    switch (status) {
      case 'VALIDATED':
        return 'bg-emerald-950 text-emerald-300 border-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]';
      case 'SUPPORTED':
        return 'bg-cyan-950 text-cyan-300 border-cyan-500';
      case 'EMERGING':
        return 'bg-indigo-950 text-indigo-300 border-indigo-500';
      case 'DISCOUNTED':
        return 'bg-red-950 text-red-300 border-red-500';
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl p-5 lg:p-6 space-y-6">
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 p-0.5 shadow-lg flex items-center justify-center">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center text-indigo-400">
              <BrainCircuit className="w-5 h-5" />
            </div>
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-100 uppercase tracking-wide flex items-center gap-2">
              What Sentinel Learned
              <span className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800 text-[10px] font-mono">
                CAUSAL FEEDBACK LOOP
              </span>
            </h2>
            <p className="text-xs text-slate-400 font-mono">
              7-Day half-life decay • Causal post-hypothesis validation • Non-pooled memory
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950 text-slate-300 hover:text-cyan-300 border border-slate-800 text-xs font-mono font-bold transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>EVALUATE CAUSALITY</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-slate-950 text-xs font-mono font-black shadow-md transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>PROPOSE HYPOTHESIS</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">CONFIRMED TRADES</span>
          <div className="font-black text-slate-100 text-base mt-1 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {summary.totalConfirmedTrades}
          </div>
          <div className="text-[10px] text-slate-400">Strictly operator-executed</div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">VALIDATED PATTERNS</span>
          <div className="font-black text-emerald-400 text-base mt-1 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-emerald-400" />
            {summary.validatedPatternsCount} / {summary.activeHypothesesCount}
          </div>
          <div className="text-[10px] text-slate-400">Graduated through ladder</div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">VALIDATED WIN RATE</span>
          <div className="font-black text-cyan-300 text-base mt-1 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-cyan-400" />
            {summary.winRateOnValidatedTrades > 0 ? `${summary.winRateOnValidatedTrades}%` : 'Building...'}
          </div>
          <div className="text-[10px] text-slate-400">Empirical forward edge</div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">COMBINATION RECORDS</span>
          <div className="font-black text-indigo-300 text-base mt-1 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-indigo-400" />
            {comboRecords.length} Combos
          </div>
          <div className="text-[10px] text-slate-400">Full 4-dimension isolation</div>
        </div>
      </div>

      {/* Hypothesis Ladder List */}
      <div className="space-y-3">
        <h3 className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-indigo-400" />
          Operator Hypothesis Graduation Ladder
        </h3>

        <div className="grid grid-cols-1 gap-3">
          {summary.hypotheses.map(h => (
            <div key={h.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-black border ${getStatusBadge(h.status)}`}>
                    {h.status}
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-400 uppercase">
                    [{h.category.replace(/_/g, ' ')}]
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="text-slate-400">
                    DECAY: <strong className="text-indigo-400 font-bold">{(h.decayFactor * 100).toFixed(0)}%</strong>
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="text-slate-400">
                    CAUSAL N: <strong className="text-cyan-300 font-bold">{h.causalTradesAfterEpoch}</strong> trades
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="text-slate-400">
                    WIN RATE: <strong className="text-emerald-400 font-bold">{h.winRate}%</strong>
                  </span>
                </div>
              </div>

              <p className="text-xs font-sans text-slate-200 leading-relaxed font-medium">
                {h.description}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-400 pt-2 border-t border-slate-900">
                <div>
                  Ranking Modifier: <strong className="text-cyan-300">{h.rankingModifier >= 0 ? `+${h.rankingModifier}` : h.rankingModifier} pts</strong>
                </div>
                <div>
                  Entry Digit Modifier: <strong className="text-indigo-300">{h.entryDigitModifier >= 0 ? `+${h.entryDigitModifier}` : h.entryDigitModifier} pts</strong>
                </div>
                <div>
                  Age: {Math.round((Date.now() - h.createdEpoch) / (24 * 3600 * 1000))} days ago
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Propose Hypothesis Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-100 font-mono uppercase">
                Propose Operator Hypothesis
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-500 hover:text-slate-300 font-mono text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddHypothesis} className="space-y-4 text-xs font-mono">
              <div>
                <label className="text-slate-400 font-bold block mb-1">HYPOTHESIS CATEGORY</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200"
                >
                  <option value="TOUCH_PREFERENCE">TOUCH PREFERENCE (First vs Subsequent)</option>
                  <option value="SPECIAL_DIGIT">SPECIAL HAZARD DIGIT (1 for Over, 8 for Under)</option>
                  <option value="LOSING_PRESSURE">LOSING PRESSURE CLUSTERING</option>
                  <option value="ENTRY_DIGIT_STABILITY">ENTRY DIGIT TRANSITION STABILITY</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400 font-bold block mb-1">OBSERVATION / HYPOTHESIS DESCRIPTION</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., On Volatility 75 Under 7, entering on digit 2 after gap >= 6 ticks has superior win rate..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-200 placeholder-slate-600 resize-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 font-bold block mb-1">INITIAL RANKING MODIFIER (±2.5)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="-2.5"
                    max="2.5"
                    value={initialRankMod}
                    onChange={(e) => setInitialRankMod(parseFloat(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200"
                  />
                </div>
                <div>
                  <label className="text-slate-400 font-bold block mb-1">ENTRY DIGIT MODIFIER (±6.0)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="-6.0"
                    max="6.0"
                    value={initialDigitMod}
                    onChange={(e) => setInitialDigitMod(parseFloat(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-950 text-slate-400 border border-slate-800 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black shadow-lg"
                >
                  Submit for Causal Tracking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
