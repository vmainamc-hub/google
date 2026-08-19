import React, { useState } from 'react';
import { SentinelCandidateReport } from '../lib/sentinel/types';
import { 
  ShieldCheck, 
  ShieldAlert, 
  Target, 
  TrendingUp, 
  Layers, 
  Compass, 
  AlertTriangle, 
  CheckCircle2, 
  Bot, 
  Sparkles, 
  Activity,
  Flame,
  ChevronDown,
  ChevronUp,
  Cpu,
  Clock,
  Lock
} from 'lucide-react';

interface SentinelEdgePanelProps {
  candidate: SentinelCandidateReport | null;
  onOpenDBot?: () => void;
  onInspectMarket?: (symbol: string) => void;
}

export const SentinelEdgePanel: React.FC<SentinelEdgePanelProps> = ({
  candidate,
  onOpenDBot,
  onInspectMarket,
}) => {
  const [activeStageTab, setActiveStageTab] = useState<'SETUP_FACTORS' | 'DANGER_COMPONENTS' | 'DIRECTION_VOTES' | 'SURVIVAL_SEQUENCE'>('SETUP_FACTORS');

  if (!candidate) {
    return (
      <div className="w-full bg-slate-900/60 border border-slate-800 rounded-2xl p-6 text-center text-slate-500 font-mono text-xs">
        No candidate selected. Run scan or select an opportunity from the matrix.
      </div>
    );
  }

  const {
    marketDisplayName,
    contract,
    finalScore,
    signalState,
    singleSentenceVerdict,
    directionStage,
    dangerStage,
    setupStage,
    comboStage,
    clearanceStage,
    entryPoint,
    touchClassification,
    entryTrigger,
    executionSurvival,
    executionInstruction,
    convergence,
    relativeEdge,
    scanMemory,
  } = candidate;

  const isOver = candidate.direction === 'OVER';

  return (
    <div className="w-full bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-950 border border-cyan-500/40 rounded-2xl p-5 lg:p-6 shadow-[0_0_35px_rgba(6,182,212,0.15)] space-y-5">
      {/* Top Banner: Single Sentence Verdict */}
      <div className="p-4 rounded-xl bg-slate-950 border border-cyan-800/80 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-1 rounded-lg text-xs font-mono font-black border ${
              signalState === 'STRONG' ? 'bg-emerald-950 text-emerald-300 border-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.3)]' :
              signalState === 'VALID' ? 'bg-cyan-950 text-cyan-300 border-cyan-500' :
              signalState === 'VALID_WAIT_ENTRY' ? 'bg-amber-950 text-amber-300 border-amber-500' :
              signalState === 'WATCH' ? 'bg-indigo-950 text-indigo-300 border-indigo-500' :
              'bg-red-950 text-red-300 border-red-500'
            }`}>
              {signalState.replace(/_/g, ' ')}
            </span>
            <span className="text-xs font-mono font-bold text-slate-400">
              SENTINEL VERDICT
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="text-slate-400">RELATIVE EDGE: <strong className="text-emerald-400 font-bold">+{relativeEdge.relativeEdge}%</strong></span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-400">SCORE: <strong className="text-cyan-300 font-bold">{finalScore}/100</strong></span>
          </div>
        </div>

        <p className="text-sm font-sans text-slate-200 font-medium leading-relaxed">
          {singleSentenceVerdict}
        </p>

        {candidate.leaderLock && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-900 text-[11px] font-mono text-slate-400">
            <Lock className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="text-cyan-300 font-semibold">LEADER LOCK:</span>
            <span className="text-slate-300">{candidate.leaderLock.reason}</span>
            {candidate.leaderLock.holdRemainingMs > 0 && (
              <span className="text-amber-400 ml-auto font-bold bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800/40">
                {Math.ceil(candidate.leaderLock.holdRemainingMs / 1000)}s hold remaining
              </span>
            )}
          </div>
        )}
      </div>

      {/* Primary Key Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono">
        {/* Stage 1 Direction */}
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">STAGE 1 DIRECTION</span>
          <div className="font-black text-slate-100 text-sm mt-0.5">{directionStage.score}/100</div>
          <div className="text-[10px] text-cyan-400 font-bold">{directionStage.label} ({directionStage.direction})</div>
        </div>

        {/* Stage 2a Danger */}
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">STAGE 2A DANGER</span>
          <div className={`font-black text-sm mt-0.5 ${dangerStage.overallDangerScore >= 50 ? 'text-red-400' : 'text-emerald-400'}`}>
            {dangerStage.overallDangerScore}/100
          </div>
          <div className="text-[10px] text-slate-400">{dangerStage.autoBlock.length > 0 ? 'AUTO-BLOCKED' : `${dangerStage.severe.length} severe hazards`}</div>
        </div>

        {/* Stage 2 Setup Grade */}
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">STAGE 2 SETUP</span>
          <div className="font-black text-slate-100 text-sm mt-0.5">{setupStage.setupScore}/100</div>
          <div className="text-[10px] text-indigo-400 font-bold">{setupStage.grade} GRADE</div>
        </div>

        {/* Stage 3 Clearance */}
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">STAGE 3 CLEARANCE</span>
          <div className={`font-black text-sm mt-0.5 ${clearanceStage.verdict === 'CLEARED' ? 'text-emerald-400' : clearanceStage.verdict === 'WAIT' ? 'text-amber-400' : 'text-red-400'}`}>
            {clearanceStage.verdict}
          </div>
          <div className="text-[10px] text-slate-400">{clearanceStage.cleared ? 'Cleared for Entry' : 'Awaiting Conditions'}</div>
        </div>

        {/* Dynamic Entry Digit */}
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">DYNAMIC ENTRY DIGIT</span>
          <div className="font-black text-cyan-300 text-sm mt-0.5 flex items-center gap-1">
            <Target className="w-3.5 h-3.5 text-cyan-400" />
            Digit {entryPoint.preferredEntryDigit !== null ? entryPoint.preferredEntryDigit : 'Wait'}
          </div>
          <div className="text-[10px] text-slate-400">{touchClassification.touchClass.replace(/_/g, ' ')}</div>
        </div>

        {/* Bot Sequence Survival */}
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">DBOT SURVIVAL</span>
          <div className="font-black text-indigo-300 text-sm mt-0.5 flex items-center gap-1">
            <Bot className="w-3.5 h-3.5 text-indigo-400" />
            {executionSurvival.deteriorationPoint} Runs Max
          </div>
          <div className="text-[10px] text-slate-400">Run 1: {executionSurvival.run1WinRate}% Win</div>
        </div>
      </div>

      {/* Stage Inspection Tabs */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2">
          <button
            onClick={() => setActiveStageTab('SETUP_FACTORS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
              activeStageTab === 'SETUP_FACTORS'
                ? 'bg-cyan-500 text-slate-950 shadow-md'
                : 'bg-slate-950 text-slate-400 hover:text-slate-200'
            }`}
          >
            Attributed Setup Factors ({setupStage.factors.length})
          </button>

          <button
            onClick={() => setActiveStageTab('DANGER_COMPONENTS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
              activeStageTab === 'DANGER_COMPONENTS'
                ? 'bg-red-500 text-white shadow-md'
                : 'bg-slate-950 text-slate-400 hover:text-slate-200'
            }`}
          >
            Danger Composition ({dangerStage.components.length})
          </button>

          <button
            onClick={() => setActiveStageTab('DIRECTION_VOTES')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
              activeStageTab === 'DIRECTION_VOTES'
                ? 'bg-indigo-500 text-white shadow-md'
                : 'bg-slate-950 text-slate-400 hover:text-slate-200'
            }`}
          >
            Stage 1 Engine Votes ({directionStage.votes.length})
          </button>

          <button
            onClick={() => setActiveStageTab('SURVIVAL_SEQUENCE')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
              activeStageTab === 'SURVIVAL_SEQUENCE'
                ? 'bg-emerald-500 text-slate-950 shadow-md'
                : 'bg-slate-950 text-slate-400 hover:text-slate-200'
            }`}
          >
            Execution Survival & Convergence
          </button>
        </div>

        {/* TAB 1: ATTRIBUTED SETUP FACTORS */}
        {activeStageTab === 'SETUP_FACTORS' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
              {setupStage.factors.map((f, i) => (
                <div key={i} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-200 flex items-center gap-1.5">
                      <span className="text-[10px] text-cyan-400 font-mono">[{f.code}]</span>
                      <span>{f.label}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 leading-snug">{f.detail}</div>
                    <div className="text-[10px] text-slate-500 mt-1">Measured: {f.measuredValue}</div>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-bold font-mono whitespace-nowrap ${
                    f.points > 0 ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' :
                    f.points < 0 ? 'bg-red-950 text-red-300 border border-red-800' :
                    'bg-slate-900 text-slate-400'
                  }`}>
                    {f.points > 0 ? `+${f.points}` : f.points} pts
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: DANGER COMPOSITION */}
        {activeStageTab === 'DANGER_COMPONENTS' && (
          <div className="space-y-2 text-xs font-mono">
            {dangerStage.components.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {dangerStage.components.map((d, i) => (
                  <div key={i} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-200 flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          d.severity === 'AUTO_BLOCK' ? 'bg-red-600 text-white' :
                          d.severity === 'SEVERE' ? 'bg-red-950 text-red-300 border border-red-800' :
                          d.severity === 'HIGH' ? 'bg-amber-950 text-amber-300 border border-amber-800' :
                          'bg-slate-900 text-slate-400'
                        }`}>
                          {d.severity}
                        </span>
                        <span>{d.label}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">{d.detail}</div>
                      <div className="text-[10px] text-slate-500 mt-1">Measured Value: {d.measuredValue}</div>
                    </div>
                    <span className="text-red-400 font-bold">+{d.points} danger</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center text-slate-400">
                No active danger components detected in current market state.
              </div>
            )}
          </div>
        )}

        {/* TAB 3: DIRECTION ENGINE VOTES */}
        {activeStageTab === 'DIRECTION_VOTES' && (
          <div className="space-y-2 text-xs font-mono">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {directionStage.votes.map((v, i) => (
                <div key={i} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-200 flex items-center gap-1.5">
                      <span className="text-cyan-400">●</span>
                      <span>{v.engineName}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">{v.reason}</div>
                    <div className="text-[10px] text-slate-500 mt-1">
                      Favors: <strong className="text-slate-300">{v.favorsDirection}</strong> • Weight: {(v.weight * 100).toFixed(0)}% • Sample: N={v.sampleSize}
                    </div>
                  </div>
                  <span className="px-2 py-1 rounded bg-slate-900 text-cyan-300 font-bold border border-slate-800">
                    {v.score}/100
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: SURVIVAL & CONVERGENCE */}
        {activeStageTab === 'SURVIVAL_SEQUENCE' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <span className="text-[11px] text-indigo-400 font-bold uppercase block">Level 2 Sequence Survival Metrics</span>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-lg bg-slate-900">
                  <span className="text-[10px] text-slate-500 block">RUN 1 WIN</span>
                  <strong className="text-emerald-400 text-sm">{executionSurvival.run1WinRate}%</strong>
                </div>
                <div className="p-2 rounded-lg bg-slate-900">
                  <span className="text-[10px] text-slate-500 block">RUN 2 WIN</span>
                  <strong className="text-cyan-300 text-sm">{executionSurvival.run2WinRate}%</strong>
                </div>
                <div className="p-2 rounded-lg bg-slate-900">
                  <span className="text-[10px] text-slate-500 block">RUN 3 WIN</span>
                  <strong className="text-amber-300 text-sm">{executionSurvival.run3WinRate}%</strong>
                </div>
              </div>
              <p className="text-[11px] text-slate-400">{executionSurvival.detail}</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <span className="text-[11px] text-cyan-400 font-bold uppercase block">5-Dimensional Convergence Alignment</span>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Distribution Change:</span>
                  <strong className={convergence.dimensionsAligned.distributionChange ? 'text-emerald-400' : 'text-slate-600'}>
                    {convergence.dimensionsAligned.distributionChange ? 'ALIGNED ✓' : 'NO'}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Psychology Verdict:</span>
                  <strong className={convergence.dimensionsAligned.psychologyVerdict ? 'text-emerald-400' : 'text-slate-600'}>
                    {convergence.dimensionsAligned.psychologyVerdict ? 'ALIGNED ✓' : 'NO'}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Price Action Edge:</span>
                  <strong className={convergence.dimensionsAligned.priceAction ? 'text-emerald-400' : 'text-slate-600'}>
                    {convergence.dimensionsAligned.priceAction ? 'ALIGNED ✓' : 'NO'}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Entry Validation:</span>
                  <strong className={convergence.dimensionsAligned.entryValidation ? 'text-emerald-400' : 'text-slate-600'}>
                    {convergence.dimensionsAligned.entryValidation ? 'ALIGNED ✓' : 'NO'}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Scan Persistence:</span>
                  <strong className={convergence.dimensionsAligned.persistence ? 'text-emerald-400' : 'text-slate-600'}>
                    {convergence.dimensionsAligned.persistence ? 'ALIGNED ✓' : 'NO'}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
        <div className="text-xs font-mono text-slate-400">
          Instruction: <strong className="text-cyan-300 font-bold">{executionInstruction.unifiedInstruction}</strong>
        </div>

        {onOpenDBot && (
          <button
            onClick={onOpenDBot}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-slate-950 font-black text-xs font-mono shadow-[0_0_15px_rgba(6,182,212,0.4)] active:scale-95 transition-all"
          >
            <Bot className="w-4 h-4 text-slate-950" />
            <span>EXPORT TO DBOT ({executionSurvival.deteriorationPoint} RUNS MAX)</span>
          </button>
        )}
      </div>
    </div>
  );
};
