import { describe, it, expect } from 'vitest';
import { parseCondition, matchCondition } from '../src/query.js';

describe('parseCondition', () => {
  it('parses spaced operators', () => {
    expect(parseCondition('Age > 25')).toEqual({ col: 'Age', op: '>', value: '25' });
    expect(parseCondition('Name = Alice')).toEqual({ col: 'Name', op: '=', value: 'Alice' });
    expect(parseCondition('Score >= 90')).toEqual({ col: 'Score', op: '>=', value: '90' });
    expect(parseCondition('Name contains Ali')).toEqual({ col: 'Name', op: 'contains', value: 'Ali' });
  });

  it('parses operators without spaces', () => {
    expect(parseCondition('Age>25')).toEqual({ col: 'Age', op: '>', value: '25' });
  });

  it('throws on unparseable conditions', () => {
    expect(() => parseCondition('just a string')).toThrow('Cannot parse condition');
  });
});

describe('matchCondition', () => {
  it('handles numeric equality', () => {
    expect(matchCondition('42', '=', '42')).toBe(true);
    expect(matchCondition('42', '=', '43')).toBe(false);
  });

  it('handles string equality', () => {
    expect(matchCondition('Alice', '=', 'Alice')).toBe(true);
    expect(matchCondition('Alice', '=', 'Bob')).toBe(false);
  });

  it('handles numeric comparisons', () => {
    expect(matchCondition('30', '>', '25')).toBe(true);
    expect(matchCondition('20', '>', '25')).toBe(false);
    expect(matchCondition('25', '>=', '25')).toBe(true);
    expect(matchCondition('20', '<', '25')).toBe(true);
    expect(matchCondition('25', '<=', '25')).toBe(true);
  });

  it('handles not-equal', () => {
    expect(matchCondition('42', '!=', '43')).toBe(true);
    expect(matchCondition('42', '!=', '42')).toBe(false);
  });

  it('handles contains (case-insensitive)', () => {
    expect(matchCondition('Hello World', 'contains', 'hello')).toBe(true);
    expect(matchCondition('Hello World', 'contains', 'xyz')).toBe(false);
  });

  it('returns false for unknown operators', () => {
    expect(matchCondition('42', 'LIKE', '42')).toBe(false);
  });
});
