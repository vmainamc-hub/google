import React from 'react';
import { EntryTriggerIntelligence, ExecutionSurvivalMetrics, Digit } from '../types/sentinel';
import { Crosshair, ShieldCheck, Flame, GitCommit, AlertCircle } from 'lucide-react';

interface EntryTriggerSurvivalPanelProps {
  entryTrigger: EntryTriggerIntelligence;
  survivalMetrics: ExecutionSurvivalMetrics;
  entryDigit: Digit | null;
}

export const EntryTriggerSurvivalPanel: React.FC<EntryTriggerSurvivalPanelProps> = ({
  entryTrigger,
  survivalMetrics,
  entryDigit,
}) => {
  const runs = [
    { label: 'Run 1', winRate: survivalMetrics.run1WinRate },
    { label: 'Run 2', winRate: survivalMetrics.run2WinRate },
    { label: 'Run 3', winRate: survivalMetrics.run3WinRate },
    { label: 'Run 4', winRate: survivalMetrics.run4WinRate },
    { label: 'Run 5', winRate: survivalMetrics.run5WinRate },
  ];

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Left: Touch-Aware Entry Trigger Intelligence */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wide">
                Touch-Aware Entry Trigger (Level 2.5)
              </h3>
            </div>

            <span className="text-xs font-mono font-bold text-cyan-300 bg-cyan-950 px-2.5 py-0.5 rounded border border-cyan-800/80 uppercase">
              {entryTrigger.preferredTouch.replace('_', ' ')}
            </span>
          </div>

          <p className="text-xs text-slate-300 mb-4 bg-slate-950/60 p-3 rounded-xl border border-slate-800 leading-relaxed font-sans">
            {entryTrigger.instruction}
          </p>

          {/* First vs Subsequent Touch Comparison */}
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80">
              <div className="text-[11px] font-bold text-slate-400 uppercase mb-1">
                FIRST TOUCH
              </div>
              <div className="text-xl font-black text-emerald-400 font-mono">
                {entryTrigger.firstTouchWinRate}%
              </div>
              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                SAMPLE: N={entryTrigger.firstTouchSample}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80">
              <div className="text-[11px] font-bold text-slate-400 uppercase mb-1">
                SUBSEQUENT TOUCH
              </div>
              <div className="text-xl font-black text-indigo-400 font-mono">
                {entryTrigger.subsequentTouchWinRate}%
              </div>
              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                SAMPLE: N={entryTrigger.subsequentTouchSample}
              </div>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono text-slate-400">
          <span>MEAN GAP: {entryTrigger.measuredMeanGap} TICKS</span>
          <span>MODIFIER: {entryTrigger.rankingModifier > 0 ? `+${entryTrigger.rankingModifier}` : entryTrigger.rankingModifier} PTS</span>
        </div>
      </div>

      {/* Right: Touch-Aware Multi-Run Execution Survival */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wide">
                Execution Survival (Multi-Run DBot)
              </h3>
            </div>

            <span className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded border uppercase ${
              survivalMetrics.survivalLabel === 'STRONG'
                ? 'bg-emerald-950 text-emerald-400 border-emerald-800/80'
                : survivalMetrics.survivalLabel === 'FRAGILE'
                ? 'bg-red-950 text-red-400 border-red-800/80'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}>
              {survivalMetrics.survivalLabel.replace('_', ' ')}
            </span>
          </div>

          {/* Multi-Run Bar Sequence */}
          <div className="grid grid-cols-5 gap-2 mb-3 items-end h-24 pt-4">
            {runs.map((r, idx) => {
              const hPct = Math.max(15, Math.min(100, r.winRate));
              const isDeteriorating = idx + 1 >= survivalMetrics.deteriorationPoint;

              return (
                <div key={idx} className="flex flex-col items-center justify-end h-full">
                  <span className="text-[10px] font-bold font-mono text-slate-300 mb-1">
                    {r.winRate}%
                  </span>
                  <div className="w-full bg-slate-800/60 rounded-t h-16 flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-t transition-all ${
                        isDeteriorating ? 'bg-amber-500/80' : 'bg-emerald-500'
                      }`}
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 mt-1 uppercase">
                    {r.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400">
          <span>CONTINUATION: <strong className="text-slate-200">{survivalMetrics.continuationRate}%</strong></span>
          <span>AVG RUNS: <strong className="text-slate-200">{survivalMetrics.averageSurvivalRuns}</strong></span>
          <span>DETERIORATION: <strong className="text-amber-400">RUN {survivalMetrics.deteriorationPoint}</strong></span>
        </div>
      </div>
    </div>
  );
};
