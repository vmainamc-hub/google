// SENTINEL — DANGER COMPOSITION ENGINE.
//
// Danger is an aggregate composed of clearly identified, individually bounded
// risk components — not an opaque score. Every point of danger has a named
// source, an audited reason, and a specific severity.
//
// AUTO_BLOCK components flag the candidate down regardless of its opportunity
// score, but only for objective, safety-critical faults (e.g. latency breach,
// extreme sample shortage, structural regime collapse).

import type { DigitIntel } from "../apex/digit-intel";
import type { MarketSymbol, ContractType, CanonicalDigitState, MarketRegime } from "../../types/sentinel";
import type { LosingSidePressure } from "./losing-side-pressure";

export type DangerSeverity = "MILD" | "MODERATE" | "HIGH" | "SEVERE" | "AUTO_BLOCK";

export interface DangerComponent {
  code: string;
  label: string;
  severity: DangerSeverity;
  /** Points contributed to the danger score (0..100). */
  points: number;
  /** Concrete measured value (e.g. "1,840ms", "N=12", "0.78pp/100"). */
  value: string;
  detail: string;
  isAutoBlock: boolean;
  measuredValue: string | number;
}

export interface DangerComposition {
  total: number;
  level: "CALM" | "LOW" | "ELEVATED" | "HIGH" | "CRITICAL";
  components: DangerComponent[];
  autoBlock: DangerComponent[];
  severe: DangerComponent[];
  summary: string;
  overallDangerScore: number;
  isHardBlocked: boolean;
  dangerFactor: number;
}

export interface ContractShape {
  label: string;
  side: "OVER" | "UNDER";
  barrier: number;
  winners: number[];
}

export interface DangerInputs {
  intel: DigitIntel | null;
  contract: ContractShape;
  lifetimeTicks: number;
  recentLatencyMs?: number;
  losingSideHostile?: boolean;
  consecutiveLosses?: number;
  regimeBreak?: boolean;
}

const SENSITIVE_DIGITS = [0, 1, 8, 9];

function levelOf(total: number, autoBlock: boolean): DangerComposition["level"] {
  if (autoBlock || total >= 70) return "CRITICAL";
  if (total >= 50) return "HIGH";
  if (total >= 30) return "ELEVATED";
  if (total >= 15) return "LOW";
  return "CALM";
}

export function composeDanger(
  first: DangerInputs | MarketSymbol | string,
  second?: ContractType | ContractShape | any,
  third?: CanonicalDigitState | any,
  fourth?: LosingSidePressure | any,
  fifth?: MarketRegime | string,
  sixth?: number,
  seventh?: number,
): DangerComposition {
  // Check if called with legacy positional signature
  if (typeof first === "string" && second && third) {
    const contract = second as ContractType;
    const canonicalState = third as CanonicalDigitState;
    const losingSide = fourth;
    const regime = fifth;
    const recentConsecutiveLosses = sixth ?? 0;
    const latencyMs = seventh ?? 150;

    const isOver = contract.startsWith("OVER");
    const barrier = parseInt(contract.split("_")[1] || "2", 10);
    const winners = isOver
      ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d > barrier)
      : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d < barrier);

    const input: DangerInputs = {
      intel: null,
      contract: {
        label: contract,
        side: isOver ? "OVER" : "UNDER",
        barrier,
        winners,
      },
      lifetimeTicks: (canonicalState as any)?.totalTicks ?? (canonicalState as any)?.n ?? 1000,
      recentLatencyMs: latencyMs,
      losingSideHostile: losingSide?.state === "HOSTILE" || losingSide?.pressureLevel === "HOSTILE",
      consecutiveLosses: recentConsecutiveLosses,
      regimeBreak: regime === "CHAOTIC" || regime === "UNSTABLE",
    };
    return evaluateDanger(input);
  }

  return evaluateDanger(first as DangerInputs);
}

