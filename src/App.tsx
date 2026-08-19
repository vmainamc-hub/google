/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  CanonicalDigitState, 
  OpportunityCandidate, 
  TickRecord, 
  MarketSimulatorStats,
  OperatorFeedback,
  LearnedHypothesis,
  Digit
} from './types/sentinel';
import { SUPPORTED_MARKETS, EXCLUDED_MARKET_SYMBOLS } from './lib/constants';
import { derivClient } from './lib/deriv-ws';
import { CanonicalDigitEngine } from './lib/canonical-digits';
import { decisionFusionEngine } from './lib/decision-fusion';
import { simulatorManager } from './lib/simulator';
import { alertEngine } from './lib/alerts';
import { operatorLearningEngine } from './lib/operator-learning';
import { CircuitBreakerEngine } from './lib/risk/circuit-breaker';

// Components
import { Header } from './components/Header';
import { OnDemandScannerBar } from './components/OnDemandScannerBar';
import { BestOpportunityHero } from './components/BestOpportunityHero';
import { SentinelEdgePanel } from './components/SentinelEdgePanel';
import { WhatSentinelLearned } from './components/WhatSentinelLearned';
import { DigitDistributionPanel } from './components/DigitDistributionPanel';
import { LosingSidePanel } from './components/LosingSidePanel';
import { EntryTriggerSurvivalPanel } from './components/EntryTriggerSurvivalPanel';
import { OpportunityMatrix } from './components/OpportunityMatrix';
import { ScannerTable } from './components/ScannerTable';
import { SimulatorCommandCenter } from './components/SimulatorCommandCenter';
import { LearningDashboard } from './components/LearningDashboard';
import { DBotHandoffModal } from './components/DBotHandoffModal';
import { OperatorFeedbackModal } from './components/OperatorFeedbackModal';
import { SettingsModal } from './components/SettingsModal';
import { MarketDetailModal } from './components/MarketDetailModal';
import { useApexSentinel } from './hooks/useApexSentinel';

