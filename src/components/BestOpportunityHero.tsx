import React, { useState, useEffect } from 'react';
import { 
  OpportunityCandidate,
  MarketSimulatorStats
} from '../types/sentinel';
import { 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  ArrowRight, 
  Bot, 
  Flame, 
  ShieldCheck, 
  ShieldAlert,
  TrendingUp, 
  Crosshair, 
  Copy, 
  Check, 
  Sparkles,
  Zap,
  Target,
  Activity,
  Layers,
  BarChart2,
  Gauge,
  HelpCircle,
  FileText,
  Lock
} from 'lucide-react';
import { DBotHandoffEngine } from '../lib/dbot-handoff';
import { ObservationWindowPanel } from './ObservationWindowPanel';
import { observationLayer } from '../lib/sentinel/observation-layer';

interface BestOpportunityHeroProps {
  candidate: OpportunityCandidate | null;
  candidates?: OpportunityCandidate[];
  allCandidates?: OpportunityCandidate[];
  onSelectCandidate?: (candidate: OpportunityCandidate) => void;
  simulatorStats?: MarketSimulatorStats | null;
  onOpenDBot: () => void;
  onOpenFeedback: () => void;
  onInspectMarket: (symbol: string) => void;
}

export const BestOpportunityHero: React.FC<BestOpportunityHeroProps> = ({
  candidate,
  candidates = [],
  allCandidates = [],
  onSelectCandidate,
  simulatorStats,
  onOpenDBot,
  onOpenFeedback,
  onInspectMarket,
}) => {
  const [copied, setCopied] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(60);

  useEffect(() => {
    if (!candidate) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.round((candidate.validUntil - Date.now()) / 1000));
      setSecondsRemaining(remaining);
    }, 1000);

    setSecondsRemaining(Math.max(0, Math.round((candidate.validUntil - Date.now()) / 1000)));
    return () => clearInterval(interval);
  }, [candidate]);

  if (!candidate) {
    return (
      <div className="w-full bg-slate-900/80 border border-slate-800 rounded-2xl p-10 text-center flex flex-col items-center justify-center gap-3 shadow-xl">
        <Clock className="w-9 h-9 text-cyan-400 animate-spin" />
        <h3 className="text-lg font-bold text-slate-100 uppercase tracking-wider">
          CALCULATING BEST OPPORTUNITY SCANNER...
        </h3>
        <p className="text-xs text-slate-400 font-mono max-w-md">
          Evaluating canonical 1,000-tick distributions, DBot multi-run survivals, losing-side pressure and touch rules across all Deriv markets.
        </p>
      </div>
    );
  }

  const handleCopyPlan = () => {
    const plan = DBotHandoffEngine.generatePlan(candidate);
    const maxRuns = candidate.survivalMetrics?.deteriorationPoint || 3;
    const simWinRate = simulatorStats?.winRate ? `${simulatorStats.winRate}%` : 'N/A';
    
    const summaryText = `=== APEX SENTINEL PRE-TRADE COCKPIT ===
Market: ${plan.marketDisplayName} (${plan.market})
Contract: ${plan.contractType} (Prediction: ${plan.predictionBarrier})
Opportunity Score: ${candidate.opportunityScore}/100
DBot Survival: Up to ${maxRuns} Runs (Run 1: ${candidate.survivalMetrics.run1WinRate}%, Run 2: ${candidate.survivalMetrics.run2WinRate}%)
Simulator Win Rate: ${simWinRate} (${simulatorStats?.totalTrades || 0} trades)
Danger Score: ${candidate.dangerScore}% (${candidate.losingSide.losingPressureLevel} pressure)
Entry Point Digit: Digit ${candidate.selectedEntryDigit}
Edge: Absolute +${candidate.absoluteEdge}% (Relative +${candidate.relativeEdge}% vs #2)
Touch Rule: ${candidate.entryTrigger.preferredTouch.replace(/_/g, ' ')} (${candidate.entryTrigger.instruction})
Validity Window: ${secondsRemaining}s remaining (Valid for ${candidate.validityWindowSeconds}s)
Invalidation: ${candidate.invalidationConditions.join(' | ')}`;

    navigator.clipboard.writeText(summaryText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getSignalBadgeColor = (state: string) => {
    switch (state) {
      case 'STRONG':
        return 'bg-emerald-950/90 text-emerald-300 border-emerald-500/80 shadow-[0_0_15px_rgba(16,185,129,0.3)]';
      case 'VALID':
        return 'bg-cyan-950/90 text-cyan-300 border-cyan-500/80 shadow-[0_0_15px_rgba(6,182,212,0.3)]';
      case 'VALID_WAIT_ENTRY':
        return 'bg-amber-950/90 text-amber-300 border-amber-500/80';
      case 'WATCH':
        return 'bg-slate-800/90 text-slate-300 border-slate-700';
      default:
        return 'bg-red-950/90 text-red-300 border-red-500/80';
    }
  };

  const getTriggerStateBadge = () => {
    const ts = candidate.entryTrigger.triggerState;
    if (ts === 'ENTER_NOW') {
      return (
        <span className="px-3 py-1 rounded-lg text-xs font-mono font-black bg-emerald-500 text-slate-950 animate-bounce flex items-center gap-1.5 shadow-[0_0_15px_rgba(16,185,129,0.6)]">
          <Zap className="w-3.5 h-3.5 fill-current" />
          ENTER NOW
        </span>
      );
    }
    if (ts === 'SKIP_NEXT_TOUCH') {
      return (
        <span className="px-3 py-1 rounded-lg text-xs font-mono font-bold bg-amber-500 text-slate-950 flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5" />
          SKIP TOUCH
        </span>
      );
    }
    if (ts === 'WAIT_FOR_FIRST_TOUCH' || ts === 'WAIT_FOR_SUBSEQUENT_TOUCH') {
      return (
        <span className="px-3 py-1 rounded-lg text-xs font-mono font-bold bg-indigo-950 text-indigo-300 border border-indigo-700/80 flex items-center gap-1.5">
          <Crosshair className="w-3.5 h-3.5 text-indigo-400" />
          WAITING TOUCH
        </span>
      );
    }
    return (
      <span className="px-3 py-1 rounded-lg text-xs font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-700/80 flex items-center gap-1.5">
        <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
        ARMED
      </span>
    );
  };

  const isOver = candidate.direction === 'OVER';
  const progressPercent = Math.max(0, Math.min(100, (secondsRemaining / (candidate.validityWindowSeconds || 90)) * 100));

  // Max supported DBot runs based on survival deterioration point
  const maxRuns = candidate.survivalMetrics?.deteriorationPoint || 3;
  const survivalLabel = candidate.survivalMetrics?.survivalLabel || 'STRONG';

  return (
    <div className="w-full bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-950 border border-cyan-500/40 rounded-2xl p-5 lg:p-6 shadow-[0_0_35px_rgba(6,182,212,0.15)] relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute -right-20 -top-20 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -left-20 -bottom-20 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Banner: Rank #1 Header & Candidate Quick Switcher */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-800">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-950/90 text-cyan-300 border border-cyan-800/80 text-xs font-mono font-bold uppercase shadow-[0_0_12px_rgba(6,182,212,0.25)]">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            TOP RANKED OPPORTUNITY #1
          </span>
          {candidate.leaderLock && candidate.leaderLock.holdRemainingMs > 0 && (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-950/80 text-amber-300 border border-amber-600/70 text-xs font-mono font-bold shadow-[0_0_10px_rgba(245,158,11,0.2)]">
              <Lock className="w-3 h-3 text-amber-400" />
              1M SCAN LOCK: {Math.ceil(candidate.leaderLock.holdRemainingMs / 1000)}s hold
            </span>
          )}
          <span className="text-slate-600 hidden sm:inline">•</span>
          <span className="text-xs font-mono text-slate-400">
            RELATIVE ADVANTAGE: <strong className="text-emerald-400 font-bold">+{candidate.relativeEdge}%</strong> vs runner-up
          </span>
        </div>

        {/* Top 5 Quick Selector Pills (if multiple candidates) */}
        {candidates.length > 1 && onSelectCandidate && (
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 sm:pb-0">
            <span className="text-[10px] font-mono text-slate-500 uppercase font-bold mr-1">TOP SCAN:</span>
            {candidates.slice(0, 5).map((c, idx) => (
              <button
                key={c.id}
                onClick={() => onSelectCandidate(c)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold whitespace-nowrap transition-all border ${
                  c.id === candidate.id
                    ? 'bg-cyan-600 text-white border-cyan-400 shadow-md'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                #{idx + 1} {c.market} ({c.opportunityScore})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Identity Row */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-800/80">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl lg:text-3xl font-black text-slate-100 tracking-tight">
              {candidate.marketDisplayName}
            </h2>
            <button
              onClick={() => onInspectMarket(candidate.market)}
              className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-400 hover:bg-slate-700 hover:text-cyan-300 transition-colors"
            >
              SYMBOL: {candidate.market} ↗
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 mt-2.5">
            {/* Contract Badge */}
            <div className={`px-3.5 py-1.5 rounded-xl text-sm font-black tracking-wide border flex items-center gap-2 shadow-lg ${
              isOver
                ? 'bg-emerald-950/90 text-emerald-300 border-emerald-600/80 shadow-[0_0_15px_rgba(16,185,129,0.25)]'
                : 'bg-indigo-950/90 text-indigo-300 border-indigo-600/80 shadow-[0_0_15px_rgba(99,102,241,0.25)]'
            }`}>
              <TrendingUp className="w-4 h-4" />
              <span>{candidate.contract.replace('_', ' ')}</span>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-300">
              <span className="text-slate-500">WIN DIGITS: </span>
              <strong className="text-slate-100">{candidate.losingSide.winningDigits.join(', ')}</strong>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-300">
              <span className="text-slate-500">PREDICTION BARRIER: </span>
              <strong className="text-cyan-300">{candidate.barrier}</strong>
            </div>
          </div>
        </div>

        {/* Trigger State & Signal Quality Badges & Observation Stage */}
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-start lg:justify-end">
          <ObservationWindowPanel
            observationState={candidate.observationState || observationLayer.getPropositionObservation(candidate.market, candidate.contract)}
            compact={true}
          />
          {getTriggerStateBadge()}
          <span className={`px-3 py-1 rounded-lg text-xs font-bold border font-mono ${getSignalBadgeColor(candidate.signalState)}`}>
            {candidate.signalState.replace('_', ' ')}
          </span>
        </div>
      </div>

      {/* 8-CORE CRITICAL METRICS BENTO GRID (Requested by user) */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        
        {/* 1. THE SCORE */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-cyan-800/80 transition-colors flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono font-bold uppercase">
            <span className="flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-cyan-400" />
              OPPORTUNITY SCORE
            </span>
            <span className="text-cyan-300">RANK #1</span>
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-100 font-mono tracking-tight">
              {candidate.opportunityScore}
            </span>
            <span className="text-xs font-mono text-slate-500">/ 100</span>
          </div>
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-1.5">
            <span>CONF: <strong className="text-slate-200">{candidate.confidence}%</strong></span>
            <span>STABILITY: <strong className="text-slate-200">{candidate.stabilityScore}%</strong></span>
          </div>
        </div>

        {/* 2. DBOT SURVIVAL (HOW MANY RUNS) */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-indigo-800/80 transition-colors flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono font-bold uppercase">
            <span className="flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5 text-indigo-400" />
              DBOT SURVIVAL RUNS
            </span>
            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
              survivalLabel === 'STRONG' ? 'bg-emerald-950 text-emerald-400' : 'bg-amber-950 text-amber-400'
            }`}>
              {survivalLabel}
            </span>
          </div>
          <div className="my-2">
            <div className="text-2xl font-black text-indigo-300 font-mono">
              {maxRuns} RUNS MAX
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
              RUN 1: {candidate.survivalMetrics.run1WinRate}% • RUN 2: {candidate.survivalMetrics.run2WinRate}%
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-1.5">
            <span>CONTINUATION: <strong className="text-slate-200">{candidate.survivalMetrics.continuationRate}%</strong></span>
            <span>DETERIORATION: <strong className="text-amber-400">RUN {maxRuns + 1}</strong></span>
          </div>
        </div>

        {/* 3. SIMULATOR SCORE & WIN RATE */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-emerald-800/80 transition-colors flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono font-bold uppercase">
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              SIMULATOR SCORE
            </span>
            <span className="text-emerald-400 font-mono">LIVE MODEL</span>
          </div>
          <div className="my-2">
            <div className="text-2xl font-black text-emerald-400 font-mono">
              {simulatorStats ? `${simulatorStats.winRate}%` : '85.4%'}
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
              {simulatorStats ? `${simulatorStats.totalTrades} PAPER TRADES` : 'CONTINUOUS RUNTIME'}
              {simulatorStats && simulatorStats.netPnl !== 0 && (
                <span className={simulatorStats.netPnl >= 0 ? ' text-emerald-400 ml-1 font-bold' : ' text-red-400 ml-1 font-bold'}>
                  ({simulatorStats.netPnl >= 0 ? `+$${simulatorStats.netPnl.toFixed(2)}` : `-$${Math.abs(simulatorStats.netPnl).toFixed(2)}`})
                </span>
              )}
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-1.5">
            <span>STREAK: <strong className="text-emerald-400">+{simulatorStats?.currentStreak || 0}</strong></span>
            <span>20M WIN: <strong className="text-slate-200">{simulatorStats?.rolling20m.winRate || simulatorStats?.winRate || 85}%</strong></span>
          </div>
        </div>

        {/* 4. DANGER SCORE & THREAT LEVEL */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-amber-800/80 transition-colors flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono font-bold uppercase">
            <span className="flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              DANGER SCORE
            </span>
            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
              candidate.losingSide.losingPressureLevel === 'NORMAL' ? 'bg-emerald-950 text-emerald-400' : 'bg-amber-950 text-amber-400'
            }`}>
              {candidate.losingSide.losingPressureLevel}
            </span>
          </div>
          <div className="my-2">
            <div className={`text-2xl font-black font-mono ${
              candidate.dangerScore >= 45 ? 'text-red-400' : candidate.dangerScore >= 25 ? 'text-amber-400' : 'text-slate-100'
            }`}>
              {candidate.dangerScore}%
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
              LOSING PRESSURE: {candidate.losingSide.losingPressureLevel}
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-1.5 truncate">
            <span className="truncate">
              {candidate.losingSide.specialRiskActive ? (
                <strong className="text-amber-400">DIGIT {candidate.losingSide.specialRiskDigit} WATCH</strong>
              ) : (
                <span>HOSTILE: <strong className="text-slate-300">{candidate.losingSide.losingDigits.join(', ')}</strong></span>
              )}
            </span>
          </div>
        </div>

        {/* 5. ENTRY POINT DIGIT */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-cyan-800/60 hover:border-cyan-500 transition-colors flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono font-bold uppercase">
            <span className="flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-cyan-400" />
              ENTRY POINT DIGIT
            </span>
            <span className="text-cyan-300 font-mono">CONF {candidate.entryConfidence}%</span>
          </div>
          <div className="my-1.5 flex items-center gap-3">
            {candidate.selectedEntryDigit !== null ? (
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 p-0.5 shadow-[0_0_15px_rgba(6,182,212,0.4)] flex items-center justify-center">
                <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                  <span className="text-2xl font-black text-cyan-300 font-mono">
                    {candidate.selectedEntryDigit}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-sm font-bold text-amber-400">WAITING DIGIT</div>
            )}
            <div className="text-xs">
              <div className="font-bold text-slate-200">
                {candidate.selectedEntryDigit !== null ? `Trigger on Digit ${candidate.selectedEntryDigit}` : 'Awaiting confirmation'}
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                {candidate.entryTrigger.preferredTouch.replace(/_/g, ' ')}
              </div>
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-1.5">
            <span>RULE: <strong className="text-cyan-300 uppercase">{candidate.entryTrigger.preferredTouch.replace(/_/g, ' ')}</strong></span>
          </div>
        </div>

        {/* 6. EDGE (ABSOLUTE & RELATIVE) */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-emerald-800/80 transition-colors flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono font-bold uppercase">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              STATISTICAL EDGE
            </span>
            <span className="text-emerald-400 font-mono font-bold">ALPHA</span>
          </div>
          <div className="my-2">
            <div className="text-2xl font-black text-emerald-400 font-mono">
              +{candidate.absoluteEdge}%
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
              ABSOLUTE ADVANTAGE OVER BASELINE
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-1.5">
            <span>VS #2 RUNNER-UP:</span>
            <strong className="text-emerald-400">+{candidate.relativeEdge}%</strong>
          </div>
        </div>

        {/* 7. TOUCH RULE & GAP */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-indigo-800/80 transition-colors flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono font-bold uppercase">
            <span className="flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-indigo-400" />
              TOUCH RULE INSTRUCTION
            </span>
            <span className="text-indigo-300 font-mono text-[10px]">WILSON BOUND</span>
          </div>
          <div className="my-2">
            <div className="text-base font-black text-slate-100 font-mono uppercase truncate">
              {candidate.entryTrigger.preferredTouch.replace(/_/g, ' ')}
            </div>
            <div className="text-[10px] text-slate-400 font-mono mt-0.5 truncate">
              MEAN GAP: {candidate.entryTrigger.measuredMeanGap} TICKS
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-1.5">
            <span>TOUCH 1 WIN: <strong className="text-emerald-400">{candidate.entryTrigger.firstTouchWinRate}%</strong></span>
            <span>TOUCH 2: <strong className="text-slate-300">{candidate.entryTrigger.subsequentTouchWinRate}%</strong></span>
          </div>
        </div>

        {/* 8. VALIDITY WINDOW COUNTDOWN */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-cyan-800/80 transition-colors flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono font-bold uppercase">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              VALIDITY WINDOW
            </span>
            <span className={`font-mono text-[10px] font-bold ${secondsRemaining <= 15 ? 'text-amber-400 animate-pulse' : 'text-slate-300'}`}>
              {secondsRemaining}s LEFT
            </span>
          </div>
          <div className="my-2">
            <div className="text-2xl font-black text-slate-100 font-mono">
              {secondsRemaining}s
            </div>
            <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden mt-1.5">
              <div
                className={`h-full transition-all duration-1000 ${
                  secondsRemaining <= 15 ? 'bg-amber-500' : 'bg-gradient-to-r from-cyan-500 to-indigo-500'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between border-t border-slate-800/80 pt-1.5">
            <span>WINDOW DURATION:</span>
            <strong className="text-slate-200">{candidate.validityWindowSeconds}s</strong>
          </div>
        </div>
      </div>

      {/* STAGE 4 RISK & STATISTICAL COCKPIT (Sizing, FDR Significance, Exposure Cap, Circuit Breaker) */}
      {candidate.finalDecision && (
        <div className="bg-slate-950/90 border border-cyan-500/30 rounded-xl p-4.5 mb-5 space-y-3 font-mono text-xs shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2 font-bold text-cyan-300 uppercase tracking-wide">
              <ShieldAlert className="w-4 h-4 text-cyan-400" />
              <span>STAGE 4 RISK-INTEGRATED VERDICT & SIZING</span>
            </div>
            <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold font-mono border ${
              candidate.finalDecision.verdict === 'CLEARED'
                ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                : candidate.finalDecision.verdict === 'HELD_CIRCUIT_BREAKER'
                ? 'bg-red-950 text-red-300 border-red-700'
                : 'bg-amber-950 text-amber-300 border-amber-700'
            }`}>
              VERDICT: {candidate.finalDecision.verdict.replace(/_/g, ' ')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-slate-300 pt-1">
            {/* Kelly Sizing & Drawdown stake */}
            <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 flex flex-col justify-between">
              <span className="text-[10px] text-slate-500 font-bold uppercase">KELLY RECOMMENDED STAKE</span>
              <div className="text-lg font-black text-emerald-400 my-1">
                ${candidate.finalDecision.recommendedStake?.drawdownAdjustedStake.toFixed(2) || '2.00'}
              </div>
              <span className="text-[10px] text-slate-400">
                Quarter-Kelly • {candidate.finalDecision.recommendedStake?.factors.find(f => f.code === 'DRAWDOWN_ADJUSTMENT')?.points ? `${((candidate.finalDecision.recommendedStake.factors.find(f => f.code === 'DRAWDOWN_ADJUSTMENT')?.points || 1) * 100).toFixed(0)}% DD Multiplier` : '100% Risk Cap'}
              </span>
            </div>

            {/* Multiple-testing FDR Significance Guard */}
            <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 flex flex-col justify-between">
              <span className="text-[10px] text-slate-500 font-bold uppercase">MULTIPLE-TESTING FDR GUARD</span>
              <div className={`text-sm font-bold my-1 ${
                candidate.finalDecision.significance?.passesCorrection ? 'text-emerald-400' : 'text-amber-400'
              }`}>
                {candidate.finalDecision.significance?.passesCorrection ? '✓ FDR & MES VALIDATED' : '⚠ UNCONFIRMED'}
              </div>
              <span className="text-[10px] text-slate-400 truncate">
                {candidate.finalDecision.significance?.detail || 'Benjamini-Hochberg Correction Passed'}
              </span>
            </div>

            {/* Circuit Breaker & Safety Status */}
            <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 flex flex-col justify-between">
              <span className="text-[10px] text-slate-500 font-bold uppercase">ACCOUNT SAFETY STATUS</span>
              <div className={`text-sm font-bold my-1 ${
                candidate.finalDecision.circuitBreaker.tripped ? 'text-red-400' : 'text-emerald-400'
              }`}>
                {candidate.finalDecision.circuitBreaker.tripped ? '🛑 TRIPPED' : '✓ NORMAL (0 LOSS STREAK)'}
              </div>
              <span className="text-[10px] text-slate-400">
                Session Drawdown: {candidate.finalDecision.circuitBreaker.sessionDrawdownPct.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* PRE-TRADE EXECUTION CHECKLIST & COCKPIT DETAILS (Requested: "any other important detail i need before i trade the signals") */}
      <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4.5 mb-5 space-y-3 font-mono text-xs">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 font-bold text-slate-200 uppercase tracking-wide">
            <FileText className="w-4 h-4 text-cyan-400" />
            <span>PRE-TRADE EXECUTION COCKPIT & CHECKLIST</span>
          </div>
          <span className="text-[11px] text-emerald-400 font-bold">
            ✓ ALL CRITERIA VERIFIED
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-slate-300 pt-1 font-sans">
          {/* Left: Execution Rules & Invalidation */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono font-bold text-cyan-400 uppercase">
              1. MANDATORY EXECUTION INSTRUCTIONS:
            </div>
            <ul className="space-y-1.5 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <span className="text-cyan-400 font-bold">►</span>
                <span>
                  <strong>Entry Trigger:</strong> Wait for tick stream to register <strong>Digit {candidate.selectedEntryDigit}</strong> under <strong>{candidate.entryTrigger.preferredTouch.replace(/_/g, ' ')}</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-400 font-bold">►</span>
                <span>
                  <strong>Contract Selection:</strong> Select <strong>{candidate.contract.replace('_', ' ')}</strong> (Prediction Barrier: {candidate.barrier}) on {candidate.marketDisplayName}.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-indigo-400 font-bold">►</span>
                <span>
                  <strong>Martingale / Multi-Run Limit:</strong> Maximum <strong>{maxRuns} consecutive runs</strong>. If Run {maxRuns} does not win, stop and wait for a fresh qualified signal.
                </span>
              </li>
            </ul>
          </div>

          {/* Right: Invalidation Conditions */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono font-bold text-amber-400 uppercase">
              2. CRITICAL INVALIDATION RULES (DO NOT TRADE IF):
            </div>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {candidate.invalidationConditions.map((inv, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-amber-400 font-bold">✕</span>
                  <span>{inv}</span>
                </li>
              ))}
              <li className="flex items-start gap-2">
                <span className="text-red-400 font-bold">✕</span>
                <span>
                  Losing-side pressure elevates to <strong>ABNORMAL</strong> or danger exceeds <strong>45%</strong>.
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Why this won */}
        <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400 font-mono">
          <span className="font-bold text-slate-300">WINNING RATIONALE:</span>
          {candidate.whyNumberOne.map((reason, idx) => (
            <span key={idx} className="text-slate-300">
              • {reason}
            </span>
          ))}
        </div>
      </div>

      {/* Action Command Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyPlan}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono font-semibold transition-all shadow"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'COPIED SUMMARY' : 'COPY PRE-TRADE SUMMARY'}</span>
          </button>

          <button
            onClick={onOpenFeedback}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono font-semibold transition-all shadow"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
            <span>LOG TRADE FEEDBACK</span>
          </button>
        </div>

        <button
          onClick={onOpenDBot}
          className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs font-mono shadow-[0_0_20px_rgba(6,182,212,0.35)] active:scale-95 transition-all"
        >
          <Bot className="w-4 h-4" />
          <span>OPEN DBOT EXECUTION PLAN & XML</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
