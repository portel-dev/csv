import { describe, it, expect } from 'vitest';
import { formatTable, formatFilteredTable } from '../src/table.js';
import type { ColumnMeta } from '../src/types.js';

const headers = ['Name', 'Age', 'Score'];
const meta: ColumnMeta[] = [
  { align: 'left', type: 'text' },
  { align: 'right', type: 'number' },
  { align: 'left', type: 'text' },
];

describe('formatTable', () => {
  it('formats a basic table', () => {
    const data = [['Alice', '30', '95'], ['Bob', '25', '87']];
    const result = formatTable(data, headers, meta, 3);
    expect(result).toContain('| Row');
    expect(result).toContain('Alice');
    expect(result).toContain('Bob');
    expect(result.split('\n').length).toBe(4); // header + sep + 2 rows
  });

  it('skips empty rows', () => {
    const data = [['Alice', '30', '95'], ['', '', ''], ['Bob', '25', '87']];
    const result = formatTable(data, headers, meta, 3);
    expect(result.split('\n').length).toBe(4); // header + sep + 2 data rows
  });

  it('returns empty message for no data', () => {
    expect(formatTable([], headers, meta, 3)).toBe('(empty spreadsheet)');
  });

  it('formats a range subset', () => {
    const data = [['Alice', '30', '95'], ['Bob', '25', '87'], ['Charlie', '35', '72']];
    const result = formatTable(data, headers, meta, 3, 0, 1, 0, 1);
    expect(result).toContain('Alice');
    expect(result).toContain('Bob');
    expect(result).not.toContain('Charlie');
    expect(result).not.toContain('Score');
  });

  it('includes alignment markers in separator', () => {
    const data = [['Alice', '30', '95']];
    const result = formatTable(data, headers, meta, 3);
    const sep = result.split('\n')[1];
    // Right-aligned Age column should have trailing colon
    expect(sep).toContain(':');
  });
});

describe('formatFilteredTable', () => {
  it('formats filtered rows', () => {
    const data = [['Alice', '30', '95'], ['Bob', '25', '87'], ['Charlie', '35', '72']];
    const result = formatFilteredTable(data, headers, meta, 3, [0, 2]);
    expect(result).toContain('Alice');
    expect(result).not.toContain('Bob');
    expect(result).toContain('Charlie');
  });

  it('returns empty message for no matches', () => {
    const data = [['Alice', '30', '95']];
    expect(formatFilteredTable(data, headers, meta, 3, [])).toBe('(no matching rows)');
  });
});
