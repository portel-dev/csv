/**
 * Simple condition parsing and matching for the `query()` method.
 */

import type { ParsedCondition } from './types.js';

/** Parse a condition string like "Age > 25" or "Name contains Ali". */
export function parseCondition(where: string): ParsedCondition {
  const ops = ['>=', '<=', '!=', '>', '<', '=', 'contains'];

  // Try with spaces around operator
  for (const op of ops) {
    const spaced = where.toLowerCase().indexOf(` ${op} `);
    if (spaced !== -1) {
      return {
        col: where.substring(0, spaced).trim(),
        op,
        value: where.substring(spaced + op.length + 2).trim(),
      };
    }
  }

  // Try without spaces for short operators
  for (const op of ops.filter(o => o.length <= 2)) {
    const idx = where.indexOf(op);
    if (idx !== -1) {
      return {
        col: where.substring(0, idx).trim(),
        op,
        value: where.substring(idx + op.length).trim(),
      };
    }
  }

  throw new Error(`Cannot parse condition: "${where}". Use: "COLUMN OP VALUE" (e.g., "Age > 25")`);
}

/** Test if a cell value matches a condition. Uses numeric comparison when both sides are numbers. */
export function matchCondition(cellVal: string, op: string, value: string): boolean {
  const numCell = Number(cellVal);
  const numVal = Number(value);
  const useNumeric = !isNaN(numCell) && !isNaN(numVal);

  switch (op) {
    case '=': return useNumeric ? numCell === numVal : cellVal === value;
    case '!=': return useNumeric ? numCell !== numVal : cellVal !== value;
    case '>': return useNumeric ? numCell > numVal : cellVal > value;
    case '<': return useNumeric ? numCell < numVal : cellVal < value;
    case '>=': return useNumeric ? numCell >= numVal : cellVal >= value;
    case '<=': return useNumeric ? numCell <= numVal : cellVal <= value;
    case 'contains': return cellVal.toLowerCase().includes(value.toLowerCase());
    default: return false;
  }
}
