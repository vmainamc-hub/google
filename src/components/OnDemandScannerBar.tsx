import React, { useState, useEffect } from 'react';
import { OpportunityCandidate, MarketSimulatorStats } from '../types/sentinel';
import { 
  RefreshCw, 
  Sparkles, 
  Volume2, 
  VolumeX, 
  Zap, 
  Target, 
  Bot, 
  ShieldAlert, 
  TrendingUp, 
  Clock,
  Radio,
  CheckCircle2,
  AlertCircle,
  Layers,
  ArrowRight
} from 'lucide-react';

interface OnDemandScannerBarProps {
  bestOpportunity: OpportunityCandidate | null;
  candidates?: OpportunityCandidate[];
  onSelectCandidate?: (candidate: OpportunityCandidate) => void;
  simulatorStats: MarketSimulatorStats | null;
  onScanNow: (category?: 'ALL' | 'Volatility' | 'Volatility_1s' | 'Jump') => void;
  isScanning: boolean;
  onOpenDBot: () => void;
  marketCount: number;
}

export const OnDemandScannerBar: React.FC<OnDemandScannerBarProps> = ({
  bestOpportunity,
  candidates = [],
  onSelectCandidate,
  simulatorStats,
  onScanNow,
  isScanning,
  onOpenDBot,
  marketCount,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | 'Volatility_1s' | 'Jump' | 'Volatility'>('ALL');
  const [lastScannedTime, setLastScannedTime] = useState<string>(() => new Date().toLocaleTimeString());
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoScanInterval, setAutoScanInterval] = useState<'MANUAL' | '5S' | '10S' | '30S'>('MANUAL');

  // Filter candidates by selected category
  const categoryCandidates = candidates.filter(c => {
    if (selectedCategory === 'Volatility_1s') return c.market.startsWith('1HZ');
    if (selectedCategory === 'Jump') return c.market.startsWith('JD');
    if (selectedCategory === 'Volatility') return !c.market.startsWith('1HZ') && !c.market.startsWith('JD');
    return true;
  });

  // Effective displayed opportunity for the selected category
  const activeOpportunity = categoryCandidates.length > 0 ? categoryCandidates[0] : bestOpportunity;

  // Best of each category for the quick overview chips
  const bestVolatility = candidates.find(c => !c.market.startsWith('1HZ') && !c.market.startsWith('JD'));
  const best1s = candidates.find(c => c.market.startsWith('1HZ'));
  const bestJump = candidates.find(c => c.market.startsWith('JD'));

  // Auto-scan timer if enabled
  useEffect(() => {
    if (autoScanInterval === 'MANUAL') return;
    const ms = autoScanInterval === '5S' ? 5000 : autoScanInterval === '10S' ? 10000 : 30000;
    const timer = setInterval(() => {
      onScanNow(selectedCategory);
      setLastScannedTime(new Date().toLocaleTimeString());
    }, ms);
    return () => clearInterval(timer);
  }, [autoScanInterval, onScanNow, selectedCategory]);

  const handleManualScan = () => {
    onScanNow(selectedCategory);
    setLastScannedTime(new Date().toLocaleTimeString());
  };

  const handleCategorySelect = (cat: 'ALL' | 'Volatility_1s' | 'Jump' | 'Volatility') => {
    setSelectedCategory(cat);
    const matching = candidates.filter(c => {
      if (cat === 'Volatility_1s') return c.market.startsWith('1HZ');
      if (cat === 'Jump') return c.market.startsWith('JD');
      if (cat === 'Volatility') return !c.market.startsWith('1HZ') && !c.market.startsWith('JD');
      return true;
    });
    if (matching.length > 0 && onSelectCandidate) {
      onSelectCandidate(matching[0]);
    }
  };

  // Text-to-speech voice briefing
  const speakBestOpportunity = () => {
    if (!activeOpportunity) return;
    if (!('speechSynthesis' in window)) {
      alert('Speech synthesis is not supported in your browser.');
      return;
    }

    window.speechSynthesis.cancel();
    const maxRuns = activeOpportunity.survivalMetrics?.deteriorationPoint || 3;
    const text = `Best opportunity found: ${activeOpportunity.marketDisplayName} on ${activeOpportunity.contract.replace('_', ' ')}. Score ${activeOpportunity.opportunityScore} out of 100. Recommended entry on digit ${activeOpportunity.selectedEntryDigit} on ${activeOpportunity.entryTrigger.preferredTouch.replace(/_/g, ' ')}. DBot survival is up to ${maxRuns} runs. Danger score is ${activeOpportunity.dangerScore} percent.`;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="w-full bg-gradient-to-r from-slate-900 via-slate-900/90 to-slate-950 border-2 border-cyan-500/60 rounded-2xl p-4 lg:p-5 shadow-[0_0_30px_rgba(6,182,212,0.25)] space-y-4">
      {/* Top Controls Row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 p-0.5 shadow-lg flex items-center justify-center">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center text-cyan-400">
              <Radio className="w-5 h-5 animate-pulse" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-black text-slate-100 uppercase tracking-wide">
                Universal Cross-Market Scanner
              </h3>
              <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 text-[10px] font-mono font-bold">
                90 SETUPS LIVE
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Continuously evaluating 15 Deriv markets (5 Volatility, 5 1s, 5 Jump) • {lastScannedTime}
            </p>
          </div>
        </div>

        {/* Scan Button & Auto-Interval Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Auto Scan Mode Selector */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-mono">
            <span className="text-[10px] text-slate-500 font-bold px-2 hidden sm:inline">AUTO:</span>
            <button
              onClick={() => setAutoScanInterval('MANUAL')}
              className={`px-2 py-1 rounded-lg transition-colors ${autoScanInterval === 'MANUAL' ? 'bg-slate-800 text-slate-100 font-bold' : 'text-slate-500 hover:text-slate-300'}`}
            >
              OFF
            </button>
            <button
              onClick={() => setAutoScanInterval('5S')}
              className={`px-2 py-1 rounded-lg transition-colors ${autoScanInterval === '5S' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
            >
              5s
            </button>
            <button
              onClick={() => setAutoScanInterval('10S')}
              className={`px-2 py-1 rounded-lg transition-colors ${autoScanInterval === '10S' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
            >
              10s
            </button>
          </div>

          {/* Voice Speech Briefing */}
          <button
            onClick={speakBestOpportunity}
            disabled={!activeOpportunity}
            title="Read best opportunity signal aloud"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border font-mono text-xs font-bold transition-all ${
              isSpeaking
                ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.6)] animate-pulse'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:text-cyan-300 hover:border-cyan-800'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span className="hidden sm:inline">{isSpeaking ? 'SPEAKING...' : 'VOICE BRIEF'}</span>
          </button>

          {/* Big Prominent Scan Now Button */}
          <button
            onClick={handleManualScan}
            disabled={isScanning}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-slate-950 font-black text-xs font-mono shadow-[0_0_20px_rgba(6,182,212,0.5)] active:scale-95 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-slate-950 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'SCANNING 15 MARKETS...' : `🎯 SCAN ${selectedCategory === 'ALL' ? 'ALL MARKETS' : selectedCategory.toUpperCase()}`}</span>
          </button>
        </div>
      </div>

      {/* Target Category Selector Tabs */}
      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
        <span className="text-[11px] font-mono text-slate-400 font-bold uppercase mr-1">SCAN FOCUS:</span>
        <button
          onClick={() => handleCategorySelect('ALL')}
          className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-1.5 border ${
            selectedCategory === 'ALL'
              ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.4)]'
              : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <span>ALL 15 MARKETS (90)</span>
        </button>

        <button
          onClick={() => handleCategorySelect('Volatility_1s')}
          className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-1.5 border ${
            selectedCategory === 'Volatility_1s'
              ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
              : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>1-SEC VOLATILITY (30)</span>
          <span className="text-[10px] opacity-80">10, 25, 50, 75, 100 1s</span>
        </button>

        <button
          onClick={() => handleCategorySelect('Jump')}
          className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-1.5 border ${
            selectedCategory === 'Jump'
              ? 'bg-indigo-500 text-slate-950 border-indigo-300 shadow-[0_0_12px_rgba(99,102,241,0.4)]'
              : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
          <span>JUMP INDICES (30)</span>
          <span className="text-[10px] opacity-80">JD 10, 25, 50, 75, 100</span>
        </button>

        <button
          onClick={() => handleCategorySelect('Volatility')}
          className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-1.5 border ${
            selectedCategory === 'Volatility'
              ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.4)]'
              : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span>PLAIN VOLATILITY (30)</span>
          <span className="text-[10px] opacity-80">10, 25, 50, 75, 100</span>
        </button>
      </div>

      {/* Category Leader Quick Chips */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-mono">
        {/* Best 1s Volatility */}
        {best1s && (
          <div
            onClick={() => onSelectCandidate && onSelectCandidate(best1s)}
            className={`p-2.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
              activeOpportunity?.id === best1s.id
                ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200'
                : 'bg-slate-950/80 border-slate-800 hover:border-emerald-700/60 text-slate-300'
            }`}
          >
            <div>
              <div className="text-[10px] text-emerald-400 font-bold uppercase">⚡ TOP 1-SEC VOLATILITY</div>
              <div className="font-bold text-slate-100 truncate">{best1s.marketDisplayName}</div>
              <div className="text-[10px] text-slate-400">{best1s.contract.replace('_', ' ')} • Digit {best1s.selectedEntryDigit}</div>
            </div>
            <div className="text-right">
              <div className="text-sm font-black text-emerald-300">{best1s.opportunityScore}</div>
              <div className="text-[10px] text-emerald-400 font-bold">+{best1s.absoluteEdge}%</div>
            </div>
          </div>
        )}

        {/* Best Jump Index */}
        {bestJump && (
          <div
            onClick={() => onSelectCandidate && onSelectCandidate(bestJump)}
            className={`p-2.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
              activeOpportunity?.id === bestJump.id
                ? 'bg-indigo-950/70 border-indigo-500 text-indigo-200'
                : 'bg-slate-950/80 border-slate-800 hover:border-indigo-700/60 text-slate-300'
            }`}
          >
            <div>
              <div className="text-[10px] text-indigo-400 font-bold uppercase">🚀 TOP JUMP INDEX</div>
              <div className="font-bold text-slate-100 truncate">{bestJump.marketDisplayName}</div>
              <div className="text-[10px] text-slate-400">{bestJump.contract.replace('_', ' ')} • Digit {bestJump.selectedEntryDigit}</div>
            </div>
            <div className="text-right">
              <div className="text-sm font-black text-indigo-300">{bestJump.opportunityScore}</div>
              <div className="text-[10px] text-indigo-400 font-bold">+{bestJump.absoluteEdge}%</div>
            </div>
          </div>
        )}

        {/* Best Plain Volatility */}
        {bestVolatility && (
          <div
            onClick={() => onSelectCandidate && onSelectCandidate(bestVolatility)}
            className={`p-2.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
              activeOpportunity?.id === bestVolatility.id
                ? 'bg-amber-950/70 border-amber-500 text-amber-200'
                : 'bg-slate-950/80 border-slate-800 hover:border-amber-700/60 text-slate-300'
            }`}
          >
            <div>
              <div className="text-[10px] text-amber-400 font-bold uppercase">📊 TOP PLAIN VOLATILITY</div>
              <div className="font-bold text-slate-100 truncate">{bestVolatility.marketDisplayName}</div>
              <div className="text-[10px] text-slate-400">{bestVolatility.contract.replace('_', ' ')} • Digit {bestVolatility.selectedEntryDigit}</div>
            </div>
            <div className="text-right">
              <div className="text-sm font-black text-amber-300">{bestVolatility.opportunityScore}</div>
              <div className="text-[10px] text-amber-400 font-bold">+{bestVolatility.absoluteEdge}%</div>
            </div>
          </div>
        )}
      </div>

      {/* Instant Signal Readout Card */}
      {activeOpportunity ? (
        <div className="p-3.5 rounded-xl bg-slate-950 border border-cyan-800/80 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono">
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">BEST MARKET</span>
            <div className="font-black text-slate-100 text-sm truncate mt-0.5">
              {activeOpportunity.marketDisplayName}
            </div>
            <div className="text-[10px] text-cyan-400 font-bold">{activeOpportunity.market}</div>
          </div>

          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">CONTRACT</span>
            <div className="font-black text-emerald-400 text-sm mt-0.5">
              {activeOpportunity.contract.replace('_', ' ')}
            </div>
            <div className="text-[10px] text-slate-400">Barrier: {activeOpportunity.barrier}</div>
          </div>

          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">ENTRY DIGIT</span>
            <div className="font-black text-cyan-300 text-sm mt-0.5 flex items-center gap-1">
              <Target className="w-3.5 h-3.5 text-cyan-400" />
              Digit {activeOpportunity.selectedEntryDigit !== null ? activeOpportunity.selectedEntryDigit : 'Wait'}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {activeOpportunity.entryTrigger.preferredTouch === 'NO_MEASURED_DIFFERENCE'
                ? 'STANDARD TOUCH'
                : activeOpportunity.entryTrigger.preferredTouch === 'INSUFFICIENT_HISTORY'
                ? 'STANDARD TOUCH'
                : activeOpportunity.entryTrigger.preferredTouch.replace(/_/g, ' ')}
            </div>
          </div>

          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">SCORE & EDGE</span>
            <div className="font-black text-slate-100 text-sm mt-0.5">
              {activeOpportunity.opportunityScore} <span className="text-emerald-400 text-xs">(+{activeOpportunity.absoluteEdge}%)</span>
            </div>
            <div className="text-[10px] text-slate-400">Relative +{activeOpportunity.relativeEdge}% vs #2</div>
          </div>

          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">DBOT SURVIVAL</span>
            <div className="font-black text-indigo-300 text-sm mt-0.5 flex items-center gap-1">
              <Bot className="w-3.5 h-3.5 text-indigo-400" />
              {activeOpportunity.survivalMetrics.deteriorationPoint || 3} Runs Max
            </div>
            <div className="text-[10px] text-slate-400">Run 1: {activeOpportunity.survivalMetrics.run1WinRate}%</div>
          </div>

          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">DANGER / STATUS</span>
            <div className={`font-black text-sm mt-0.5 ${
              activeOpportunity.dangerScore >= 45 ? 'text-red-400' : 'text-emerald-400'
            }`}>
              {activeOpportunity.dangerScore}% Danger
            </div>
            <div className="text-[10px] text-cyan-300 font-bold uppercase">
              {activeOpportunity.entryTrigger.triggerState.replace(/_/g, ' ')}
            </div>
          </div>
        </div>
      ) : (
        <div className="py-4 text-center text-slate-500 font-mono text-xs">
          Click "SCAN BEST OPPORTUNITY NOW" to evaluate all markets and identify the highest-probability entry setup.
        </div>
      )}
    </div>
  );
};
