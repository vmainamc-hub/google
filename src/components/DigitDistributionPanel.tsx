import React from 'react';
import { CanonicalDigitState, Digit, ContractType } from '../types/sentinel';
import { CONTRACT_SPECS } from '../lib/constants';
import { BarChart3, Activity } from 'lucide-react';

interface DigitDistributionPanelProps {
  canonicalState: CanonicalDigitState;
  selectedContract?: ContractType;
}

export const DigitDistributionPanel: React.FC<DigitDistributionPanelProps> = ({
  canonicalState,
  selectedContract = 'UNDER_7',
}) => {
  const spec = CONTRACT_SPECS[selectedContract];
  const winningDigitsSet = new Set(spec.winningDigits);
  const digits: Digit[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

  // Find max percentage to scale bar heights
  const maxPct = Math.max(...digits.map(d => canonicalState.digitStats[d]?.percentage || 10), 16);

  return (
    <div className="w-full bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wide">
            Canonical 1,000-Tick Digit Distribution
          </h3>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono text-slate-400">
          <div>
            EVEN: <span className="text-slate-200 font-semibold">{canonicalState.evenPercentage}%</span>
          </div>
          <div>
            ODD: <span className="text-slate-200 font-semibold">{canonicalState.oddPercentage}%</span>
          </div>
          <div>
            ENTROPY: <span className="text-cyan-300 font-semibold">{canonicalState.entropy}</span>
          </div>
        </div>
      </div>

      {/* 10-Digit Distribution Bar Chart */}
      <div className="grid grid-cols-10 gap-2 sm:gap-3 items-end h-44 pt-6 pb-2 px-1">
        {digits.map((digit) => {
          const stat = canonicalState.digitStats[digit];
          const pct = stat ? stat.percentage : 10.0;
          const heightPercent = Math.min(100, Math.max(12, (pct / maxPct) * 100));
          const isWinning = winningDigitsSet.has(digit);

          let barColor = 'bg-slate-700/80 border-slate-600';
          let badge = null;

          if (stat?.isGreen) {
            barColor = 'bg-emerald-500 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.4)]';
            badge = 'GREEN';
          } else if (stat?.isSecondGreen) {
            barColor = 'bg-emerald-600/80 border-emerald-500';
            badge = '2ND G';
          } else if (stat?.isRed) {
            barColor = 'bg-red-500 border-red-400 shadow-[0_0_12px_rgba(239,68,68,0.4)]';
            badge = 'RED';
          } else if (stat?.isSecondRed) {
            barColor = 'bg-red-600/80 border-red-500';
            badge = '2ND R';
          }

          return (
            <div key={digit} className="flex flex-col items-center h-full justify-end group relative">
              {/* Tooltip on hover */}
              <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-950 border border-slate-700 text-[10px] font-mono px-2 py-1 rounded shadow-lg pointer-events-none z-20 whitespace-nowrap">
                Digit {digit}: {pct}% (vel: {stat?.velocity > 0 ? '+' : ''}{stat?.velocity}%)
              </div>

              {/* Tag for Green/Red/Increasing */}
              <div className="h-5 flex items-center justify-center mb-1">
                {badge ? (
                  <span className={`text-[9px] font-black px-1 rounded ${
                    badge.includes('G') ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/80' : 'bg-red-950 text-red-300 border border-red-700/80'
                  }`}>
                    {badge}
                  </span>
                ) : stat?.isMostIncreasing ? (
                  <span className="text-[9px] font-black px-1 rounded bg-cyan-950 text-cyan-300 border border-cyan-700/80">
                    +VEL
                  </span>
                ) : null}
              </div>

              {/* Percentage label */}
              <span className="text-[11px] font-bold font-mono text-slate-300 mb-1">
                {pct}%
              </span>

              {/* Bar Fill */}
              <div className="w-full bg-slate-800/60 rounded-t-md relative overflow-hidden flex items-end h-28">
                <div
                  className={`w-full rounded-t-md border-t border-x transition-all duration-500 ${barColor}`}
                  style={{ height: `${heightPercent}%` }}
                />
                {/* Expected 10% line */}
                <div
                  className="absolute w-full border-t border-dashed border-cyan-400/40 z-10"
                  style={{ bottom: `${(10.0 / maxPct) * 100}%` }}
                />
              </div>

              {/* Digit Box */}
              <div className={`w-full text-center py-1 mt-1.5 rounded text-xs font-mono font-bold border transition-colors ${
                isWinning
                  ? 'bg-slate-900 text-emerald-400 border-emerald-800/80'
                  : 'bg-slate-950 text-slate-400 border-slate-800'
              }`}>
                {digit}
              </div>

              {/* Winning/Losing indicator */}
              <span className="text-[8px] font-mono uppercase mt-0.5 text-slate-500">
                {isWinning ? 'WIN' : 'LOSE'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Role Key / Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-2 border-t border-slate-800/80 text-xs font-mono text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
            Green (Highest): Digit {canonicalState.greenDigit} ({canonicalState.digitStats[canonicalState.greenDigit]?.percentage}%)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-500" />
            Red (Lowest): Digit {canonicalState.redDigit} ({canonicalState.digitStats[canonicalState.redDigit]?.percentage}%)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400" />
            Most Increasing: Digit {canonicalState.mostIncreasingDigit}
          </span>
        </div>
        <span className="text-[10px] text-slate-500">Dashed Line = 10.0% Uniform Baseline</span>
      </div>
    </div>
  );
};
