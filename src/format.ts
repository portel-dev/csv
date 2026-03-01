/**
 * Format row parsing and building — Photon CSV Format v1.0.
 */

import type { ColumnMeta } from './types.js';

/** Type indicator character to type name mapping */
const TYPE_FROM_CHAR: Record<string, string> = {
  '#': 'number', '$': 'currency', '%': 'percent', 'D': 'date',
  '?': 'bool', '=': 'select', '~': 'formula', 'M': 'markdown', 'T': 'longtext',
};

/** Type name to indicator character mapping */
const CHAR_FROM_TYPE: Record<string, string> = {
  number: '#', currency: '$', percent: '%', date: 'D',
  bool: '?', select: '=', formula: '~', markdown: 'M', longtext: 'T',
};

/** Detect if a row of cells is a format/separator row (all cells match the dash pattern). */
export function isFormatRow(cells: string[]): boolean {
  return cells.length > 0 && cells.every(c => /^[<>]?:?-{2,}[^,]*:?$/.test(c.trim().replace(/\+/g, '')));
}

/** Parse a single format cell like `:---#:` or `>---$w120+*:` into ColumnMeta. */
export function parseFormatCell(cell: string): ColumnMeta {
  const s = cell.trim();
  const align = s.startsWith(':') && s.endsWith(':') ? 'center'
    : s.endsWith(':') ? 'right' : 'left';

  const typeMatch = s.match(/[#$%D?=~MT]/);
  const type = typeMatch ? (TYPE_FROM_CHAR[typeMatch[0]] || 'text') : 'text';

  const widthMatch = s.match(/w(\d+)/);
  const width = widthMatch ? parseInt(widthMatch[1]) : undefined;

  const required = s.includes('*');
  const wrap = s.includes('+');
  const sort = s.startsWith('>') ? 'asc' : s.startsWith('<') ? 'desc' : undefined;

  return { align, type, width, required, sort, wrap };
}

/** Build a format cell string from ColumnMeta. */
export function buildFormatCell(m: ColumnMeta): string {
  let cell = '';
  if (m.sort === 'asc') cell += '>';
  else if (m.sort === 'desc') cell += '<';
  if (m.align === 'center' || m.align === 'left') cell += ':';
  cell += '---';
  if (CHAR_FROM_TYPE[m.type]) cell += CHAR_FROM_TYPE[m.type];
  if (m.width) cell += `w${m.width}`;
  if (m.wrap) cell += '+';
  if (m.required) cell += '*';
  if (m.align === 'center' || m.align === 'right') cell += ':';
  return cell;
}

/** Build a complete format row from an array of ColumnMeta. */
export function buildFormatRow(meta: ColumnMeta[]): string[] {
  return meta.map(buildFormatCell);
}

/** Create default metadata array (all left-aligned text). */
export function initDefaultMeta(count: number): ColumnMeta[] {
  return Array.from({ length: count }, () => ({ align: 'left', type: 'text', wrap: false }));
}
