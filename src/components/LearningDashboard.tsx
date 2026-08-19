import React from 'react';
import { OperatorFeedback, LearnedHypothesis } from '../types/sentinel';
import { Layers, CheckCircle2, FlaskConical, BookOpen, MessageSquare, AlertCircle } from 'lucide-react';

interface LearningDashboardProps {
  feedbacks: OperatorFeedback[];
  hypotheses: LearnedHypothesis[];
}

export const LearningDashboard: React.FC<LearningDashboardProps> = ({
  feedbacks,
  hypotheses,
}) => {
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'VALIDATED':
        return 'bg-emerald-950/80 text-emerald-400 border-emerald-800';
      case 'SUPPORTED':
        return 'bg-cyan-950/80 text-cyan-300 border-cyan-800';
      case 'TESTING':
        return 'bg-amber-950/80 text-amber-400 border-amber-800';
      case 'DISCOUNTED':
        return 'bg-red-950/80 text-red-400 border-red-800';
      default:
        return 'bg-slate-800 text-slate-400 border-slate-700';
    }
  };

  const confirmedTrades = feedbacks.filter(f => f.isConfirmedTrade && f.result);
  const observationsOnly = feedbacks.filter(f => !f.isConfirmedTrade);

  return (
    <div className="w-full space-y-6">
      {/* Top Banner & Learning Axioms */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex items-center gap-2 pb-3 mb-3 border-b border-slate-800">
          <FlaskConical className="w-5 h-5 text-cyan-400" />
          <h3 className="text-base font-bold text-slate-100 uppercase tracking-wide">
            Continuous Operator Learning & Hypothesis Testing
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80">
            <span className="text-cyan-400 font-bold">RULE #1:</span>
            <p className="text-slate-400 mt-1">
              SIGNAL SHOWN ≠ TRADE TAKEN. Only explicit operator confirmations enter win/loss statistics.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80">
            <span className="text-indigo-400 font-bold">RULE #2:</span>
            <p className="text-slate-400 mt-1">
              Untraded signals & written comments remain qualitative observations/hypotheses.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80">
            <span className="text-emerald-400 font-bold">RULE #3:</span>
            <p className="text-slate-400 mt-1">
              Operator learning is bounded (±4 max ranking influence) and market/contract isolated.
            </p>
          </div>
        </div>
      </div>

      {/* Hypotheses Progression Matrix */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
          <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wide flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-cyan-400" />
            Tested Hypotheses & Evidence Pipeline
          </h4>
          <span className="text-xs font-mono text-slate-400">
            {hypotheses.length} ACTIVE HYPOTHESES
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {hypotheses.map((h) => (
            <div
              key={h.id}
              className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] font-mono text-slate-500 font-bold uppercase">
                    {h.category.replace('_', ' ')}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono border ${getStatusBadge(h.status)}`}>
                    {h.status}
                  </span>
                </div>
                <p className="text-xs text-slate-300 font-sans leading-relaxed">
                  {h.description}
                </p>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono text-slate-400">
                <span>SAMPLE: N={h.sampleCount}</span>
                <span>WIN RATE: <strong className="text-emerald-400">{h.winRate}%</strong></span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Operator Feedback & Journal Log */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
          <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wide flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-cyan-400" />
            Operator Confirmed Trades & Observations Log
          </h4>
          <span className="text-xs font-mono text-slate-400">
            {confirmedTrades.length} Confirmed • {observationsOnly.length} Qualitative Observations
          </span>
        </div>

        {feedbacks.length === 0 ? (
          <div className="py-10 text-center text-slate-500 font-mono text-xs">
            NO FEEDBACK RECORDED YET. Click "LOG TRADE FEEDBACK" on any opportunity to record actual trades or qualitative observations.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {feedbacks.slice(0, 20).map((fb) => (
              <div key={fb.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-200 font-sans">{fb.market}</span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-800 text-slate-300">
                      {fb.contract.replace('_', ' ')}
                    </span>
                    <span className="text-cyan-400">Entry Digit {fb.entryDigit}</span>
                    {fb.isConfirmedTrade ? (
                      <span className={`px-2 py-0.2 rounded text-[10px] font-bold ${
                        fb.result === 'WIN' ? 'bg-emerald-950 text-emerald-300' : 'bg-red-950 text-red-300'
                      }`}>
                        CONFIRMED {fb.result}
                      </span>
                    ) : (
                      <span className="px-2 py-0.2 rounded text-[10px] bg-slate-800 text-slate-400">
                        OBSERVATION ONLY
                      </span>
                    )}
                  </div>
                  {fb.notes && (
                    <p className="text-slate-400 font-sans text-[11px] pt-1">
                      "{fb.notes}"
                    </p>
                  )}
                </div>

                <div className="text-[10px] text-slate-500 whitespace-nowrap">
                  {new Date(fb.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
