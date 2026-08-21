import { describe, expect, it, beforeEach } from "vitest";
import { scanMarketOpportunities, resetLeaderLockState } from "./scan";
import { buildDigitIntel } from "./digit-intel";
import { createGlobalVetoRule, resetGlobalVetoForTests } from "./global-veto";

beforeEach(() => {
  resetLeaderLockState();
  resetGlobalVetoForTests();
});

describe("scanMarketOpportunities", () => {
  it("scans markets, ranks candidates, and selects a top opportunity", () => {
    // 500 digits with explicit frequency distribution for OVER 2 (winners [3..9], losers [0..2]):
    // GREEN: 6 (even, winning)
    // 2ND GREEN: 8 (even, winning)
    // RED: 3 (odd, winning, not 1)
    // 2ND RED: 5 (odd, winning, not 1)
    // Losers 0, 1, 2 each have 10% share (safe, not RED)
    const counts: Record<number, number> = {
      6: 125, // 25%
      8: 100, // 20%
      0: 50,  // 10%
      1: 50,  // 10%
      2: 50,  // 10%
      4: 50,  // 10%
      7: 50,  // 10%
      9: 50,  // 10%
      5: 15,  // 3% (2ND RED)
      3: 10,  // 2% (RED)
    };
    const digits: number[] = [];
    for (let d = 0; d < 10; d++) {
      for (let c = 0; c < (counts[d] || 0); c++) {
        digits.push(d);
      }
    }
    const intel = buildDigitIntel(digits);

    const result = scanMarketOpportunities({
      markets: ["R_100"],
      digitsByMarket: { R_100: digits },
      intelByMarket: { R_100: intel },
      contracts: [{ label: "OVER 2", side: "OVER", barrier: 2, winners: [3, 4, 5, 6, 7, 8, 9] }],
      simOutcomesByCandidate: {
        "R_100:OVER_2": ["WIN", "WIN", "WIN", "WIN", "WIN", "WIN", "WIN", "WIN", "WIN", "WIN"],
      },
    });

    expect(result.ranked.length).toBeGreaterThan(0);
    expect(result.leaderLock.displayedKey).toBeTruthy();
    expect(result.top.length).toBeGreaterThan(0);
  });

  it("enforces Level 1 Global Veto during scan", () => {
    const digits = Array.from({ length: 300 }, (_, i) => i % 5);
    const intel = buildDigitIntel(digits);

    // Create a veto for UNDER
    createGlobalVetoRule({
      sourceId: "manual-test",
      operatorText: "Never take under again globally",
      pattern: { tags: ["CONTRACT:UNDER"] },
      reason: "manual veto test",
    });

    const result = scanMarketOpportunities({
      markets: ["R_100"],
      digitsByMarket: { R_100: digits },
      intelByMarket: { R_100: intel },
      simOutcomesByCandidate: {
        "R_100:UNDER_7": ["WIN", "WIN", "WIN", "WIN", "WIN", "WIN", "WIN", "WIN"],
      },
    });

    const under7 = result.rejected.find((c) => c.key === "R_100:UNDER_7");
    expect(under7?.blocked).toBe(true);
    expect(under7?.blockReason).toContain("VETOED");
  });
});