function evaluateDanger(input: DangerInputs): DangerComposition {
  const components: DangerComponent[] = [];

  const addComp = (c: Omit<DangerComponent, "isAutoBlock" | "measuredValue"> & { isAutoBlock?: boolean; measuredValue?: string | number }) => {
    components.push({
      ...c,
      isAutoBlock: c.isAutoBlock ?? c.severity === "AUTO_BLOCK",
      measuredValue: c.measuredValue ?? c.value,
    });
  };

  // 1. Data maturity — we need enough ticks for statistical validity
  if (input.lifetimeTicks < 150) {
    addComp({
      code: "INSUFFICIENT_SAMPLE",
      label: "Insufficient sample size",
      severity: input.lifetimeTicks < 60 ? "AUTO_BLOCK" : "HIGH",
      points: input.lifetimeTicks < 60 ? 35 : 18,
      value: `N=${input.lifetimeTicks}`,
      detail:
        input.lifetimeTicks < 60
          ? `Sample (${input.lifetimeTicks} ticks) is below the hard safety floor (60 ticks).`
          : `Sample is young (${input.lifetimeTicks} ticks, < 150 recommended).`,
    });
  }

  // 2. Latency breach
  if (input.recentLatencyMs !== undefined && input.recentLatencyMs > 600) {
    const severe = input.recentLatencyMs > 1200;
    addComp({
      code: "LATENCY_BREACH",
      label: "Execution latency degraded",
      severity: severe ? "AUTO_BLOCK" : "HIGH",
      points: severe ? 30 : 15,
      value: `${input.recentLatencyMs}ms`,
      detail: `Feed latency (${input.recentLatencyMs}ms) exceeds the ${severe ? "1200ms auto-block threshold" : "600ms safety margin"}.`,
    });
  }

  // 3. Sensitive digit velocity against contract
  if (input.intel) {
    const winners = new Set(input.contract.winners);
    for (const d of SENSITIVE_DIGITS) {
      if (winners.has(d)) continue; // only dangerous if this sensitive digit makes us LOSE
      const prof = input.intel.profiles[d];
      if (!prof) continue;
      if (prof.velocity > 0.45 && prof.momentum > 4) {
        addComp({
          code: `SENSITIVE_LOSER_VELOCITY_${d}`,
          label: `Sensitive losing digit ${d} accelerating`,
          severity: prof.velocity > 0.75 ? "SEVERE" : "MODERATE",
          points: prof.velocity > 0.75 ? 16 : 8,
          value: `+${(prof.velocity * 100).toFixed(1)}pp/100`,
          detail: `Sensitive edge digit ${d} is losing for this contract but gaining velocity rapidly.`,
        });
      }
    }
  }

  // 4. Losing side hostility
  if (input.losingSideHostile) {
    addComp({
      code: "LOSING_SIDE_HOSTILE",
      label: "Losing side hostility elevated",
      severity: "MODERATE",
      points: 12,
      value: "HOSTILE",
      detail: "Aggregated losing-side digits are in a hostile state.",
    });
  }

  // 5. Consecutive simulated loss run
  if (input.consecutiveLosses && input.consecutiveLosses >= 2) {
    const auto = input.consecutiveLosses >= 4;
    addComp({
      code: "CONSECUTIVE_LOSSES",
      label: "Recent simulated loss streak",
      severity: auto ? "AUTO_BLOCK" : "SEVERE",
      points: auto ? 28 : input.consecutiveLosses * 7,
      value: `${input.consecutiveLosses} losses`,
      detail: `${input.consecutiveLosses} consecutive simulated losses on this contract recently.`,
    });
  }

  // 6. Regime break
  if (input.regimeBreak) {
    addComp({
      code: "REGIME_BREAK",
      label: "Statistical regime break detected",
      severity: "SEVERE",
      points: 20,
      value: "BREAK",
      detail: "A change-point was detected in the underlying digit distribution.",
    });
  }

  // Aggregate
  const total = Math.min(
    100,
    components.reduce((sum, c) => sum + c.points, 0),
  );
  const autoBlock = components.filter((c) => c.severity === "AUTO_BLOCK");
  const severe = components.filter((c) => c.severity === "SEVERE" || c.severity === "HIGH");
  const level = levelOf(total, autoBlock.length > 0);

  // Normalize isAutoBlock and measuredValue for backward compatibility
  components.forEach(c => {
    c.isAutoBlock = c.severity === "AUTO_BLOCK";
    c.measuredValue = c.value;
  });

  const summary =
    autoBlock.length > 0
      ? `AUTO_BLOCK triggered by: ${autoBlock.map((c) => c.label).join("; ")}.`
      : components.length === 0
        ? "No active danger components — environment calm."
        : `Danger ${total}/100 (${level}) from ${components.length} component(s): ${components.map((c) => c.label).join(", ")}.`;

  return {
    total,
    level,
    components,
    autoBlock,
    severe,
    summary,
    overallDangerScore: total,
    isHardBlocked: autoBlock.length > 0 || total >= 70,
    dangerFactor: Math.min(1.0, total / 100),
  };
}
