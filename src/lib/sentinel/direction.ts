import { ContractDirection, ContractType, CanonicalDigitState, MarketRegime } from '../../types/sentinel';
import { DirectionReport, DirectionLabel, EngineVote } from './types';

/**
 * STAGE 1 — Direction Engine (direction.ts)
 * Question: Which way does the measured evidence point?
 * 
 * Blends independent engine votes into a 0–100 Direction Score + Label.
 * Each vote carries its own weight, sample size, and measurability factor.
 * Disagreement proportionally discounts the score and lists opposing engines.
 */
export function computeDirection(
  market: string,
  contract: ContractType,
  canonicalState: CanonicalDigitState,
  regime: MarketRegime,
  recentTicks: number[]
): DirectionReport {
  const isOver = contract.startsWith('OVER');
  const targetDirection: ContractDirection = isOver ? 'OVER' : 'UNDER';
  const barrier = parseInt(contract.split('_')[1], 10);

  const votes: EngineVote[] = [];

  // 1. Digit Statistics Vote (Historical frequency of winning digits)
  const winningDigits = isOver 
    ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d > barrier)
    : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d < barrier);
  
  let winDigitShare = 0;
  winningDigits.forEach(d => {
    winDigitShare += (canonicalState.digitStats[d as any]?.percentage || 10.0);
  });
  
  const theoreticalWinShare = winningDigits.length * 10.0;
  const statEdge = winDigitShare - theoreticalWinShare; // e.g. +4.5%
  const statScore = Math.max(0, Math.min(100, 50 + (statEdge * 4.5)));
  const statSample = canonicalState.totalTicks;
  const statMeasurability = Math.min(1.0, statSample / 150);

  votes.push({
    engineName: 'Digit Statistics Engine',
    favorsDirection: statEdge >= 0 ? targetDirection : (isOver ? 'UNDER' : 'OVER'),
    score: statScore,
    weight: 0.28,
    sampleSize: statSample,
    measurability: statMeasurability,
    reason: `Winning digits (${winningDigits.join(',')}) control ${winDigitShare.toFixed(1)}% of total distribution (edge: ${statEdge >= 0 ? '+' : ''}${statEdge.toFixed(1)}%)`,
  });

  // 2. Velocity & Acceleration Pressure Vote
  let netVelocity = 0;
  winningDigits.forEach(d => {
    netVelocity += (canonicalState.digitStats[d as any]?.velocity || 0);
  });
  const velocityScore = Math.max(0, Math.min(100, 50 + (netVelocity * 15)));
  const velocitySample = Math.min(canonicalState.totalTicks, 100);
  const velocityMeasurability = Math.min(1.0, velocitySample / 40);

  votes.push({
    engineName: 'Velocity & Momentum Engine',
    favorsDirection: netVelocity >= 0 ? targetDirection : (isOver ? 'UNDER' : 'OVER'),
    score: velocityScore,
    weight: 0.20,
    sampleSize: velocitySample,
    measurability: velocityMeasurability,
    reason: `Net velocity of target digits is ${netVelocity >= 0 ? '+' : ''}${netVelocity.toFixed(2)}`,
  });

  // 3. Digit Transition & Exhaustion Vote
  const greenDigit = canonicalState.greenDigit;
  const redDigit = canonicalState.redDigit;
  const isGreenWinning = winningDigits.includes(greenDigit);
  const isRedWinning = winningDigits.includes(redDigit);

  let exhaustionScore = 50;
  if (isGreenWinning && !isRedWinning) exhaustionScore = 78;
  else if (!isGreenWinning && isRedWinning) exhaustionScore = 24;
  else if (isGreenWinning && isRedWinning) exhaustionScore = 55;

  votes.push({
    engineName: 'Digit Psychology & Cluster Engine',
    favorsDirection: isGreenWinning ? targetDirection : (isOver ? 'UNDER' : 'OVER'),
    score: exhaustionScore,
    weight: 0.18,
    sampleSize: canonicalState.totalTicks,
    measurability: Math.min(1.0, canonicalState.totalTicks / 100),
    reason: `Dominant Green digit (${greenDigit}) is ${isGreenWinning ? 'favorable' : 'hostile'}, Red digit (${redDigit}) is ${isRedWinning ? 'favorable' : 'hostile'}`,
  });

  // 4. Validated Model Ensemble Vote
  const entropy = canonicalState.entropy; // Low entropy = strong clustering
  const clusterBias = (1.0 - entropy) * 100;
  const ensembleScore = Math.max(0, Math.min(100, 45 + (clusterBias * 0.8) + (statEdge * 2)));

  votes.push({
    engineName: 'Model Ensemble Pattern Engine',
    favorsDirection: statScore >= 50 ? targetDirection : (isOver ? 'UNDER' : 'OVER'),
    score: ensembleScore,
    weight: 0.18,
    sampleSize: canonicalState.totalTicks,
    measurability: Math.min(1.0, canonicalState.totalTicks / 80),
    reason: `Pattern entropy is ${(entropy * 100).toFixed(1)}% with ${(clusterBias).toFixed(1)}% cluster bias`,
  });

  // 5. Regime Compatibility Vote
  let regimeScore = 50;
  if (regime === 'CALM' || regime === 'VOLATILITY_COMPRESSION') regimeScore = 72;
  else if (regime === 'TRENDING') regimeScore = 65;
  else if (regime === 'CHAOTIC' || regime === 'UNSTABLE') regimeScore = 28;

  votes.push({
    engineName: 'Regime Compatibility Engine',
    favorsDirection: targetDirection,
    score: regimeScore,
    weight: 0.16,
    sampleSize: recentTicks.length,
    measurability: Math.min(1.0, recentTicks.length / 30),
    reason: `Market regime is classified as ${regime}`,
  });

  // Calculate weighted blend with measurability factor
  let totalWeightedScore = 0;
  let totalActiveWeight = 0;
  const opposingEngines: string[] = [];

  votes.forEach(vote => {
    const activeWeight = vote.weight * vote.measurability;
    if (activeWeight > 0) {
      if (vote.favorsDirection === targetDirection) {
        totalWeightedScore += vote.score * activeWeight;
      } else {
        totalWeightedScore += (100 - vote.score) * activeWeight;
        opposingEngines.push(vote.engineName);
      }
      totalActiveWeight += activeWeight;
    }
  });

  let rawDirectionScore = totalActiveWeight > 0 ? (totalWeightedScore / totalActiveWeight) : 50;

  // Disagreement discount factor
  const agreementRatio = 1.0 - (opposingEngines.length / Math.max(1, votes.length));
  const disagreementDiscount = opposingEngines.length > 0 ? (1.0 - (opposingEngines.length * 0.08)) : 1.0;
  const finalDirectionScore = Math.max(0, Math.min(100, Math.round(rawDirectionScore * disagreementDiscount)));

  let label: DirectionLabel = 'WEAK';
  if (finalDirectionScore >= 75) label = 'STRONG';
  else if (finalDirectionScore >= 58) label = 'MODERATE';
  else if (finalDirectionScore >= 42) label = 'WEAK';
  else label = 'AGAINST';

  const detail = opposingEngines.length > 0
    ? `Direction ${targetDirection} scored ${finalDirectionScore}/100. Disagreement noted from: ${opposingEngines.join(', ')}.`
    : `Direction ${targetDirection} strongly unanimous across all active analytical engines (${finalDirectionScore}/100).`;

  return {
    direction: targetDirection,
    score: finalDirectionScore,
    label,
    votes,
    opposingEngines,
    agreementFactor: Math.max(0, agreementRatio),
    detail,
  };
}
