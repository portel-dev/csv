import { describe, it, expect } from 'vitest';
import { escapeCSV, parseCSVLine } from '../src/csv.js';

describe('escapeCSV', () => {
  it('returns plain values unchanged', () => {
    expect(escapeCSV('hello')).toBe('hello');
    expect(escapeCSV('42')).toBe('42');
  });

  it('quotes values with commas', () => {
    expect(escapeCSV('a,b')).toBe('"a,b"');
  });

  it('quotes values with double quotes and escapes them', () => {
    expect(escapeCSV('say "hello"')).toBe('"say ""hello"""');
  });

  it('quotes values with newlines', () => {
    expect(escapeCSV('line1\nline2')).toBe('"line1\nline2"');
  });

  it('quotes formulas starting with =', () => {
    expect(escapeCSV('=SUM(A1:A5)')).toBe('"=SUM(A1:A5)"');
  });

  it('handles empty string', () => {
    expect(escapeCSV('')).toBe('');
  });
});

describe('parseCSVLine', () => {
  it('parses simple values', () => {
    expect(parseCSVLine('a,b,c')).toEqual(['a', 'b', 'c']);
  });

  it('trims whitespace', () => {
    expect(parseCSVLine(' a , b , c ')).toEqual(['a', 'b', 'c']);
  });

  it('handles quoted fields with commas', () => {
    expect(parseCSVLine('"a,b",c')).toEqual(['a,b', 'c']);
  });

  it('handles escaped quotes inside quoted fields', () => {
    expect(parseCSVLine('"say ""hello""",world')).toEqual(['say "hello"', 'world']);
  });

  it('handles quoted formulas', () => {
    expect(parseCSVLine('"=SUM(A1:A5)",42')).toEqual(['=SUM(A1:A5)', '42']);
  });

  it('handles empty fields', () => {
    expect(parseCSVLine('a,,c')).toEqual(['a', '', 'c']);
  });

  it('handles single field', () => {
    expect(parseCSVLine('hello')).toEqual(['hello']);
  });

  it('round-trips with escapeCSV', () => {
    const values = ['hello', 'a,b', '=SUM(A1)', 'say "hi"', 'line\nbreak'];
    const csv = values.map(escapeCSV).join(',');
    expect(parseCSVLine(csv)).toEqual(values);
  });
});
