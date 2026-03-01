import { describe, it, expect } from 'vitest';
import { evaluateFormula, evaluateFunctions, splitFormulaArgs, safeEval, isVisualFormula, type FormulaContext } from '../src/formulas.js';

/** Create a simple FormulaContext from a grid of values */
function makeCtx(cells: string[][], headers?: string[]): FormulaContext {
  const colCount = Math.max(...cells.map(r => r.length), 0);
  const hdrs = headers || Array.from({ length: colCount }, (_, i) => String.fromCharCode(65 + i));
  return {
    cells,
    headers: hdrs,
    colCount,
    evaluate: (row, col) => {
      const raw = cells[row]?.[col] ?? '';
      if (!raw.startsWith('=')) return raw;
      return String(evaluateFormula(raw.substring(1), { cells, headers: hdrs, colCount, evaluate: undefined! } as any, row, col));
    },
  };
}

describe('splitFormulaArgs', () => {
  it('splits simple args', () => {
    expect(splitFormulaArgs('A1,B1,C1')).toEqual(['A1', 'B1', 'C1']);
  });

  it('respects nested parens', () => {
    expect(splitFormulaArgs('SUM(A1:A5),B1')).toEqual(['SUM(A1:A5)', 'B1']);
  });

  it('handles single arg', () => {
    expect(splitFormulaArgs('A1:A5')).toEqual(['A1:A5']);
  });
});

describe('isVisualFormula', () => {
  it('detects visual formulas', () => {
    expect(isVisualFormula('PIE(A1:A5, B1:B5)')).toBe(true);
    expect(isVisualFormula('BAR(A1:A5, B1:B5)')).toBe(true);
    expect(isVisualFormula('LINE(A1:A5, B1:B5)')).toBe(true);
    expect(isVisualFormula('SPARKLINE(B1:B10)')).toBe(true);
    expect(isVisualFormula('GAUGE(B1, 0, 100)')).toBe(true);
  });

  it('rejects scalar formulas', () => {
    expect(isVisualFormula('SUM(A1:A5)')).toBe(false);
    expect(isVisualFormula('42')).toBe(false);
  });
});

describe('safeEval', () => {
  it('evaluates arithmetic', () => {
    expect(safeEval('2 + 3')).toBe(5);
    expect(safeEval('10 * 2')).toBe(20);
    expect(safeEval('10 / 2')).toBe(5);
  });

  it('returns #ERROR for invalid expressions', () => {
    expect(safeEval('throw new Error()')).toBe('#ERROR');
  });

  it('evaluates comparisons', () => {
    expect(safeEval('5 > 3')).toBe(true);
    expect(safeEval('5 < 3')).toBe(false);
  });
});

describe('evaluateFunctions', () => {
  it('evaluates SUM', () => {
    expect(evaluateFunctions('SUM([1,2,3])')).toBe('6');
  });

  it('evaluates AVG', () => {
    expect(evaluateFunctions('AVG([10,20,30])')).toBe('20');
  });

  it('evaluates AVERAGE (alias)', () => {
    expect(evaluateFunctions('AVERAGE([10,20,30])')).toBe('20');
  });

  it('evaluates MAX', () => {
    expect(evaluateFunctions('MAX([5,10,3])')).toBe('10');
  });

  it('evaluates MIN', () => {
    expect(evaluateFunctions('MIN([5,10,3])')).toBe('3');
  });

  it('evaluates COUNT', () => {
    expect(evaluateFunctions('COUNT([1,2,3])')).toBe('3');
  });

  it('evaluates IF', () => {
    expect(evaluateFunctions('IF(1,10,20)')).toBe('10');
    expect(evaluateFunctions('IF(0,10,20)')).toBe('20');
  });

  it('evaluates LEN', () => {
    expect(evaluateFunctions('LEN("hello")')).toBe('5');
  });

  it('evaluates ABS', () => {
    expect(evaluateFunctions('ABS(-5)')).toBe('5');
  });

  it('evaluates ROUND', () => {
    expect(evaluateFunctions('ROUND(3.456,2)')).toBe('3.46');
    expect(evaluateFunctions('ROUND(3.5)')).toBe('4');
  });

  it('evaluates CONCAT', () => {
    // safeEval strips non-numeric chars, so standalone CONCAT only works with numbers/quoted strings
    // In practice, cell references are resolved to values before CONCAT runs
    const result = evaluateFunctions('CONCAT(1,2,3)');
    expect(result).toBe('"123"');
  });
});

describe('evaluateFormula', () => {
  it('evaluates simple arithmetic', () => {
    const ctx = makeCtx([]);
    expect(evaluateFormula('2+3', ctx, 0, 0)).toBe(5);
  });

  it('resolves cell references', () => {
    const ctx = makeCtx([['10', '20'], ['30', '40']]);
    // Recreate with proper evaluate
    const ctx2: FormulaContext = {
      cells: ctx.cells,
      headers: ctx.headers,
      colCount: ctx.colCount,
      evaluate: (r, c) => ctx.cells[r]?.[c] ?? '',
    };
    expect(evaluateFormula('A1+B1', ctx2, 0, 0)).toBe(30);
  });

  it('evaluates SUM over range', () => {
    const ctx: FormulaContext = {
      cells: [['10'], ['20'], ['30']],
      headers: ['A'],
      colCount: 1,
      evaluate: (r, c) => ctx.cells[r]?.[c] ?? '',
    };
    expect(evaluateFormula('SUM(A1:A3)', ctx, 0, 0)).toBe(60);
  });

  it('returns marker for visual formulas', () => {
    const ctx = makeCtx([]);
    expect(evaluateFormula('PIE(A1:A5, B1:B5)', ctx, 0, 0)).toBe('[PIE]');
  });

  it('returns #ERROR for bad formulas', () => {
    const ctx = makeCtx([]);
    expect(evaluateFormula('INVALID(((', ctx, 0, 0)).toBe('#ERROR');
  });
});
