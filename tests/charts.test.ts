import { describe, it, expect } from 'vitest';
import { parseVisualFormula, isVisualFormula } from '../src/charts.js';
import type { FormulaContext } from '../src/formulas.js';

function makeCtx(cells: string[][]): FormulaContext {
  return {
    cells,
    headers: Array.from({ length: Math.max(...cells.map(r => r.length), 0) }, (_, i) => String.fromCharCode(65 + i)),
    colCount: Math.max(...cells.map(r => r.length), 0),
    evaluate: (r, c) => cells[r]?.[c] ?? '',
  };
}

describe('isVisualFormula', () => {
  it('identifies visual formulas', () => {
    expect(isVisualFormula('PIE(A1:A3, B1:B3)')).toBe(true);
    expect(isVisualFormula('SPARKLINE(A1:A10)')).toBe(true);
  });

  it('rejects scalar formulas', () => {
    expect(isVisualFormula('SUM(A1:A5)')).toBe(false);
  });
});

describe('parseVisualFormula', () => {
  it('parses PIE chart', () => {
    const ctx = makeCtx([['Apple', '30'], ['Banana', '50'], ['Cherry', '20']]);
    const chart = parseVisualFormula('PIE(A1:A3, B1:B3)', 0, 2, ctx);
    expect(chart).not.toBeNull();
    expect(chart!.type).toBe('pie');
    expect(chart!.resolvedLabels).toEqual(['Apple', 'Banana', 'Cherry']);
    expect(chart!.resolvedValues).toEqual([30, 50, 20]);
    expect(chart!.cell).toBe('C1');
  });

  it('parses BAR chart', () => {
    const ctx = makeCtx([['X', '10'], ['Y', '20']]);
    const chart = parseVisualFormula('BAR(A1:A2, B1:B2)', 0, 2, ctx);
    expect(chart!.type).toBe('bar');
  });

  it('parses LINE chart', () => {
    const ctx = makeCtx([['Jan', '10'], ['Feb', '20']]);
    const chart = parseVisualFormula('LINE(A1:A2, B1:B2)', 0, 2, ctx);
    expect(chart!.type).toBe('line');
  });

  it('parses SPARKLINE', () => {
    const ctx = makeCtx([['10'], ['20'], ['30']]);
    const chart = parseVisualFormula('SPARKLINE(A1:A3)', 0, 1, ctx);
    expect(chart!.type).toBe('sparkline');
    expect(chart!.resolvedValues).toEqual([10, 20, 30]);
    expect(chart!.resolvedLabels).toEqual([]);
  });

  it('parses GAUGE', () => {
    const ctx = makeCtx([['75']]);
    const chart = parseVisualFormula('GAUGE(A1, 0, 100)', 0, 1, ctx);
    expect(chart!.type).toBe('gauge');
    expect(chart!.resolvedValues).toEqual([75]);
    expect(chart!.min).toBe(0);
    expect(chart!.max).toBe(100);
  });

  it('returns null for invalid formula', () => {
    const ctx = makeCtx([]);
    expect(parseVisualFormula('not a formula', 0, 0, ctx)).toBeNull();
  });
});
