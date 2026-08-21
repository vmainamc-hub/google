import { describe, expect, it } from "vitest";
import { assessEntryPoints, type ContractShape } from "./entry";
import { buildDigitIntel } from "./digit-intel";
import { canonicalDigitState, contractPsychology } from "../sentinel/digit-psychology";

const under7Contract: ContractShape = {
  label: "UNDER 7",
  side: "UNDER",
  barrier: 7,
  winners: [0, 1, 2, 3, 4, 5, 6],
};

describe("assessEntryPoints", () => {
  it("ranks winning digits above losing digits", () => {
    // Digits sequence with healthy 0, 1, 2, 3
    const digits = Array.from({ length: 300 }, (_, i) => i % 5);
    const intel = buildDigitIntel(digits);
    const state = canonicalDigitState(digits, intel);
    const psych = contractPsychology(state, under7Contract);

    const assessment = assessEntryPoints({
      digits,
      intel,
      contract: under7Contract,
      psychology: psych,
      canonicalState: state,
    });

    expect(assessment.best).not.toBeNull();
    expect(under7Contract.winners).toContain(assessment.best?.digit);
    expect(assessment.candidates[0].score).toBeGreaterThan(assessment.candidates[9].score);
  });

  it("detects touch pattern correctly when latest tick matches digit", () => {
    const digits = [1, 2, 3, 4, 5, 2, 2, 2];
    const assessment = assessEntryPoints({
      digits,
      intel: null,
      contract: under7Contract,
    });

    const digit2 = assessment.candidates.find((c) => c.digit === 2);
    expect(digit2?.touchPattern).toBe("CLUSTER");
  });
});
