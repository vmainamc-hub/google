import { useState, useEffect, useCallback, useRef } from 'react';
import { CanonicalDigitEngine } from '../lib/canonical-digits';
import { LosingSideIntelligenceEngine } from '../lib/losing-side';
import { simulatorManager } from '../lib/simulator';
import { runSentinelPipeline, PipelineCandidateInput } from '../lib/sentinel/pipeline';
import { SentinelCandidateReport } from '../lib/sentinel/types';
import { tradeFeedbackStore } from '../lib/sentinel/trade-feedback';
import { operatorLearning } from '../lib/sentinel/operator-learning';
import { observationLayer } from '../lib/sentinel/observation-layer';
import { SUPPORTED_MARKETS, CONTRACT_SPECS, EXCLUDED_MARKET_SYMBOLS } from '../lib/constants';
import { ContractType, Digit, MarketRegime } from '../types/sentinel';

export function useApexSentinel(
  engines: Map<string, CanonicalDigitEngine>,
  latencyMs: number = 0
) {
  const [rankedReports, setRankedReports] = useState<SentinelCandidateReport[]>([]);
  const [topCandidate, setTopCandidate] = useState<SentinelCandidateReport | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [lastScanEpoch, setLastScanEpoch] = useState<number>(Date.now());

  const enginesRef = useRef(engines);
  enginesRef.current = engines;

  const runScan = useCallback((isManual: boolean = false) => {
    setIsScanning(true);
    const contracts: ContractType[] = ['OVER_1', 'OVER_2', 'OVER_3', 'UNDER_8', 'UNDER_7', 'UNDER_6'];
    const inputs: PipelineCandidateInput[] = [];

    SUPPORTED_MARKETS.forEach(market => {
      if (EXCLUDED_MARKET_SYMBOLS.includes(market.symbol)) return;

      const engine = enginesRef.current.get(market.symbol);
      if (!engine) return;

      const canonicalState = engine.computeCanonicalState();
      const history = engine.getHistory();
      const simStats = simulatorManager.getOrCreateStats(market.symbol);

      contracts.forEach(contract => {
        const losingSide = LosingSideIntelligenceEngine.evaluateLosingSide(contract, canonicalState);
        
        inputs.push({
          market: market.symbol,
          contract,
          canonicalState,
          losingSide,
          history,
          regime: 'CALM',
          simulatorStats: simStats,
          latencyMs,
          recentConsecutiveLosses: simStats.currentStreak < 0 ? Math.abs(simStats.currentStreak) : 0,
        });
      });
    });

    if (inputs.length > 0) {
      const results = runSentinelPipeline(inputs, isManual);
      setRankedReports(results);
      if (results.length > 0) {
        const displayedKey = results[0]?.leaderLock?.displayedKey;
        const lockedCandidate = displayedKey
          ? (results.find(r => r.id === displayedKey) || results[0])
          : results[0];
        setTopCandidate(lockedCandidate);
      }
    }

    setLastScanEpoch(Date.now());
    setTimeout(() => {
      setIsScanning(false);
    }, 300);
  }, [latencyMs]);

  // Periodic 1-second background scan
  useEffect(() => {
    const timer = setInterval(() => {
      runScan();
    }, 1500);
    return () => clearInterval(timer);
  }, [runScan]);

  const recordFeedback = useCallback((
    market: string,
    contract: ContractType,
    entryDigit: Digit,
    isConfirmedTrade: boolean,
    result: 'WIN' | 'LOSS' | undefined,
    outcomeCategory: any,
    notes: string,
    score: number,
    touchClass: any,
    losingPressure: any
  ) => {
    tradeFeedbackStore.recordFeedback(
      market,
      contract,
      entryDigit,
      isConfirmedTrade,
      result,
      outcomeCategory,
      notes,
      score,
      touchClass,
      losingPressure
    );
    operatorLearning.evaluateCausalValidation();
  }, []);

  const registerHypothesis = useCallback((
    category: any,
    description: string,
    rankingMod: number,
    entryDigitMod: number
  ) => {
    operatorLearning.registerHypothesis(category, description, rankingMod, entryDigitMod);
  }, []);

  return {
    rankedReports,
    topCandidate,
    isScanning,
    lastScanEpoch,
    runScan,
    recordFeedback,
    registerHypothesis,
    observationLayer,
  };
}
