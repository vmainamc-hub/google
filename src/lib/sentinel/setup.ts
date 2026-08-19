import { ContractType } from '../../types/sentinel';
import { DirectionReport, DangerReport, SetupReport, SetupGrade, SetupFactor } from './types';

/**
 * STAGE 2 — Setup Scoring Engine (setup.ts)
 * Question: Given the belief (Stage 1) and the danger (Stage 2a), how good is this setup overall?
 * 
 * Rules:
 * - Danger is a proportional discount: direction.score * dangerFactor * 0.55
 * - Severe danger components bite harder: -min(18, severeCount * 6)
 * - Evidence maturity scales authority by contract-resolved sample size
 * - Realised edge only applies once N >= 20 (Wilson lower bound vs theoretical)
 * - Deterioration penalizes rolling recent drift vs lifetime
 * - Every factor is a named SetupFactor line item
 * - Auto-blocks hard-cap at 25 (UNUSABLE)
 */
export function computeSetup(
  direction: DirectionReport,
  danger: DangerReport,
  sampleSizeN: number,
  lifetimeWinRate: number,
  recentWinRate: number,
  theoreticalWinRate: number
): SetupReport {
  const factors: SetupFactor[] = [];

  // Base Direction Score
  const rawDirectionScore = direction.score;
  factors.push({
    code: 'BASE_DIRECTION',
    label: 'Stage 1 Direction Signal',
    points: rawDirectionScore,
    measuredValue: `${rawDirectionScore}/100 (${direction.label})`,
    detail: `Multi-engine directional consensus: ${direction.detail}`,
  });

  // 1. Proportional Danger Discount
  const dangerDiscount = Math.round(rawDirectionScore * danger.dangerFactor * 0.55);
  if (dangerDiscount > 0) {
    factors.push({
      code: 'DANGER_PROPORTIONAL_DISCOUNT',
      label: 'Proportional Danger Discount',
      points: -dangerDiscount,
      measuredValue: `${(danger.dangerFactor * 100).toFixed(0)}% danger factor`,
      detail: `Directional score discounted by 55% of danger proportion (-${dangerDiscount} pts).`,
    });
  }

  // 2. Severe Danger Extra Bite
  const severeCount = danger.severe.length;
  const severePenalty = Math.min(18, severeCount * 6);
  if (severePenalty > 0) {
    factors.push({
      code: 'SEVERE_DANGER_PENALTY',
      label: 'Severe Danger Component Penalty',
      points: -severePenalty,
      measuredValue: `${severeCount} severe components`,
      detail: `Additional severe penalty applied on top of proportional discount (-${severePenalty} pts).`,
    });
  }

  // 3. Evidence Maturity
  // Scales authority from 0 (N=0) to 1.0 (N>=120)
  const evidenceMaturity = Math.min(1.0, Math.max(0.2, sampleSizeN / 120));
  let maturityAdjustment = 0;
  if (sampleSizeN < 20) {
    maturityAdjustment = -12;
    factors.push({
      code: 'MATURITY_THIN_PENALTY',
      label: 'Thin Evidence Discount',
      points: -12,
      measuredValue: `N = ${sampleSizeN} trades`,
      detail: `Sample size under 20 lifetime trades; statistical edge unconfirmed (-12 pts).`,
    });
  } else if (sampleSizeN >= 80) {
    maturityAdjustment = +5;
    factors.push({
      code: 'MATURITY_MATURE_BONUS',
      label: 'Mature Evidence Confirmation',
      points: +5,
      measuredValue: `N = ${sampleSizeN} trades`,
      detail: `Statistically mature sample size confirms behavior stability (+5 pts).`,
    });
  }

  // 4. Realised Edge (Wilson lower bound vs Theoretical Win Rate)
  let realisedEdgePct = 0;
  let realisedEdgeBonus = 0;
  if (sampleSizeN >= 20) {
    const z = 1.96; // 95% confidence
    const p = Math.max(0, Math.min(1, lifetimeWinRate / 100));
    const denom = 1 + (z * z) / sampleSizeN;
    const center = p + (z * z) / (2 * sampleSizeN);
    const rad = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * sampleSizeN)) / sampleSizeN);
    const wilsonLower = Math.max(0, (center - rad) / denom) * 100;

    realisedEdgePct = parseFloat((wilsonLower - theoreticalWinRate).toFixed(1));

    if (realisedEdgePct > 0) {
      realisedEdgeBonus = Math.min(12, Math.round(realisedEdgePct * 1.5));
      factors.push({
        code: 'REALISED_EDGE_BONUS',
        label: 'Wilson Lower Bound Realised Edge',
        points: realisedEdgeBonus,
        measuredValue: `+${realisedEdgePct}% (95% CI lower)`,
        detail: `Conservative 95% confidence lower bound (${wilsonLower.toFixed(1)}%) exceeds theoretical baseline (${theoreticalWinRate.toFixed(1)}%).`,
      });
    } else if (realisedEdgePct < -5) {
      const edgeDeficitPenalty = Math.max(-10, Math.round(realisedEdgePct * 0.8));
      factors.push({
        code: 'REALISED_EDGE_DEFICIT',
        label: 'Wilson Lower Bound Edge Deficit',
        points: edgeDeficitPenalty,
        measuredValue: `${realisedEdgePct}% (95% CI lower)`,
        detail: `Conservative lower bound underperforms theoretical expectation.`,
      });
    }
  }

  // 5. Deterioration (Rolling Recent vs Lifetime Record)
  let deteriorationPenalty = 0;
  if (sampleSizeN >= 15 && lifetimeWinRate > 0) {
    const recentDrift = lifetimeWinRate - recentWinRate;
    if (recentDrift >= 8.0) {
      deteriorationPenalty = Math.min(16, Math.round(recentDrift * 0.8));
      factors.push({
        code: 'DRIFT_DETERIORATION_PENALTY',
        label: 'Recent Performance Deterioration',
        points: -deteriorationPenalty,
        measuredValue: `-${recentDrift.toFixed(1)}% drift`,
        detail: `Recent rolling win rate (${recentWinRate.toFixed(1)}%) is lagging lifetime average (${lifetimeWinRate.toFixed(1)}%).`,
      });
    }
  }

  // Aggregate Setup Score
  let calculatedScore = rawDirectionScore - dangerDiscount - severePenalty + maturityAdjustment + realisedEdgeBonus - deteriorationPenalty;
  
  // Auto-block rule: hard-cap at 25 and grade UNUSABLE
  const isAutoBlocked = danger.isHardBlocked || danger.autoBlock.length > 0;
  if (isAutoBlocked) {
    calculatedScore = Math.min(25, calculatedScore);
    factors.push({
      code: 'AUTO_BLOCK_HARD_CAP',
      label: 'Stage 2a Auto-Block Restriction',
      points: -Math.max(0, calculatedScore - 25),
      measuredValue: 'HARD CAP 25',
      detail: `Auto-block component active; setup score forced to UNUSABLE grade.`,
    });
  }

  const setupScore = Math.max(0, Math.min(100, Math.round(calculatedScore)));

  // Grade Assignment
  let grade: SetupGrade = 'POOR';
  if (isAutoBlocked || setupScore < 30) {
    grade = 'UNUSABLE';
  } else if (setupScore >= 78) {
    grade = 'PRIME';
  } else if (setupScore >= 62) {
    grade = 'GOOD';
  } else if (setupScore >= 45) {
    grade = 'MARGINAL';
  } else {
    grade = 'POOR';
  }

  const summary = isAutoBlocked
    ? `UNUSABLE (${setupScore}/100): Blocked by active danger constraints.`
    : grade === 'PRIME'
    ? `PRIME opportunity (${setupScore}/100): High directional consensus and robust risk-discounted edge.`
    : grade === 'GOOD'
    ? `GOOD opportunity (${setupScore}/100): Solid setup with acceptable risk parameters.`
    : grade === 'MARGINAL'
    ? `MARGINAL setup (${setupScore}/100): Requires strict entry timing and reduced stake.`
    : `POOR setup (${setupScore}/100): Low edge or elevated drag.`;

  return {
    setupScore,
    grade,
    factors,
    rawDirectionScore,
    dangerDiscount,
    severePenalty,
    evidenceMaturity,
    realisedEdgePct,
    deteriorationPenalty,
    isAutoBlocked,
    summary,
  };
}
