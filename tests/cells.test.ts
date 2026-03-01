import { describe, it, expect } from 'vitest';
import { numberToColumnName, columnNameToNumber, cellToIndex, rangeToIndices, resolveColumnIndex } from '../src/cells.js';

describe('numberToColumnName', () => {
  it('converts single letter columns', () => {
    expect(numberToColumnName(0)).toBe('A');
    expect(numberToColumnName(25)).toBe('Z');
  });

  it('converts double letter columns', () => {
    expect(numberToColumnName(26)).toBe('AA');
    expect(numberToColumnName(27)).toBe('AB');
    expect(numberToColumnName(51)).toBe('AZ');
    expect(numberToColumnName(52)).toBe('BA');
  });

  it('converts triple letter columns', () => {
    expect(numberToColumnName(702)).toBe('AAA');
  });
});

describe('columnNameToNumber', () => {
  it('converts single letter columns', () => {
    expect(columnNameToNumber('A')).toBe(0);
    expect(columnNameToNumber('Z')).toBe(25);
  });

  it('converts double letter columns', () => {
    expect(columnNameToNumber('AA')).toBe(26);
    expect(columnNameToNumber('AZ')).toBe(51);
  });

  it('is case-insensitive', () => {
    expect(columnNameToNumber('a')).toBe(0);
    expect(columnNameToNumber('aa')).toBe(26);
  });

  it('round-trips with numberToColumnName', () => {
    for (let i = 0; i < 100; i++) {
      expect(columnNameToNumber(numberToColumnName(i))).toBe(i);
    }
  });
});

describe('cellToIndex', () => {
  it('parses A1 notation', () => {
    expect(cellToIndex('A1')).toEqual({ row: 0, col: 0 });
    expect(cellToIndex('B3')).toEqual({ row: 2, col: 1 });
    expect(cellToIndex('Z10')).toEqual({ row: 9, col: 25 });
  });

  it('handles lowercase', () => {
    expect(cellToIndex('a1')).toEqual({ row: 0, col: 0 });
  });

  it('throws on invalid references', () => {
    expect(() => cellToIndex('123')).toThrow('Invalid cell reference');
    expect(() => cellToIndex('')).toThrow('Invalid cell reference');
  });
});

describe('rangeToIndices', () => {
  it('parses cell ranges', () => {
    expect(rangeToIndices('A1:C3', 10)).toEqual({
      startRow: 0, startCol: 0, endRow: 2, endCol: 2,
    });
  });

  it('parses column-only ranges', () => {
    expect(rangeToIndices('A:C', 9)).toEqual({
      startRow: 0, startCol: 0, endRow: 9, endCol: 2,
    });
  });

  it('throws on invalid ranges', () => {
    expect(() => rangeToIndices('invalid', 0)).toThrow();
  });
});

describe('resolveColumnIndex', () => {
  const headers = ['Name', 'Age', 'Score'];

  it('resolves by exact header name', () => {
    expect(resolveColumnIndex('Age', headers)).toBe(1);
  });

  it('resolves by case-insensitive header name', () => {
    expect(resolveColumnIndex('age', headers)).toBe(1);
  });

  it('falls back to column letter', () => {
    expect(resolveColumnIndex('D', headers)).toBe(3);
  });
});
