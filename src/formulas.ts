/**
 * Formula evaluation engine — SUM, AVG, IF, etc. with A1 cell references.
 *
 * Operates on a cell grid (string[][]) with headers for named column references.
 * All functions are pure — they take the grid as a parameter, no class state.
 */

import { columnNameToNumber, rangeToIndices } from './cells.js';

/** Known function names that should not be treated as cell references. */
const FUNCTION_NAMES = ['SUM', 'AVG', 'AVERAGE', 'MAX', 'MIN', 'COUNT', 'IF', 'LEN', 'CONCAT', 'ABS', 'ROUND'];

/** Visual formula names that render as charts. */
const VISUAL_FORMULAS = new Set(['PIE', 'BAR', 'LINE', 'SPARKLINE', 'GAUGE']);

/** Context needed for formula evaluation. */
export interface FormulaContext {
  cells: string[][];
  headers: string[];
  colCount: number;
  evaluate: (row: number, col: number) => string;
}

/** Split formula arguments respecting nested parentheses. */
export function splitFormulaArgs(argsStr: string): string[] {
  const result: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of argsStr) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current) result.push(current);
  return result;
}

/** Check if a formula string is a visual formula (PIE, BAR, LINE, etc.). */
export function isVisualFormula(formula: string): boolean {
  const match = formula.trim().match(/^([A-Z]+)\s*\(/i);
  return match ? VISUAL_FORMULAS.has(match[1].toUpperCase()) : false;
}

/** Safely evaluate a mathematical expression string. */
export function safeEval(expression: string): any {
  const sanitized = String(expression)
    .replace(/[^0-9+\-*/().,[\]<>!=\s&|"]/g, '')
    .replace(/&&/g, '&&')
    .replace(/\|\|/g, '||');
  try {
    return new Function('return ' + sanitized)();
  } catch {
    return '#ERROR';
  }
}

/** Get range values as a bracketed string for substitution into formulas. */
function getRangeValues(ctx: FormulaContext, startCol: string, startRow: number, endCol: string, endRow: number): string {
  const sc = columnNameToNumber(startCol);
  const ec = columnNameToNumber(endCol);
  const sr = startRow - 1;
  const er = endRow - 1;

  const values: number[] = [];
  for (let r = sr; r <= er; r++) {
    for (let c = sc; c <= ec; c++) {
      if (r >= 0 && r < ctx.cells.length && c >= 0 && c < ctx.colCount) {
        const val = parseFloat(ctx.evaluate(r, c));
        if (!isNaN(val)) values.push(val);
      }
    }
  }
  return `[${values.join(',')}]`;
}

/** Parse a range value string (e.g., "[1,2,3]" or "42") into numeric array. */
function parseRangeValues(range: string): number[] {
  if (range.startsWith('[') && range.endsWith(']')) {
    const content = range.slice(1, -1);
    if (!content) return [];
    return content.split(',').filter(x => x !== '').map(Number).filter(n => !isNaN(n));
  }
  const num = parseFloat(range);
  if (!isNaN(num)) return [num];
  return [];
}

/** Evaluate built-in functions (SUM, AVG, MAX, etc.) in a formula string. */
export function evaluateFunctions(formula: string): string {
  formula = formula.replace(/SUM\(([^)]+)\)/gi, (_m, range) => {
    const v = parseRangeValues(range);
    return String(v.reduce((a, b) => a + b, 0));
  });
  formula = formula.replace(/(?:AVG|AVERAGE)\(([^)]+)\)/gi, (_m, range) => {
    const v = parseRangeValues(range);
    return String(v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
  });
  formula = formula.replace(/MAX\(([^)]+)\)/gi, (_m, range) => {
    const v = parseRangeValues(range);
    return String(v.length ? Math.max(...v) : 0);
  });
  formula = formula.replace(/MIN\(([^)]+)\)/gi, (_m, range) => {
    const v = parseRangeValues(range);
    return String(v.length ? Math.min(...v) : 0);
  });
  formula = formula.replace(/COUNT\(([^)]+)\)/gi, (_m, range) => {
    return String(parseRangeValues(range).length);
  });
  formula = formula.replace(/IF\(([^,]+),([^,]+),([^)]+)\)/gi, (_m, cond, t, f) => {
    return safeEval(cond) ? t.trim() : f.trim();
  });
  formula = formula.replace(/LEN\(([^)]+)\)/gi, (_m, arg) => {
    const trimmed = arg.trim();
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      return String(trimmed.slice(1, -1).length);
    }
    const val = String(safeEval(trimmed));
    return String(val.replace(/"/g, '').length);
  });
  formula = formula.replace(/ABS\(([^)]+)\)/gi, (_m, arg) => {
    return String(Math.abs(Number(safeEval(arg))));
  });
  formula = formula.replace(/ROUND\(([^,]+)(?:,([^)]+))?\)/gi, (_m, arg, dec) => {
    const val = Number(safeEval(arg));
    const d = dec ? Number(safeEval(dec)) : 0;
    return String(Math.round(val * Math.pow(10, d)) / Math.pow(10, d));
  });
  formula = formula.replace(/CONCAT\(([^)]+)\)/gi, (_m, args) => {
    const parts = args.split(',').map((a: string) => {
      return String(safeEval(a.trim())).replace(/"/g, '');
    });
    return `"${parts.join('')}"`;
  });
  return formula;
}

