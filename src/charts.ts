/**
 * Visual formula parsing — PIE, BAR, LINE, SPARKLINE, GAUGE chart descriptors.
 */

import type { ChartDescriptor } from './types.js';
import { numberToColumnName } from './cells.js';
import { splitFormulaArgs, isVisualFormula, resolveRangeToStrings, resolveRangeToNumbers, type FormulaContext } from './formulas.js';

// Re-export isVisualFormula for convenience
export { isVisualFormula };

/** Parse a visual formula and return a ChartDescriptor with resolved data. */
export function parseVisualFormula(formula: string, row: number, col: number, ctx: FormulaContext): ChartDescriptor | null {
  const match = formula.trim().match(/^([A-Z]+)\s*\((.+)\)$/i);
  if (!match) return null;

  const type = match[1].toUpperCase() as 'PIE' | 'BAR' | 'LINE' | 'SPARKLINE' | 'GAUGE';
  const argsStr = match[2];
  const args = splitFormulaArgs(argsStr);
  const cellRef = numberToColumnName(col) + (row + 1);

  if (type === 'SPARKLINE') {
    const values = resolveRangeToNumbers(args[0]?.trim(), ctx);
    return { cell: cellRef, type: 'sparkline', valueRange: args[0]?.trim(), resolvedLabels: [], resolvedValues: values };
  }

  if (type === 'GAUGE') {
    const val = resolveRangeToNumbers(args[0]?.trim(), ctx);
    const min = args[1] ? parseFloat(args[1].trim()) : 0;
    const max = args[2] ? parseFloat(args[2].trim()) : 100;
    return { cell: cellRef, type: 'gauge', resolvedLabels: [], resolvedValues: val, min, max };
  }

  // PIE, BAR, LINE: (labelRange, valueRange)
  const labelRange = args[0]?.trim();
  const valueRange = args[1]?.trim();

  const labels = labelRange ? resolveRangeToStrings(labelRange, ctx) : [];
  const values = valueRange ? resolveRangeToNumbers(valueRange, ctx) : [];

  return {
    cell: cellRef,
    type: type.toLowerCase() as 'pie' | 'bar' | 'line',
    labelRange,
    valueRange,
    resolvedLabels: labels,
    resolvedValues: values,
  };
}
