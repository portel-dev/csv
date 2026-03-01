/**
 * ASCII markdown table formatting.
 */

import type { ColumnMeta } from './types.js';

/** Pad a string to width, respecting alignment. */
function padAligned(s: string, w: number, align: string): string {
  const gap = Math.max(0, w - s.length);
  if (align === 'right') return ' '.repeat(gap) + s;
  if (align === 'center') return ' '.repeat(Math.floor(gap / 2)) + s + ' '.repeat(Math.ceil(gap / 2));
  return s + ' '.repeat(gap);
}

/** Left-pad a string. */
function pad(s: string, w: number): string {
  return s + ' '.repeat(Math.max(0, w - s.length));
}

/**
 * Format evaluated data as an ASCII markdown table.
 * Includes a "Row" column with 1-based row numbers.
 * Skips rows that are entirely empty.
 */
export function formatTable(
  evaluated: string[][],
  headers: string[],
  columnMeta: ColumnMeta[],
  colCount: number,
  startRow = 0,
  endRow?: number,
  startCol = 0,
  endCol?: number,
): string {
  const er = endRow ?? evaluated.length - 1;
  const ec = endCol ?? colCount - 1;

  const visibleHeaders = ['Row', ...headers.slice(startCol, ec + 1)];
  const widths = visibleHeaders.map(h => h.length);

  const rows: string[][] = [];
  for (let r = startRow; r <= er && r < evaluated.length; r++) {
    if (evaluated[r].every(v => v === '')) continue;
    const row = [String(r + 1)];
    for (let c = startCol; c <= ec; c++) {
      const val = evaluated[r]?.[c] ?? '';
      row.push(val);
      if (val.length > (widths[c - startCol + 1] || 0)) {
        widths[c - startCol + 1] = val.length;
      }
    }
    rows.push(row);
  }

  if (rows.length === 0) return '(empty spreadsheet)';

  for (const row of rows) {
    if (row[0].length > widths[0]) widths[0] = row[0].length;
  }

  const header = '| ' + visibleHeaders.map((h, i) => pad(h, widths[i])).join(' | ') + ' |';
  const sepCells = widths.map((w, i) => {
    const meta = i === 0 ? null : columnMeta[i - 1 + startCol];
    const align = meta?.align || 'left';
    const dashes = '-'.repeat(w);
    if (align === 'center') return ':' + dashes + ':';
    if (align === 'right') return ' ' + dashes + ':';
    return ':' + dashes + ' ';
  });
  const sep = '|' + sepCells.join('|') + '|';
  const body = rows.map(row => '| ' + row.map((v, i) => {
    const meta = i === 0 ? null : columnMeta[i - 1 + startCol];
    return padAligned(v, widths[i], meta?.align || 'left');
  }).join(' | ') + ' |');

  return [header, sep, ...body].join('\n');
}

/**
 * Format a filtered subset of rows as an ASCII markdown table.
 * Row indices are 0-based.
 */
export function formatFilteredTable(
  evaluated: string[][],
  headers: string[],
  columnMeta: ColumnMeta[],
  colCount: number,
  rowIndices: number[],
): string {
  const visibleHeaders = ['Row', ...headers];
  const widths = visibleHeaders.map(h => h.length);

  const rows: string[][] = [];
  for (const r of rowIndices) {
    const row = [String(r + 1)];
    for (let c = 0; c < colCount; c++) {
      const val = evaluated[r]?.[c] ?? '';
      row.push(val);
      if (val.length > (widths[c + 1] || 0)) widths[c + 1] = val.length;
    }
    rows.push(row);
  }

  if (rows.length === 0) return '(no matching rows)';

  for (const row of rows) {
    if (row[0].length > widths[0]) widths[0] = row[0].length;
  }

  const header = '| ' + visibleHeaders.map((h, i) => pad(h, widths[i])).join(' | ') + ' |';
  const sepLine = '|' + widths.map(w => '-'.repeat(w + 2)).join('|') + '|';
  const body = rows.map(row => '| ' + row.map((v, i) => pad(v, widths[i])).join(' | ') + ' |');

  return [header, sepLine, ...body].join('\n');
}
