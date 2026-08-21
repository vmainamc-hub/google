// APEX SENTINEL — Losing-Digit Threat Engine.
import type { DigitIntel } from "./digit-intel";

export interface DigitThreat {
  digit: number;
  score: number;
  frequencyAcceleration: number;
  state: "CALM" | "BUILDING" | "PRESSURED" | "HOSTILE";
  drivers: string[];
}

export interface ThreatReport {
  losers: number[];
  risingLosers: number[];
  threats: DigitThreat[];
  groupThreat: number;
  asymmetry: number;
  recurrence: "SEVERE" | "ACTIVE" | "WATCH" | "NONE";
  state: "CRITICAL" | "HIGH" | "ELEVATED" | "NORMAL";
  winning: { share: number; baseline: number };
  losing: { share: number; baseline: number };
  alerts: string[];
}

export function losingDigitThreat(
  intel: DigitIntel | null,
  digits: number[],
  winners: number[],
  label: string = "",
): ThreatReport {
  const winSet = new Set(winners);
  const losers: number[] = [];
  for (let d = 0; d < 10; d++) {
    if (!winSet.has(d)) losers.push(d);
  }

  const n = digits.length;
  const recent = digits.slice(-200);
  const micro = digits.slice(-50);

  let winRecentCount = 0;
  let loseRecentCount = 0;
  for (const d of recent) {
    if (winSet.has(d)) winRecentCount++;
    else loseRecentCount++;
  }

  const winShare = recent.length ? winRecentCount / recent.length : winners.length / 10;
  const loseShare = recent.length ? loseRecentCount / recent.length : losers.length / 10;
  const winBase = winners.length / 10;
  const loseBase = losers.length / 10;
  const asymmetry = Math.max(-1, Math.min(1, (winShare - winBase) - (loseShare - loseBase)));

  const threats: DigitThreat[] = [];
  const risingLosers: number[] = [];
  const alerts: string[] = [];

  for (const d of losers) {
    const prof = intel?.profiles?.[d];
    const mom = prof?.momentum ?? 0;
    const vel = prof?.velocity ?? 0;
    const accel = vel / 100;
    const isRising = mom > 4 || vel > 0.4;
    if (isRising) risingLosers.push(d);

    const score = Math.max(0, Math.min(100, Math.round(50 + mom * 0.4 + vel * 20)));
    const state: DigitThreat["state"] =
      score >= 75 ? "HOSTILE" : score >= 60 ? "PRESSURED" : score >= 45 ? "BUILDING" : "CALM";

    const drivers: string[] = [];
    if (mom > 10) drivers.push(`Momentum +${mom.toFixed(0)}`);
    if (vel > 0.5) drivers.push(`Velocity +${vel.toFixed(2)}pp`);

    threats.push({
      digit: d,
      score,
      frequencyAcceleration: accel,
      state,
      drivers,
    });
  }

  threats.sort((a, b) => b.score - a.score);

  const meanScore = threats.length ? threats.reduce((a, b) => a + b.score, 0) / threats.length : 0;
  const worstScore = threats[0]?.score ?? 0;
  const groupThreat = Math.max(0, Math.min(100, Math.round(worstScore * 0.5 + meanScore * 0.5)));

  let recurrence: ThreatReport["recurrence"] = "NONE";
  if (risingLosers.length >= 3) recurrence = "SEVERE";
  else if (risingLosers.length >= 2) recurrence = "ACTIVE";
  else if (risingLosers.length === 1) recurrence = "WATCH";

  let state: ThreatReport["state"] = "NORMAL";
  if (groupThreat >= 75 || recurrence === "SEVERE") state = "CRITICAL";
  else if (groupThreat >= 60 || risingLosers.length >= 2) state = "HIGH";
  else if (groupThreat >= 45) state = "ELEVATED";

  if (state === "CRITICAL") {
    alerts.push(`Losing side CRITICAL (${risingLosers.length} rising losers) on ${label}`);
  } else if (state === "HIGH") {
    alerts.push(`Losing side HIGH pressure on ${label}`);
  }

  return {
    losers,
    risingLosers,
    threats,
    groupThreat,
    asymmetry,
    recurrence,
    state,
    winning: { share: winShare, baseline: winBase },
    losing: { share: loseShare, baseline: loseBase },
    alerts,
  };
}
