import { describe, it, expect } from 'vitest';
import { SignificanceGuardEngine, ComboEvidence } from './significance-guard';

describe('SignificanceGuardEngine', () => {
  it('should apply Benjamini-Hochberg FDR correction and filter weak p-values', () => {
    const combos: ComboEvidence[] = [
      { comboKey: 'R_100_UNDER_7', pVal: 0.001, rawWilsonLower: 78.5, measuredEdge: 4.5, sampleSize: 100 },
      { comboKey: '1HZ10V_OVER_2', pVal: 0.045, rawWilsonLower: 71.0, measuredEdge: 2.1, sampleSize: 80 },
      { comboKey: 'JD50_UNDER_8', pVal: 0.250, rawWilsonLower: 66.0, measuredEdge: 0.5, sampleSize: 40 },
    ];

    const results = SignificanceGuardEngine.evaluateAll(combos, {
      fdrAlpha: 0.05,
      minEffectSizeFloorPct: 1.5,
      minSampleThreshold: 15,
    });

    expect(results.size).toBe(3);
    const r100 = results.get('R_100_UNDER_7');
    const jd50 = results.get('JD50_UNDER_8');

    expect(r100?.passesCorrection).toBe(true);
    expect(jd50?.passesCorrection).toBe(false);
  });

  it('should enforce the Minimum Effect Size (MES) floor even with strong sample sizes', () => {
    const combos: ComboEvidence[] = [
      { comboKey: 'TEST_NEGLIGIBLE_EDGE', pVal: 0.001, rawWilsonLower: 70.2, measuredEdge: 0.4, sampleSize: 1000 },
    ];

    const results = SignificanceGuardEngine.evaluateAll(combos, {
      fdrAlpha: 0.05,
      minEffectSizeFloorPct: 1.5,
      minSampleThreshold: 15,
    });

    const res = results.get('TEST_NEGLIGIBLE_EDGE');
    expect(res?.passesCorrection).toBe(false);
    expect(res?.detail).toContain('Effect size too low');
  });
});
