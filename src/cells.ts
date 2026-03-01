/**
 * Cell addressing — A1 notation, column naming, range resolution.
 */

import type { CellIndex, RangeBounds } from './types.js';

/** Convert a 0-based column index to a letter name (0 → A, 25 → Z, 26 → AA). */
export function numberToColumnName(num: number): string {
  let result = '';
  num++;
  while (num > 0) {
    num--;
    result = String.fromCharCode(65 + (num % 26)) + result;
    num = Math.floor(num / 26);
  }
  return result;
}

/** Convert a column letter name to a 0-based index (A → 0, Z → 25, AA → 26). */
export function columnNameToNumber(name: string): number {
  let result = 0;
  for (let i = 0; i < name.length; i++) {
    result = result * 26 + (name.toUpperCase().charCodeAt(i) - 64);
  }
  return result - 1;
}

/** Parse an A1-style cell reference into row/col indices (both 0-based). */
export function cellToIndex(cell: string): CellIndex {
  const match = cell.match(/^([A-Za-z]+)(\d+)$/);
  if (!match) throw new Error(`Invalid cell reference: ${cell}`);
  return {
    col: columnNameToNumber(match[1]),
    row: parseInt(match[2]) - 1,
  };
}

/**
 * Parse a range reference into start/end row/col indices.
 * Supports cell ranges (A1:C3) and column-only ranges (A:C).
 * For column-only ranges, `maxRow` determines the end row.
 */
export function rangeToIndices(range: string, maxRow: number): RangeBounds {
  const colMatch = range.match(/^([A-Za-z]+):([A-Za-z]+)$/);
  if (colMatch) {
    return {
      startCol: columnNameToNumber(colMatch[1]),
      startRow: 0,
      endCol: columnNameToNumber(colMatch[2]),
      endRow: Math.max(maxRow, 0),
    };
  }
  const parts = range.split(':');
  if (parts.length !== 2) throw new Error(`Invalid range: ${range}`);
  const start = cellToIndex(parts[0]);
  const end = cellToIndex(parts[1]);
  return { startRow: start.row, startCol: start.col, endRow: end.row, endCol: end.col };
}

/**
 * Resolve a column name or letter to a 0-based index.
 * Tries exact header match first, then case-insensitive, then letter conversion.
 */
export function resolveColumnIndex(name: string, headers: string[]): number {
  const headerIdx = headers.indexOf(name);
  if (headerIdx !== -1) return headerIdx;
  const lowerName = name.toLowerCase();
  const ciIdx = headers.findIndex(h => h.toLowerCase() === lowerName);
  if (ciIdx !== -1) return ciIdx;
  return columnNameToNumber(name);
}
