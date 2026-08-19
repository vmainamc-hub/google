import { Digit, ContractType, CanonicalDigitState, LosingSideAssessment, LosingPressureLevel } from '../types/sentinel';
import { CONTRACT_SPECS } from './constants';

export class LosingSideIntelligenceEngine {
  /**
   * Derive winning and losing digits mathematically for any supported contract
   */
  public static getContractDigits(contract: ContractType): { winningDigits: Digit[]; losingDigits: Digit[] } {
    const spec = CONTRACT_SPECS[contract];
    return {
      winningDigits: spec.winningDigits,
      losingDigits: spec.losingDigits,
    };
  }

  /**
   * Authoritative evaluation of losing-side threat without double-counting
   */
  public static evaluateLosingSide(
    contract: ContractType,
    canonicalState: CanonicalDigitState
  ): LosingSideAssessment {
    const { winningDigits, losingDigits } = this.getContractDigits(contract);
    const isOver = contract.startsWith('OVER');
    const isUnder = contract.startsWith('UNDER');

    const specialRiskDigit: Digit | null = isOver ? 1 : isUnder ? 8 : null;
    let specialRiskActive = false;
    let specialRiskNote = '';

    const perDigitThreat: LosingSideAssessment['perDigitThreat'] = {};
    let totalLosingWeightedScore = 0;
    let maxSingleDigitThreat = 0;
    let activeThreatCount = 0;

    losingDigits.forEach((digit) => {
      const stat = canonicalState.digitStats[digit];
      if (!stat) return;

      // Base threat starts from relative frequency above 10%
      let threat = 0;
      if (stat.percentage > 10.0) {
        threat += (stat.percentage - 10.0) * 8.0; // Up to ~40 pts if percentage is ~15%
      }

      // Velocity: If losing digit is actively increasing in frequency
      if (stat.velocity > 0) {
        threat += stat.velocity * 4.0; // e.g. +3.0 velocity adds +12 pts
      }

      // Pressure contribution
      if (stat.pressure > 55) {
        threat += (stat.pressure - 55) * 0.5;
      }

      // Recency / Burst: Consecutive appearances or heavy presence in last 20 ticks
      const burstFactor = stat.recentCount20 >= 4 || stat.consecutiveCount >= 2;
      if (burstFactor) {
        threat += 15;
      }

      // If this losing digit happens to be GREEN (highest frequency digit) or MOST INCREASING
      if (stat.isGreen) {
        threat += 25;
      } else if (stat.isSecondGreen) {
        threat += 15;
      }
      if (stat.isMostIncreasing) {
        threat += 20;
      }

      threat = Math.max(0, Math.min(100, Math.round(threat)));

      // Classify individual digit pressure
      let pressureLevel: LosingPressureLevel = 'NORMAL';
      if (threat >= 75) pressureLevel = 'ABNORMAL';
      else if (threat >= 50) pressureLevel = 'ACTIVE';
      else if (threat >= 25) pressureLevel = 'WATCH';

      if (pressureLevel === 'ACTIVE' || pressureLevel === 'ABNORMAL') {
        activeThreatCount++;
      }

      if (threat > maxSingleDigitThreat) {
        maxSingleDigitThreat = threat;
      }

      totalLosingWeightedScore += threat;

      perDigitThreat[digit] = {
        digit,
        threatScore: threat,
        pressureLevel,
        recentBurst: burstFactor,
        consecutiveCount: stat.consecutiveCount,
        velocity: stat.velocity,
      };

      // Check special risk digit (1 for Over, 8 for Under)
      if (specialRiskDigit === digit) {
        if (threat >= 45 || stat.velocity > 1.5 || stat.isMostIncreasing || burstFactor) {
          specialRiskActive = true;
          specialRiskNote = `Special operator watch digit ${digit} exhibits elevated momentum (threat: ${threat}, vel: ${stat.velocity > 0 ? '+' : ''}${stat.velocity}%).`;
        }
      }
    });

    // Aggregate losing score (bounded 0 - 100)
    // Non-linear combination: Base is average, but heavily responsive to peak single threat
    const avgThreat = losingDigits.length > 0 ? totalLosingWeightedScore / losingDigits.length : 0;
    let aggregateScore = Math.round(avgThreat * 0.5 + maxSingleDigitThreat * 0.5);

    // Apply special 1/8 scrutiny bounded modifier if active
    if (specialRiskActive) {
      aggregateScore = Math.min(100, aggregateScore + 10);
    }

    // Overall classification
    let losingPressureLevel: LosingPressureLevel = 'NORMAL';
    if (aggregateScore >= 70 || maxSingleDigitThreat >= 85) {
      losingPressureLevel = 'ABNORMAL';
    } else if (aggregateScore >= 45 || maxSingleDigitThreat >= 60 || activeThreatCount >= 2) {
      losingPressureLevel = 'ACTIVE';
    } else if (aggregateScore >= 22 || maxSingleDigitThreat >= 35) {
      losingPressureLevel = 'WATCH';
    }

    // Extreme condition check for true safety block
    const isHardBlocked = losingPressureLevel === 'ABNORMAL' && maxSingleDigitThreat >= 90;

    // Concise, non-flooded explanation
    let explanation = `Losing digits (${losingDigits.join(', ')}) pressure is ${losingPressureLevel.toLowerCase()}.`;
    if (losingPressureLevel === 'NORMAL') {
      explanation = `Losing-side digits (${losingDigits.join(', ')}) remain quiet with low aggregate activity.`;
    } else if (losingPressureLevel === 'WATCH') {
      const topThreat = Object.values(perDigitThreat).sort((a, b) => b.threatScore - a.threatScore)[0];
      explanation = `Mild losing-side activity on digit ${topThreat.digit} (threat ${topThreat.threatScore}), overall conditions remain manageable.`;
    } else if (losingPressureLevel === 'ACTIVE') {
      const topThreat = Object.values(perDigitThreat).sort((a, b) => b.threatScore - a.threatScore)[0];
      explanation = `Active losing pressure on digit ${topThreat.digit} (${topThreat.velocity > 0 ? '+' : ''}${topThreat.velocity}% vel) reducing ranking attractiveness.`;
    } else {
      explanation = `Severe losing-side abnormal pressure cluster across digits (${losingDigits.join(', ')}). High risk of contract loss.`;
    }

    if (specialRiskActive && specialRiskNote) {
      explanation += ` ${specialRiskNote}`;
    }

    return {
      contract,
      losingDigits,
      winningDigits,
      losingPressureLevel,
      aggregateLosingScore: aggregateScore,
      specialRiskDigit,
      specialRiskActive,
      specialRiskNote,
      perDigitThreat,
      explanation,
      isHardBlocked,
    };
  }
}
