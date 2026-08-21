import React from 'react';
import { 
  PropositionObservationState, 
  MarketObservationState, 
  PropositionLifecycleStage 
} from '../lib/sentinel/observation-layer';
import { 
  Eye, 
  Shield, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Activity, 
  Layers, 
  Zap, 
  Lock, 
  Flame, 
  History,
  Compass
} from 'lucide-react';

interface ObservationWindowPanelProps {
  observationState?: PropositionObservationState | null;
  marketObservation?: MarketObservationState | null;
  marketSymbol?: string;
  contract?: string;
  compact?: boolean;
}

const STAGES: PropositionLifecycleStage[] = [
  'OBSERVING',
  'QUALIFYING',
  'CONFIRMED',
  'READY_FOR_ENTRY',
  'ACTIVE_LEADER',
];

export const ObservationWindowPanel: React.FC<ObservationWindowPanelProps> = ({
  observationState,
  marketObservation,
  marketSymbol,
  contract,
  compact = false,
}) => {
  if (!observationState) {
    return (
      <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-xs flex items-center gap-2 font-mono">
        <Eye className="w-4 h-4 text-cyan-400 animate-pulse" />
        <span>Initializing Stateful Observation Layer for {marketSymbol || 'Market'} {contract || ''}...</span>
      </div>
    );
  }

  const {
    currentStage,
    timeInCurrentStageMs,
    totalObservations,
    consecutiveQualifiedCount,
    requiredConfirmations,
    confirmationProgress,
    snapshots,
    analytics,
    transitions,
  } = observationState;

  // Format stage duration
  const secondsInStage = Math.floor(timeInCurrentStageMs / 1000);
  const minutesInStage = Math.floor(secondsInStage / 60);
  const durationDisplay = minutesInStage > 0 
    ? `${minutesInStage}m ${secondsInStage % 60}s` 
    : `${secondsInStage}s`;

  // Stage badge color helper
  const getStageBadgeColor = (stage: PropositionLifecycleStage) => {
    switch (stage) {
      case 'ACTIVE_LEADER':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-[0_0_10px_rgba(245,158,11,0.2)]';
      case 'READY_FOR_ENTRY':
        return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-[0_0_10px_rgba(6,182,212,0.2)]';
      case 'CONFIRMED':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case 'QUALIFYING':
        return 'bg-blue-500/20 text-blue-300 border-blue-500/40';
      case 'OBSERVING':
        return 'bg-slate-800 text-slate-300 border-slate-700';
      case 'DECAYING':
        return 'bg-orange-500/20 text-orange-400 border-orange-500/40';
      case 'STAND_DOWN':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      case 'INVALIDATED':
        return 'bg-red-950/80 text-red-400 border-red-800';
      default:
        return 'bg-slate-800 text-slate-400 border-slate-700';
    }
  };

  const getStageIcon = (stage: PropositionLifecycleStage) => {
    switch (stage) {
      case 'ACTIVE_LEADER':
        return <Flame className="w-3.5 h-3.5 text-amber-400" />;
      case 'READY_FOR_ENTRY':
        return <Zap className="w-3.5 h-3.5 text-cyan-400" />;
      case 'CONFIRMED':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />;
      case 'QUALIFYING':
        return <Activity className="w-3.5 h-3.5 text-blue-400" />;
      case 'STAND_DOWN':
      case 'INVALIDATED':
        return <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />;
      case 'DECAYING':
        return <Clock className="w-3.5 h-3.5 text-orange-400" />;
      default:
        return <Eye className="w-3.5 h-3.5 text-slate-400" />;
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2 text-xs font-mono">
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border ${getStageBadgeColor(currentStage)}`}>
          {getStageIcon(currentStage)}
          {currentStage.replace(/_/g, ' ')}
        </span>
        <span className="text-slate-400 text-[10px]">
          ({durationDisplay} • {consecutiveQualifiedCount}/{requiredConfirmations} confirms)
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Stage Overview Card */}
      <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-950 border border-cyan-800/80 flex items-center justify-center text-cyan-400">
              <Eye className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-bold text-slate-200 uppercase font-mono tracking-wider">
                  Stateful Observation Layer
                </h4>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 font-mono">
                  {snapshots.length} Snapshots in Window
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-mono">
                {observationState.market} • {observationState.contract} • Tracked for {totalObservations} ticks
              </p>
            </div>
          </div>

          {/* Current Stage Badge & Time */}
          <div className="flex items-center gap-2">
            <div className="text-right">
              <div className="text-[9px] text-slate-400 uppercase font-mono">Stage Duration</div>
              <div className="text-xs font-mono font-bold text-slate-200">{durationDisplay}</div>
            </div>
            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold font-mono border ${getStageBadgeColor(currentStage)}`}>
              {getStageIcon(currentStage)}
              {currentStage.replace(/_/g, ' ')}
            </span>
          </div>
        </div>

        {/* Lifecycle Stepper Progression */}
        <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span>Lifecycle Progression</span>
            <span>Confirmation: {confirmationProgress}% ({consecutiveQualifiedCount}/{requiredConfirmations} req ticks)</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {STAGES.map((st, idx) => {
              const isCurrent = currentStage === st;
              const isPassed = STAGES.indexOf(currentStage) > idx;
              const isSpecial = ['STAND_DOWN', 'INVALIDATED', 'DECAYING'].includes(currentStage);

              let boxClass = 'bg-slate-900 text-slate-400 border-slate-800';
              if (isCurrent) {
                boxClass = 'bg-cyan-500/20 text-cyan-300 border-cyan-400/80 font-bold shadow-[0_0_8px_rgba(6,182,212,0.3)]';
              } else if (isPassed && !isSpecial) {
                boxClass = 'bg-emerald-950/40 text-emerald-400 border-emerald-800/60';
              }

              return (
                <div
                  key={st}
                  className={`p-1.5 rounded-md border text-center text-[9px] font-mono transition-all flex flex-col items-center justify-center gap-0.5 ${boxClass}`}
                >
                  <span className="truncate">{st.replace(/_/g, ' ')}</span>
                  {isCurrent && (
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
                  )}
                </div>
              );
            })}
          </div>

          {/* Confirmation Progress Bar */}
          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800">
            <div 
              className={`h-full transition-all duration-300 ${
                confirmationProgress >= 100 
                  ? 'bg-emerald-400' 
                  : confirmationProgress >= 50 
                  ? 'bg-cyan-400' 
                  : 'bg-blue-400'
              }`}
              style={{ width: `${confirmationProgress}%` }}
            />
          </div>
        </div>

        {/* Observation Window Visual Timeline / Mini Sparkline */}
        <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span className="flex items-center gap-1">
              <Activity className="w-3 h-3 text-cyan-400" />
              Observation Window Timeline (Last {snapshots.length} Snapshots)
            </span>
            <span>Duration: ~{analytics.windowDurationSeconds}s</span>
          </div>

          <div className="flex items-end gap-1 h-12 bg-slate-900/90 rounded-lg p-1.5 border border-slate-800 overflow-x-auto">
            {snapshots.map((snap, idx) => {
              const heightPct = Math.max(15, Math.min(100, snap.score));
              let barColor = 'bg-slate-700';
              if (snap.stage === 'ACTIVE_LEADER') barColor = 'bg-amber-400';
              else if (snap.stage === 'READY_FOR_ENTRY') barColor = 'bg-cyan-400';
              else if (snap.stage === 'CONFIRMED') barColor = 'bg-emerald-400';
              else if (snap.stage === 'QUALIFYING') barColor = 'bg-blue-400';
              else if (snap.stage === 'STAND_DOWN' || snap.stage === 'INVALIDATED') barColor = 'bg-rose-500';
              else if (snap.stage === 'DECAYING') barColor = 'bg-orange-400';

              const isLatest = idx === snapshots.length - 1;

              return (
                <div
                  key={idx}
                  className="flex-1 min-w-[6px] max-w-[12px] h-full flex flex-col justify-end group relative cursor-pointer"
                  title={`Snapshot ${idx + 1}: Score ${snap.score} | Danger ${snap.dangerScore} | Stage: ${snap.stage} | Entry: ${snap.selectedEntryDigit ?? 'None'}`}
                >
                  <div
                    className={`w-full rounded-t-sm transition-all ${barColor} ${
                      isLatest ? 'animate-pulse ring-1 ring-white/60' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[8px] font-mono text-slate-400">
            <span>Oldest in window</span>
            <span>Latest Tick</span>
          </div>
        </div>

        {/* Analytics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800/80">
          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <div className="text-[9px] font-mono text-slate-400 uppercase">Mean / Range Score</div>
            <div className="text-sm font-mono font-bold text-slate-200">
              {analytics.meanScore} <span className="text-[10px] text-slate-400">({analytics.minScore}-{analytics.maxScore})</span>
            </div>
            <div className="flex items-center gap-1 text-[9px] font-mono text-slate-400 mt-0.5">
              {analytics.scoreTrend === 'RISING' ? (
                <TrendingUp className="w-3 h-3 text-emerald-400" />
              ) : analytics.scoreTrend === 'DECLINING' ? (
                <TrendingDown className="w-3 h-3 text-rose-400" />
              ) : (
                <Minus className="w-3 h-3 text-slate-400" />
              )}
              <span>Vel: {analytics.scoreVelocity > 0 ? `+${analytics.scoreVelocity}` : analytics.scoreVelocity} pts/10</span>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <div className="text-[9px] font-mono text-slate-400 uppercase">Edge Stability</div>
            <div className="text-sm font-mono font-bold text-emerald-400">
              {analytics.edgeStabilityScore}%
            </div>
            <div className="text-[9px] font-mono text-slate-400 mt-0.5">
              Score StdDev: ±{analytics.scoreVariance}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <div className="text-[9px] font-mono text-slate-400 uppercase">Mean Danger</div>
            <div className={`text-sm font-mono font-bold ${
              analytics.meanDanger > 45 ? 'text-rose-400' : 'text-slate-200'
            }`}>
              {analytics.meanDanger}/100
            </div>
            <div className="flex items-center gap-1 text-[9px] font-mono text-slate-400 mt-0.5">
              {analytics.dangerTrend === 'RISING' ? (
                <TrendingUp className="w-3 h-3 text-rose-400" />
              ) : analytics.dangerTrend === 'DECLINING' ? (
                <TrendingDown className="w-3 h-3 text-emerald-400" />
              ) : (
                <Minus className="w-3 h-3 text-slate-400" />
              )}
              <span>Trend: {analytics.dangerTrend}</span>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <div className="text-[9px] font-mono text-slate-400 uppercase">Qualification Rate</div>
            <div className="text-sm font-mono font-bold text-cyan-400">
              {analytics.qualificationRate}%
            </div>
            <div className="text-[9px] font-mono text-slate-400 mt-0.5">
              Entry Ready: {analytics.entryReadinessRate}%
            </div>
          </div>
        </div>

        {/* State Transition History Log */}
        {transitions.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
            <div className="text-[10px] font-mono font-bold text-slate-400 flex items-center gap-1.5">
              <History className="w-3 h-3 text-cyan-400" />
              Causal State Transition Log (Latest {Math.min(5, transitions.length)})
            </div>

            <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
              {transitions.slice(0, 5).map(tr => (
                <div
                  key={tr.id}
                  className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 flex items-start justify-between gap-2 text-[10px] font-mono"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">{tr.fromStage}</span>
                      <span className="text-cyan-400">→</span>
                      <span className={`font-bold ${
                        tr.toStage === 'ACTIVE_LEADER' ? 'text-amber-400' :
                        tr.toStage === 'READY_FOR_ENTRY' ? 'text-cyan-400' :
                        tr.toStage === 'CONFIRMED' ? 'text-emerald-400' :
                        tr.toStage === 'STAND_DOWN' || tr.toStage === 'INVALIDATED' ? 'text-rose-400' :
                        'text-slate-300'
                      }`}>
                        {tr.toStage}
                      </span>
                      <span className="text-[8px] px-1 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">
                        {tr.triggerCategory}
                      </span>
                    </div>
                    <p className="text-slate-400 text-[9px]">{tr.triggerReason}</p>
                  </div>

                  <div className="text-right text-[9px] text-slate-400 whitespace-nowrap">
                    Score: {tr.scoreAtTransition} | Danger: {tr.dangerAtTransition}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Market-Level Observation Context */}
        {marketObservation && (
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800/80 flex items-center justify-between text-[10px] font-mono">
            <div className="flex items-center gap-2">
              <Compass className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-300 font-bold">{marketObservation.displayName} Market State:</span>
              <span className={`px-1.5 py-0.5 rounded font-bold border ${
                marketObservation.marketStage === 'STABLE_ACTIVE' 
                  ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800' 
                  : marketObservation.marketStage === 'HOSTILE'
                  ? 'bg-rose-950/60 text-rose-400 border-rose-800'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}>
                {marketObservation.marketStage.replace(/_/g, ' ')}
              </span>
            </div>
            <div className="text-slate-400">
              {marketObservation.activePropositionsCount} Active Setup(s) • Market Danger: {marketObservation.averageMarketDanger}/100
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