/**
 * Evaluate a formula string against a cell grid.
 *
 * Resolves cell references (A1, B2), range references (A1:B5),
 * header-based references (Name2), and built-in functions.
 */
export function evaluateFormula(formula: string, ctx: FormulaContext, _currentRow: number, _currentCol: number): string | number {
  try {
    let processed = formula.trim();

    // Visual formulas return a marker
    if (isVisualFormula(processed)) {
      const match = processed.match(/^([A-Z]+)/i);
      return `[${match![1].toUpperCase()}]`;
    }

    // Step 1: Replace cell range references (A1:B2)
    processed = processed.replace(/([A-Z]+)(\d+):([A-Z]+)(\d+)/gi, (_m, col, row, endCol, endRow) => {
      return getRangeValues(ctx, col.toUpperCase(), parseInt(row), endCol.toUpperCase(), parseInt(endRow));
    });

    // Step 2: Replace single cell references and header-based references
    processed = processed.replace(/([A-Za-z_][A-Za-z0-9_]*)(\d+)/g, (match, header, rowNum) => {
      if (FUNCTION_NAMES.includes(header.toUpperCase())) return match;

      // Column letter reference (A1)
      if (header === header.toUpperCase()) {
        const colIndex = columnNameToNumber(header);
        const rowIndex = parseInt(rowNum) - 1;
        if (colIndex >= 0 && colIndex < ctx.colCount && rowIndex >= 0 && rowIndex < ctx.cells.length) {
          const value = ctx.evaluate(rowIndex, colIndex);
          if (value === '') return '0';
          return isNaN(Number(value)) ? `"${value}"` : value;
        }
      }

      // Header name reference (Name2)
      const headerIdx = ctx.headers.indexOf(header);
      if (headerIdx !== -1 && parseInt(rowNum) > 0 && parseInt(rowNum) <= ctx.cells.length) {
        const value = ctx.evaluate(parseInt(rowNum) - 1, headerIdx);
        if (value === '') return '0';
        return isNaN(Number(value)) ? `"${value}"` : value;
      }

      return match;
    });

    processed = evaluateFunctions(processed);

    // If the result is a quoted string, return it directly
    const trimmedResult = processed.trim();
    if (trimmedResult.startsWith('"') && trimmedResult.endsWith('"')) {
      return trimmedResult.slice(1, -1);
    }

    const result = safeEval(processed);
    if (typeof result === 'number' && !isNaN(result)) {
      return Math.round(result * 100000000) / 100000000;
    }
    return result;
  } catch {
    return '#ERROR';
  }
}

/** Resolve a range reference to string values using the evaluate function. */
export function resolveRangeToStrings(range: string, ctx: FormulaContext): string[] {
  try {
    const { startRow, startCol, endRow, endCol } = rangeToIndices(range, ctx.cells.length - 1);
    const values: string[] = [];
    for (let r = startRow; r <= endRow && r < ctx.cells.length; r++) {
      for (let c = startCol; c <= endCol && c < ctx.colCount; c++) {
        values.push(ctx.evaluate(r, c) || '');
      }
    }
    return values;
  } catch {
    try {
      const match = range.match(/^([A-Za-z]+)(\d+)$/);
      if (match) {
        const col = columnNameToNumber(match[1]);
        const row = parseInt(match[2]) - 1;
        return [ctx.evaluate(row, col) || ''];
      }
      return [];
    } catch {
      return [];
    }
  }
}

/** Resolve a range reference to numeric values using the evaluate function. */
export function resolveRangeToNumbers(range: string, ctx: FormulaContext): number[] {
  try {
    const { startRow, startCol, endRow, endCol } = rangeToIndices(range, ctx.cells.length - 1);
    const values: number[] = [];
    for (let r = startRow; r <= endRow && r < ctx.cells.length; r++) {
      for (let c = startCol; c <= endCol && c < ctx.colCount; c++) {
        const val = parseFloat(ctx.evaluate(r, c));
        if (!isNaN(val)) values.push(val);
      }
    }
    return values;
  } catch {
    try {
      const match = range.match(/^([A-Za-z]+)(\d+)$/);
      if (match) {
        const col = columnNameToNumber(match[1]);
        const row = parseInt(match[2]) - 1;
        const val = parseFloat(ctx.evaluate(row, col));
        return isNaN(val) ? [] : [val];
      }
      return [];
    } catch {
      return [];
    }
  }
}
