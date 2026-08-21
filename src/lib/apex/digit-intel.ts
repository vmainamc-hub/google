// APEX SENTINEL — Digit Intelligence data structures and utilities.
export interface DigitProfile {
  digit: number;
  momentum: number; // −100..100
  share: number; // 0..1
  recentShare: number; // 0..1
  velocity: number;
  acceleration?: number;
  increasing?: boolean;
  decreasing?: boolean;
  consecutive?: number;
}

export interface DigitIntel {
  n: number;
  profiles: Record<number, DigitProfile>;
  increasing?: number[];
  decreasing?: number[];
}

export function buildDigitIntel(digits: number[]): DigitIntel {
  const n = digits.length;
  const counts = Array(10).fill(0);
  for (const d of digits) {
    if (d >= 0 && d <= 9) counts[d]++;
  }

  const recent = digits.slice(-200);
  const recentCounts = Array(10).fill(0);
  for (const d of recent) {
    if (d >= 0 && d <= 9) recentCounts[d]++;
  }

  const micro = digits.slice(-50);
  const microCounts = Array(10).fill(0);
  for (const d of micro) {
    if (d >= 0 && d <= 9) microCounts[d]++;
  }

  const profiles: Record<number, DigitProfile> = {};
  for (let d = 0; d < 10; d++) {
    const baseShare = n > 0 ? counts[d] / n : 0.1;
    const recShare = recent.length > 0 ? recentCounts[d] / recent.length : 0.1;
    const micShare = micro.length > 0 ? microCounts[d] / micro.length : 0.1;
    const momentum = Math.max(-100, Math.min(100, (recShare - baseShare) * 500 + (micShare - recShare) * 300));
    const velocity = (recShare - baseShare) * 100;

    profiles[d] = {
      digit: d,
      momentum: Math.round(momentum * 10) / 10,
      share: baseShare,
      recentShare: recShare,
      velocity: Math.round(velocity * 100) / 100,
      increasing: momentum > 4,
      decreasing: momentum < -4,
    };
  }

  const increasing = Object.values(profiles).filter(p => p.increasing).map(p => p.digit);
  const decreasing = Object.values(profiles).filter(p => p.decreasing).map(p => p.digit);

  return { n, profiles, increasing, decreasing };
}
