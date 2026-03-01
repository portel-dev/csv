import { describe, it, expect } from 'vitest';
import { isFormatRow, parseFormatCell, buildFormatCell, buildFormatRow, initDefaultMeta } from '../src/format.js';

describe('isFormatRow', () => {
  it('detects basic format rows', () => {
    expect(isFormatRow([':---', '---:', ':---:'])).toBe(true);
    expect(isFormatRow(['---', '---'])).toBe(true);
  });

  it('detects format rows with types', () => {
    expect(isFormatRow([':---#:', '---$', ':---M+:'])).toBe(true);
  });

  it('detects format rows with sort prefixes', () => {
    expect(isFormatRow(['>---', '<---#:'])).toBe(true);
  });

  it('rejects data rows', () => {
    expect(isFormatRow(['Name', 'Age'])).toBe(false);
    expect(isFormatRow(['42', '100'])).toBe(false);
    expect(isFormatRow([])).toBe(false);
  });

  it('rejects rows with only one dash', () => {
    expect(isFormatRow(['-'])).toBe(false);
  });
});

describe('parseFormatCell', () => {
  it('parses left alignment (default)', () => {
    expect(parseFormatCell('---').align).toBe('left');
    expect(parseFormatCell(':---').align).toBe('left');
  });

  it('parses right alignment', () => {
    expect(parseFormatCell('---:').align).toBe('right');
  });

  it('parses center alignment', () => {
    expect(parseFormatCell(':---:').align).toBe('center');
  });

  it('parses type indicators', () => {
    expect(parseFormatCell('---#').type).toBe('number');
    expect(parseFormatCell('---$').type).toBe('currency');
    expect(parseFormatCell('---M').type).toBe('markdown');
    expect(parseFormatCell('---T').type).toBe('longtext');
    expect(parseFormatCell('---?').type).toBe('bool');
    expect(parseFormatCell('---').type).toBe('text');
  });

  it('parses width modifier', () => {
    expect(parseFormatCell('---w120').width).toBe(120);
    expect(parseFormatCell('---').width).toBeUndefined();
  });

  it('parses wrap modifier', () => {
    expect(parseFormatCell('---+').wrap).toBe(true);
    expect(parseFormatCell('---').wrap).toBe(false);
  });

  it('parses required modifier', () => {
    expect(parseFormatCell('---*').required).toBe(true);
    expect(parseFormatCell('---').required).toBe(false);
  });

  it('parses sort prefix', () => {
    expect(parseFormatCell('>---').sort).toBe('asc');
    expect(parseFormatCell('<---').sort).toBe('desc');
    expect(parseFormatCell('---').sort).toBeUndefined();
  });

  it('parses complex format cells', () => {
    const meta = parseFormatCell(':---#w200+*:');
    expect(meta).toEqual({
      align: 'center', type: 'number', width: 200, wrap: true, required: true, sort: undefined,
    });
  });
});

describe('buildFormatCell', () => {
  it('builds basic cells', () => {
    expect(buildFormatCell({ align: 'left', type: 'text' })).toBe(':---');
  });

  it('builds right-aligned number', () => {
    expect(buildFormatCell({ align: 'right', type: 'number' })).toBe('---#:');
  });

  it('builds center-aligned markdown with wrap', () => {
    expect(buildFormatCell({ align: 'center', type: 'markdown', wrap: true })).toBe(':---M+:');
  });

  it('builds with sort prefix', () => {
    expect(buildFormatCell({ align: 'left', type: 'text', sort: 'asc' })).toBe('>:---');
  });

  it('round-trips with parseFormatCell', () => {
    const metas = [
      { align: 'left', type: 'text' },
      { align: 'right', type: 'number' },
      { align: 'center', type: 'markdown', wrap: true },
      { align: 'left', type: 'currency', width: 150 },
    ];
    for (const meta of metas) {
      const built = buildFormatCell(meta as any);
      const parsed = parseFormatCell(built);
      expect(parsed.align).toBe(meta.align);
      expect(parsed.type).toBe(meta.type);
      if (meta.wrap) expect(parsed.wrap).toBe(true);
      if ((meta as any).width) expect(parsed.width).toBe((meta as any).width);
    }
  });
});

describe('buildFormatRow', () => {
  it('builds a complete format row', () => {
    const meta = [
      { align: 'left', type: 'text' },
      { align: 'right', type: 'number' },
    ];
    expect(buildFormatRow(meta)).toEqual([':---', '---#:']);
  });
});

describe('initDefaultMeta', () => {
  it('creates default metadata', () => {
    const meta = initDefaultMeta(3);
    expect(meta).toHaveLength(3);
    expect(meta[0]).toEqual({ align: 'left', type: 'text', wrap: false });
  });
});