export default function App() {
  const [connectionState, setConnectionState] = useState<'CONNECTED' | 'CONNECTING' | 'DISCONNECTED' | 'FALLBACK_STREAMING'>('DISCONNECTED');
  const [ticksPerSec, setTicksPerSec] = useState<number>(0);
  const [globalDanger, setGlobalDanger] = useState<number>(24);
  const [activeTab, setActiveTab] = useState<'terminal' | 'scanner' | 'simulator' | 'learning'>('terminal');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isSoundEnabled, setIsSoundEnabled] = useState<boolean>(true);

  // Engines Map (per symbol)
  const enginesRef = useRef<Map<string, CanonicalDigitEngine>>(new Map());
  
  // Sentinel Pipeline Hook
  const {
    rankedReports: sentinelRankedReports,
    topCandidate: topSentinelCandidate,
    runScan: runSentinelScan,
  } = useApexSentinel(enginesRef.current, derivClient.getLatency());

  // State candidates
  const [bestOpportunity, setBestOpportunity] = useState<OpportunityCandidate | null>(null);
  const [rankedCandidates, setRankedCandidates] = useState<OpportunityCandidate[]>([]);
  const rankedCandidatesRef = useRef<OpportunityCandidate[]>([]);
  const globalDangerRef = useRef<number>(24);
  const [simulatorStatsList, setSimulatorStatsList] = useState<MarketSimulatorStats[]>([]);
  const [feedbacks, setFeedbacks] = useState<OperatorFeedback[]>([]);
  const [hypotheses, setHypotheses] = useState<LearnedHypothesis[]>([]);

  // Find matching Sentinel report for current selected opportunity
  const selectedSentinelReport = (bestOpportunity
    ? sentinelRankedReports.find(r => r.market === bestOpportunity.market && r.contract === bestOpportunity.contract)
    : null) || topSentinelCandidate || sentinelRankedReports[0] || null;

  // Modals
  const [isDBotModalOpen, setIsDBotModalOpen] = useState(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [inspectedSymbol, setInspectedSymbol] = useState<string | null>(null);
  const [dbotCandidate, setDbotCandidate] = useState<OpportunityCandidate | null>(null);

  // Update refs when state changes
  useEffect(() => {
    rankedCandidatesRef.current = rankedCandidates;
  }, [rankedCandidates]);

  useEffect(() => {
    globalDangerRef.current = globalDanger;
  }, [globalDanger]);

  // Run scoring across all market engines
  const evaluateAllMarkets = useCallback((forceFresh: boolean = false): { bestOpportunity: OpportunityCandidate | null; rankedCandidates: OpportunityCandidate[] } => {
    const marketStates = new Map<string, { canonical: CanonicalDigitState; history: TickRecord[] }>();

    enginesRef.current.forEach((engine, symbol) => {
      const canonical = engine.computeCanonicalState();
      const history = engine.getHistory();
      if (history.length >= 10) {
        marketStates.set(symbol, { canonical, history });
      }
    });

    if (marketStates.size > 0) {
      // Evaluate Circuit Breaker State from feedback and simulation stats
      const feedbacks = operatorLearningEngine.getFeedbacks();
      const simStats = simulatorManager.getAllStats();
      const totalNetPnl = simStats.reduce((acc, s) => acc + s.netPnl, 0);

      const breakerState = CircuitBreakerEngine.evaluate(
        feedbacks,
        totalNetPnl,
        1000,
        globalDangerRef.current,
        decisionFusionEngine.getCircuitBreaker().cooldownUntil
      );
      decisionFusionEngine.updateCircuitBreaker(breakerState);

      const result = decisionFusionEngine.scoreAllCandidates(marketStates, [], forceFresh);
      if (result.bestOpportunity) {
        setBestOpportunity(result.bestOpportunity);
        // Check audio alert for #1
        alertEngine.shouldTriggerAlert(result.bestOpportunity);
      }
      setRankedCandidates(result.rankedCandidates);

      // Compute average danger across top 5
      if (result.rankedCandidates.length > 0) {
        const topDanger = result.rankedCandidates.slice(0, 5).reduce((a, b) => a + b.dangerScore, 0) / Math.min(5, result.rankedCandidates.length);
        setGlobalDanger(Math.round(topDanger));
      }

      return { bestOpportunity: result.bestOpportunity, rankedCandidates: result.rankedCandidates };
    }

    return { bestOpportunity: null, rankedCandidates: [] };
  }, []);

  // Initialize Engines for all 15 supported markets and seed baseline ticks
  useEffect(() => {
    const nowEpoch = Math.floor(Date.now() / 1000);

    SUPPORTED_MARKETS.forEach(m => {
      if (!EXCLUDED_MARKET_SYMBOLS.includes(m.symbol)) {
        const engine = new CanonicalDigitEngine(m.symbol, 1000);
        const pipSize = m.pipSize || 2;
        const multiplier = Math.pow(10, pipSize);
        
        let startPrice = 1000.0;
        if (m.symbol.includes('10')) startPrice = 4500.25;
        else if (m.symbol.includes('25')) startPrice = 1250.75;
        else if (m.symbol.includes('50')) startPrice = 850.40;
        else if (m.symbol.includes('75')) startPrice = 3200.60;
        else if (m.symbol.includes('100')) startPrice = 9800.80;

        let baseInt = Math.floor(startPrice * multiplier);

        // Seed 200 ticks with clean, uniform stochastic digits across all 15 markets
        for (let i = 200; i >= 0; i--) {
          const digit = (Math.floor(Math.random() * 10)) as Digit;
          const step = Math.floor((Math.random() - 0.5) * 8);
          baseInt += step;
          baseInt = Math.floor(baseInt / 10) * 10 + digit;

          const quoteStr = (baseInt / multiplier).toFixed(pipSize);
          const quote = parseFloat(quoteStr);

          engine.addTick({
            epoch: nowEpoch - i,
            quote,
            digit,
            symbol: m.symbol,
          });
        }

        enginesRef.current.set(m.symbol, engine);
      }
    });

    evaluateAllMarkets();

    setFeedbacks(operatorLearningEngine.getFeedbacks());
    setHypotheses(operatorLearningEngine.getHypotheses());
    setSimulatorStatsList(simulatorManager.getAllStats());

    // Initial evaluation of all 90 setups
    evaluateAllMarkets();
  }, [evaluateAllMarkets]);

  // Connect to Deriv WebSocket on Mount (Never re-triggers on candidate updates)
  useEffect(() => {
    const unsubscribeState = derivClient.subscribeConnectionState((state) => {
      setConnectionState(state);
    });

    let throttleTimer: any = null;

    const unsubscribeTicks = derivClient.subscribeTicks((tick) => {
      const engine = enginesRef.current.get(tick.symbol);
      if (engine) {
        engine.addTick(tick);

        // Feed tick into per-market isolated simulator
        const currentCandidate = rankedCandidatesRef.current.find(c => c.market === tick.symbol);
        simulatorManager.onTick(
          tick.symbol,
          tick.digit,
          tick.epoch,
          currentCandidate?.contract,
          currentCandidate?.entryTrigger.triggerState,
          currentCandidate?.entryTrigger.preferredTouch,
          currentCandidate?.opportunityScore,
          currentCandidate?.losingSide.losingPressureLevel
        );

        // Throttled UI refresh every 800ms
        if (!throttleTimer) {
          throttleTimer = setTimeout(() => {
            evaluateAllMarkets();
            setSimulatorStatsList(simulatorManager.getAllStats());
            setTicksPerSec(derivClient.getTicksPerSecond());
            throttleTimer = null;
          }, 800);
        }
      }
    });

    derivClient.connect();

    return () => {
      unsubscribeState();
      unsubscribeTicks();
      derivClient.disconnect();
      if (throttleTimer) clearTimeout(throttleTimer);
    };
  }, [evaluateAllMarkets]);

  // Scan Now Trigger with optional category filter
  const handleScanNow = (category?: 'ALL' | 'Volatility' | 'Volatility_1s' | 'Jump') => {
    setIsScanning(true);
    const { bestOpportunity: freshBest, rankedCandidates: freshRanked } = evaluateAllMarkets(true);
    setSimulatorStatsList(simulatorManager.getAllStats());

    if (category && category !== 'ALL') {
      const matching = freshRanked.filter(c => {
        if (category === 'Volatility_1s') return c.market.startsWith('1HZ');
        if (category === 'Jump') return c.market.startsWith('JD');
        if (category === 'Volatility') return !c.market.startsWith('1HZ') && !c.market.startsWith('JD');
        return true;
      });
      if (matching.length > 0) {
        decisionFusionEngine.lockLeader(matching[0].id, Date.now());
        setBestOpportunity(matching[0]);
      }
    } else if (freshBest) {
      decisionFusionEngine.lockLeader(freshBest.id, Date.now());
      setBestOpportunity(freshBest);
    }

    setTimeout(() => {
      setIsScanning(false);
    }, 400);
  };

  const handleToggleSound = () => {
    const next = !isSoundEnabled;
    setIsSoundEnabled(next);
    alertEngine.setSoundEnabled(next);
  };

  const handleOpenDBot = (targetCandidate?: OpportunityCandidate) => {
    setDbotCandidate(targetCandidate || bestOpportunity);
    setIsDBotModalOpen(true);
  };

  const handleRefreshFeedback = () => {
    setFeedbacks(operatorLearningEngine.getFeedbacks());
    setHypotheses(operatorLearningEngine.getHypotheses());
  };

  const inspectedEngine = inspectedSymbol ? enginesRef.current.get(inspectedSymbol) : null;
  const inspectedCanonical = inspectedEngine ? inspectedEngine.computeCanonicalState() : null;
  const inspectedHistory = inspectedEngine ? inspectedEngine.getHistory() : [];
  const inspectedSimulator = inspectedSymbol ? simulatorManager.getOrCreateStats(inspectedSymbol) : null;
  const inspectedMeta = SUPPORTED_MARKETS.find(m => m.symbol === inspectedSymbol);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-slate-950">
      {/* Header */}
      <Header
        connectionState={connectionState}
        ticksPerSec={ticksPerSec}
        marketCount={SUPPORTED_MARKETS.length}
        globalDanger={globalDanger}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onScanNow={handleScanNow}
        isScanning={isScanning}
        isSoundEnabled={isSoundEnabled}
        onToggleSound={handleToggleSound}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        onOpenDBot={() => handleOpenDBot()}
        onReconnectWS={() => derivClient.reconnect()}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-6 space-y-6">
        {/* VIEW 1: TERMINAL DASHBOARD */}
        {activeTab === 'terminal' && (
          <div className="space-y-6">
            {/* On-Demand Scanner Control Bar with Audio Briefing */}
            <OnDemandScannerBar
              bestOpportunity={bestOpportunity}
              candidates={rankedCandidates}
              onSelectCandidate={(cand) => {
                decisionFusionEngine.lockLeader(cand.id, Date.now());
                setBestOpportunity(cand);
              }}
              simulatorStats={bestOpportunity ? simulatorManager.getOrCreateStats(bestOpportunity.market) : null}
              onScanNow={handleScanNow}
              isScanning={isScanning}
              onOpenDBot={() => handleOpenDBot(bestOpportunity || undefined)}
              marketCount={SUPPORTED_MARKETS.length}
            />

            {/* Primary Hero Opportunity Card & Pre-Trade Cockpit */}
            <BestOpportunityHero
              candidate={bestOpportunity}
              candidates={rankedCandidates.slice(0, 5)}
              allCandidates={rankedCandidates}
              onSelectCandidate={(cand) => {
                decisionFusionEngine.lockLeader(cand.id, Date.now());
                setBestOpportunity(cand);
              }}
              simulatorStats={bestOpportunity ? simulatorManager.getOrCreateStats(bestOpportunity.market) : null}
              onOpenDBot={() => handleOpenDBot(bestOpportunity || undefined)}
              onOpenFeedback={() => setIsFeedbackModalOpen(true)}
              onInspectMarket={(sym) => setInspectedSymbol(sym)}
            />

            {/* STAGE 1-3 SENTINEL ENGINE VERDICT & EVIDENCE DEEP DIVE */}
            <SentinelEdgePanel
              candidate={selectedSentinelReport}
              onOpenDBot={() => handleOpenDBot(bestOpportunity || undefined)}
              onInspectMarket={(sym) => setInspectedSymbol(sym)}
            />

            {/* Canonical 1,000-Tick Digit Distribution */}
            {bestOpportunity && (
              <DigitDistributionPanel
                canonicalState={bestOpportunity.canonicalState}
                selectedContract={bestOpportunity.contract}
              />
            )}

            {/* Complete 15-Market x 6-Contract Live Opportunity Matrix (90 Setups) */}
            <OpportunityMatrix
              candidates={rankedCandidates}
              onSelectCandidate={(cand) => setBestOpportunity(cand)}
              selectedCandidateId={bestOpportunity?.id}
            />

            {/* Generalized Losing-Side Intelligence Panel */}
            {bestOpportunity && (
              <LosingSidePanel assessment={bestOpportunity.losingSide} />
            )}

            {/* Touch-Aware Entry Trigger & Execution Survival */}
            {bestOpportunity && (
              <EntryTriggerSurvivalPanel
                entryTrigger={bestOpportunity.entryTrigger}
                survivalMetrics={bestOpportunity.survivalMetrics}
                entryDigit={bestOpportunity.selectedEntryDigit}
              />
            )}

            {/* Quick Top 5 Leaderboard Preview */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">
                  Ranked Opportunities Preview (Top 5)
                </h3>
                <button
                  onClick={() => setActiveTab('scanner')}
                  className="text-xs font-mono text-cyan-400 hover:text-cyan-300 underline"
                >
                  View Full Cross-Market Leaderboard →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {rankedCandidates.slice(0, 5).map((cand, idx) => {
                  const isTop = idx === 0;
                  return (
                    <div
                      key={cand.id}
                      onClick={() => setBestOpportunity(cand)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all ${
                        cand.id === bestOpportunity?.id
                          ? 'bg-slate-900 border-cyan-500/80 shadow-[0_0_15px_rgba(6,182,212,0.2)]'
                          : 'bg-slate-900/60 border-slate-800 hover:bg-slate-850 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-[10px] font-mono font-bold ${isTop ? 'text-cyan-400 font-black' : 'text-slate-500'}`}>
                          #{idx + 1}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-slate-300">
                          SCORE {cand.opportunityScore}
                        </span>
                      </div>
                      <div className="font-bold text-slate-200 text-xs truncate">
                        {cand.marketDisplayName}
                      </div>
                      <div className="text-[11px] font-mono text-cyan-300 mt-0.5">
                        {cand.contract.replace('_', ' ')}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 mt-1 flex items-center justify-between border-t border-slate-800/80 pt-1">
                        <span>EDGE +{cand.absoluteEdge}%</span>
                        <span>{cand.selectedEntryDigit !== null ? `Digit ${cand.selectedEntryDigit}` : 'Wait'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: FULL CROSS-MARKET SCANNER */}
        {activeTab === 'scanner' && (
          <ScannerTable
            candidates={rankedCandidates}
            onSelectCandidate={(cand) => {
              setBestOpportunity(cand);
              setActiveTab('terminal');
            }}
            onOpenDBotForCandidate={(cand) => handleOpenDBot(cand)}
          />
        )}

        {/* VIEW 3: PER-MARKET VIRTUAL SIMULATOR */}
        {activeTab === 'simulator' && (
          <SimulatorCommandCenter
            statsList={simulatorStatsList}
            onSelectMarket={(sym) => setInspectedSymbol(sym)}
          />
        )}

        {/* VIEW 4: OPERATOR LEARNING DASHBOARD */}
        {activeTab === 'learning' && (
          <div className="space-y-6">
            <WhatSentinelLearned />
            <LearningDashboard
              feedbacks={feedbacks}
              hypotheses={hypotheses}
            />
          </div>
        )}
      </main>

      {/* MODALS */}
      {isDBotModalOpen && (
        <DBotHandoffModal
          candidate={dbotCandidate || bestOpportunity}
          onClose={() => setIsDBotModalOpen(false)}
        />
      )}

      {isFeedbackModalOpen && (
        <OperatorFeedbackModal
          candidate={bestOpportunity}
          onClose={() => setIsFeedbackModalOpen(false)}
          onFeedbackSaved={handleRefreshFeedback}
        />
      )}

      {isSettingsModalOpen && (
        <SettingsModal
          onClose={() => setIsSettingsModalOpen(false)}
          isSoundEnabled={isSoundEnabled}
          onToggleSound={handleToggleSound}
        />
      )}

      {inspectedSymbol && inspectedCanonical && (
        <MarketDetailModal
          symbol={inspectedSymbol}
          marketDisplayName={inspectedMeta?.displayName || inspectedSymbol}
          canonicalState={inspectedCanonical}
          history={inspectedHistory}
          simulatorStats={inspectedSimulator}
          onClose={() => setInspectedSymbol(null)}
        />
      )}
    </div>
  );
}
