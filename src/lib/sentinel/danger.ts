import { ContractType, CanonicalDigitState, MarketRegime, LosingSideAssessment } from '../../types/sentinel';
import { DangerReport, DangerComponent, DangerSeverity } from './types';

/**
 * STAGE 2a — Danger Composition Engine (danger.ts)
 * Question: What is actively dangerous right now, and by how much?
 * 
 * Produces a labelled list of danger components with severity and point values.
 * Distinguishes auto-block components from ordinary severe ones.
 */
export function composeDanger(
  market: string,
  contract: ContractType,
  canonicalState: CanonicalDigitState,
  losingSide: LosingSideAssessment,
  regime: MarketRegime,
  recentConsecutiveLosses: number = 0,
  latencyMs: number = 0
): DangerReport {
  const components: DangerComponent[] = [];
  const isOver = contract.startsWith('OVER');
  const barrier = parseInt(contract.split('_')[1], 10);

  // 1. Losing Side Cluster / Hostility
  if (losingSide.aggregateLosingScore >= 65) {
    const isAuto = losingSide.aggregateLosingScore >= 85;
    components.push({
      code: 'LOSING_CLUSTER_SURGE',
      label: 'Losing Side Cluster Surge',
      severity: isAuto ? 'AUTO_BLOCK' : 'SEVERE',
      points: isAuto ? 35 : 22,
      isAutoBlock: isAuto,
      measuredValue: `${losingSide.aggregateLosingScore}/100`,
      detail: `Losing digits are heavily clustered with aggregate threat score of ${losingSide.aggregateLosingScore}/100.`,
    });
  } else if (losingSide.aggregateLosingScore >= 45) {
    components.push({
      code: 'LOSING_PRESSURE_ELEVATED',
      label: 'Elevated Losing Pressure',
      severity: 'MODERATE',
      points: 12,
      isAutoBlock: false,
      measuredValue: `${losingSide.aggregateLosingScore}/100`,
      detail: `Losing side exhibits persistent elevated activity.`,
    });
  }

  // 2. Operator Special Risk Digits (Digit 1 for Over, Digit 8 for Under)
  if (losingSide.specialRiskActive) {
    const specialDigit = isOver ? 1 : 8;
    const digitStat = canonicalState.digitStats[specialDigit as any];
    const isSevere = (digitStat?.consecutiveCount || 0) >= 2 || (digitStat?.velocity || 0) > 0.4;
    components.push({
      code: 'SPECIAL_RISK_DIGIT_ACTIVE',
      label: `Special Trap Digit ${specialDigit} Active`,
      severity: isSevere ? 'SEVERE' : 'MODERATE',
      points: isSevere ? 18 : 8,
      isAutoBlock: false,
      measuredValue: `Digit ${specialDigit} (Velocity: ${digitStat?.velocity.toFixed(2)})`,
      detail: losingSide.specialRiskNote || `Operator hazard digit ${specialDigit} is actively firing.`,
    });
  }

  // 3. Market Regime Instability
  if (regime === 'CHAOTIC' || regime === 'UNSTABLE') {
    components.push({
      code: 'REGIME_CHAOTIC',
      label: 'Chaotic Market Regime',
      severity: 'SEVERE',
      points: 25,
      isAutoBlock: true,
      measuredValue: regime,
      detail: `Market is in ${regime} regime with unpredictable digit transitions.`,
    });
  } else if (regime === 'VOLATILITY_EXPANSION') {
    components.push({
      code: 'REGIME_EXPANSION',
      label: 'Volatility Expansion',
      severity: 'MILD',
      points: 6,
      isAutoBlock: false,
      measuredValue: regime,
      detail: `Volatility is expanding, slightly widening dispersion.`,
    });
  }

  // 4. Consecutive Loss / Deterioration Streak
  if (recentConsecutiveLosses >= 3) {
    components.push({
      code: 'CONSECUTIVE_LOSS_RUN',
      label: 'Consecutive Loss Streak',
      severity: recentConsecutiveLosses >= 4 ? 'AUTO_BLOCK' : 'SEVERE',
      points: recentConsecutiveLosses * 8,
      isAutoBlock: recentConsecutiveLosses >= 4,
      measuredValue: `${recentConsecutiveLosses} consecutive losses`,
      detail: `Market has registered ${recentConsecutiveLosses} consecutive simulator losses on this contract.`,
    });
  }

  // 5. Network / Ingestion Latency Hazard
  if (latencyMs > 1200) {
    components.push({
      code: 'HIGH_WS_LATENCY',
      label: 'Degraded Tick Latency',
      severity: 'HIGH',
      points: 15,
      isAutoBlock: false,
      measuredValue: `${latencyMs}ms`,
      detail: `Deriv tick streaming latency (${latencyMs}ms) exceeds execution safety margin.`,
    });
  }

  // 6. Insufficient Historical Evidence
  if (canonicalState.totalTicks < 40) {
    components.push({
      code: 'INSUFFICIENT_SAMPLE',
      label: 'Insufficient Historical Sample',
      severity: 'HIGH',
      points: 20,
      isAutoBlock: false,
      measuredValue: `${canonicalState.totalTicks} ticks`,
      detail: `Buffer contains only ${canonicalState.totalTicks} ticks (minimum 50 required for full confidence).`,
    });
  }

  // Aggregate Danger Score
  const autoBlock = components.filter(c => c.isAutoBlock || c.severity === 'AUTO_BLOCK');
  const severe = components.filter(c => c.severity === 'SEVERE' && !c.isAutoBlock);

  const rawSum = components.reduce((sum, c) => sum + c.points, 0);
  const overallDangerScore = Math.max(0, Math.min(100, Math.round(rawSum)));
  const dangerFactor = Math.min(1.0, overallDangerScore / 100);
  const isHardBlocked = autoBlock.length > 0 || overallDangerScore >= 70;

  const summary = autoBlock.length > 0
    ? `AUTO-BLOCKED: ${autoBlock.map(c => c.label).join('; ')}.`
    : severe.length > 0
    ? `High risk environment (${overallDangerScore}/100) driven by: ${severe.map(c => c.label).join(', ')}.`
    : overallDangerScore > 20
    ? `Moderate background danger (${overallDangerScore}/100) — acceptable with confirmation.`
    : `Calm risk profile (${overallDangerScore}/100) — no severe hazards detected.`;

  return {
    overallDangerScore,
    components,
    autoBlock,
    severe,
    isHardBlocked,
    dangerFactor,
    summary,
  };
}
