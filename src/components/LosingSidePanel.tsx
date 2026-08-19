import React from 'react';
import { LosingSideAssessment } from '../types/sentinel';
import { Shield, ShieldAlert, AlertCircle, Eye, Zap } from 'lucide-react';

interface LosingSidePanelProps {
  assessment: LosingSideAssessment;
}

export const LosingSidePanel: React.FC<LosingSidePanelProps> = ({ assessment }) => {
  const getPressureBadgeColor = (level: string) => {
    switch (level) {
      case 'NORMAL':
        return 'bg-emerald-950/80 text-emerald-400 border-emerald-800/80';
      case 'WATCH':
        return 'bg-cyan-950/80 text-cyan-300 border-cyan-800/80';
      case 'ACTIVE':
        return 'bg-amber-950/80 text-amber-400 border-amber-800/80';
      default:
        return 'bg-red-950/80 text-red-400 border-red-800/80 shadow-[0_0_12px_rgba(239,68,68,0.3)]';
    }
  };

  return (
    <div className="w-full bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wide">
            Generalized Losing-Side Intelligence
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-400">AGGREGATE PRESSURE:</span>
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold font-mono border ${getPressureBadgeColor(assessment.losingPressureLevel)}`}>
            {assessment.losingPressureLevel} ({assessment.aggregateLosingScore}/100)
          </span>
        </div>
      </div>

      {/* Explanation Text */}
      <p className="text-xs text-slate-300 mb-4 bg-slate-950/60 p-3 rounded-xl border border-slate-800/80 leading-relaxed font-sans">
        {assessment.explanation}
      </p>

      {/* Individual Losing Digit Threat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {assessment.losingDigits.map((digit) => {
          const threat = assessment.perDigitThreat[digit];
          if (!threat) return null;

          const isSpecial = assessment.specialRiskDigit === digit;

          return (
            <div
              key={digit}
              className={`p-3 rounded-xl border transition-all ${
                threat.threatScore >= 50
                  ? 'bg-red-950/20 border-red-800/60'
                  : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center font-mono font-bold text-slate-100 text-sm">
                    {digit}
                  </div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase">
                    LOSING DIGIT
                  </span>
                </div>

                {isSpecial && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-950 text-amber-300 border border-amber-700/80 flex items-center gap-0.5">
                    <Eye className="w-2.5 h-2.5" />
                    SPECIAL
                  </span>
                )}
              </div>

              <div className="space-y-1.5 text-xs font-mono">
                <div className="flex items-center justify-between text-slate-400">
                  <span>THREAT SCORE:</span>
                  <span className={`font-bold ${threat.threatScore >= 50 ? 'text-red-400' : 'text-slate-200'}`}>
                    {threat.threatScore}/100
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>VELOCITY:</span>
                  <span className={`font-bold ${threat.velocity > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                    {threat.velocity > 0 ? '+' : ''}{threat.velocity}%
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-400">
                  <span>PRESSURE STATE:</span>
                  <span className={`font-semibold ${
                    threat.pressureLevel === 'NORMAL' ? 'text-emerald-400' : threat.pressureLevel === 'WATCH' ? 'text-cyan-400' : 'text-amber-400'
                  }`}>
                    {threat.pressureLevel}
                  </span>
                </div>
              </div>

              {threat.recentBurst && (
                <div className="mt-2 text-[10px] text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800/80 flex items-center gap-1 font-mono">
                  <Zap className="w-3 h-3 text-amber-400" />
                  Recent cluster / burst active
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
