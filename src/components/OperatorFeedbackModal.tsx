import React, { useState } from 'react';
import { OpportunityCandidate, OperatorFeedback } from '../types/sentinel';
import { operatorLearningEngine } from '../lib/operator-learning';
import { X, CheckCircle2, XCircle, MessageSquare, ShieldCheck, AlertTriangle } from 'lucide-react';

interface OperatorFeedbackModalProps {
  candidate: OpportunityCandidate | null;
  onClose: () => void;
  onFeedbackSaved: () => void;
}

export const OperatorFeedbackModal: React.FC<OperatorFeedbackModalProps> = ({
  candidate,
  onClose,
  onFeedbackSaved,
}) => {
  if (!candidate) return null;

  const [isConfirmedTrade, setIsConfirmedTrade] = useState<boolean>(true);
  const [result, setResult] = useState<'WIN' | 'LOSS'>('WIN');
  const [outcomeCategory, setOutcomeCategory] = useState<OperatorFeedback['outcomeCategory']>('WIN_CLEAN');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const feedback: OperatorFeedback = {
      id: `fb_${Date.now()}`,
      timestamp: Date.now(),
      market: candidate.market,
      contract: candidate.contract,
      entryDigit: candidate.selectedEntryDigit !== null ? candidate.selectedEntryDigit : 0,
      isConfirmedTrade,
      result: isConfirmedTrade ? result : undefined,
      outcomeCategory: isConfirmedTrade ? outcomeCategory : 'NOT_TRADED_OBSERVATION',
      notes: notes.trim(),
      frozenSnapshot: {
        score: candidate.opportunityScore,
        touchClass: candidate.entryTrigger.preferredTouch,
        losingPressure: candidate.losingSide.losingPressureLevel,
      },
    };

    operatorLearningEngine.recordFeedback(feedback);
    onFeedbackSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-800/80 flex items-center justify-center text-cyan-400">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100 uppercase">
                Log Operator Trade Feedback
              </h3>
              <p className="text-xs font-mono text-slate-400">
                {candidate.marketDisplayName} • {candidate.contract.replace('_', ' ')}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 flex-1 text-xs font-sans">
          {/* Confirmed Trade Toggle */}
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isConfirmedTrade}
                onChange={(e) => setIsConfirmedTrade(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700 focus:ring-0"
              />
              <div>
                <span className="font-bold text-slate-200 block">
                  I explicitly executed this trade on DBot / Deriv account
                </span>
                <span className="text-slate-400 text-[11px] font-mono leading-tight block mt-0.5">
                  Unchecked = Qualitative observation only (will NOT enter win/loss statistical models).
                </span>
              </div>
            </label>
          </div>

          {/* If Confirmed Trade: Win vs Loss */}
          {isConfirmedTrade && (
            <div className="space-y-3">
              <label className="font-bold text-slate-300 uppercase font-mono text-[11px] block">
                Trade Outcome Result:
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setResult('WIN')}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-mono font-bold text-sm transition-all ${
                    result === 'WIN'
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  WIN
                </button>

                <button
                  type="button"
                  onClick={() => setResult('LOSS')}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-mono font-bold text-sm transition-all ${
                    result === 'LOSS'
                      ? 'bg-red-950 text-red-300 border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.3)]'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  <XCircle className="w-4 h-4" />
                  LOSS
                </button>
              </div>

              {/* Categorization */}
              <div className="space-y-1.5 pt-2">
                <label className="font-bold text-slate-300 uppercase font-mono text-[11px] block">
                  Execution Diagnostic Category:
                </label>
                <select
                  value={outcomeCategory}
                  onChange={(e) => setOutcomeCategory(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 font-mono text-xs focus:outline-none focus:border-cyan-500"
                >
                  {result === 'WIN' ? (
                    <>
                      <option value="WIN_CLEAN">Clean Win (First Run)</option>
                      <option value="WIN_RECOVERY">Recovery Win (Multi-Run DBot)</option>
                    </>
                  ) : (
                    <>
                      <option value="LOSS_ENTRY_TIMING">Loss due to Entry Timing / Late Execution</option>
                      <option value="LOSS_LATER_DETERIORATION">Loss due to Later Run Deterioration</option>
                      <option value="LOSS_LOSING_DIGIT_SPIKE">Loss due to Hostile Losing Digit Spike</option>
                    </>
                  )}
                </select>
              </div>
            </div>
          )}

          {/* Qualitative Notes */}
          <div className="space-y-1.5 pt-2">
            <label className="font-bold text-slate-300 uppercase font-mono text-[11px] block">
              Operator Observation Notes (Optional):
            </label>
            <textarea
              rows={3}
              placeholder="e.g. First touch of digit 4 produced clean immediate win; digit 8 stayed calm on losing side..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500 text-xs font-sans"
            />
          </div>

          {/* Submit */}
          <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
            >
              CANCEL
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs shadow-lg transition-all"
            >
              SAVE FEEDBACK RECORD
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
