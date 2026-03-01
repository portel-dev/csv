import { describe, it, expect } from 'vitest';
import { CsvEngine } from '../src/engine.js';

const SAMPLE_CSV = `Name,Age,Score
Alice,30,95
Bob,25,87
Charlie,35,72
`;

const FORMAT_CSV = `:---,---#:,---#:
Name,Age,Score
Alice,30,95
Bob,25,87
`;

describe('CsvEngine.fromCSV', () => {
  it('parses basic CSV', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    expect(engine.rowCount).toBe(3);
    expect(engine.colCount).toBe(3);
    expect(engine.getHeaders()).toEqual(['Name', 'Age', 'Score']);
  });

  it('parses CSV with format row', () => {
    const engine = CsvEngine.fromCSV(FORMAT_CSV);
    expect(engine.rowCount).toBe(2);
    expect(engine.getHeaders()).toEqual(['Name', 'Age', 'Score']);
    const meta = engine.getColumnMeta();
    expect(meta[1].type).toBe('number');
    expect(meta[1].align).toBe('right');
  });

  it('handles empty CSV', () => {
    const engine = CsvEngine.fromCSV('');
    expect(engine.rowCount).toBe(0);
    expect(engine.colCount).toBe(10);
  });
});

describe('CsvEngine constructor', () => {
  it('creates empty engine with defaults', () => {
    const engine = new CsvEngine();
    expect(engine.rowCount).toBe(0);
    expect(engine.colCount).toBe(10);
  });

  it('creates engine with custom headers', () => {
    const engine = new CsvEngine({ headers: ['Name', 'Age'] });
    expect(engine.colCount).toBe(2);
    expect(engine.getHeaders()).toEqual(['Name', 'Age']);
  });
});

describe('evaluate', () => {
  it('evaluates plain values', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    expect(engine.evaluate(0, 0)).toBe('Alice');
    expect(engine.evaluate(0, 1)).toBe('30');
  });

  it('evaluates formulas', () => {
    const engine = CsvEngine.fromCSV(`A,B,C\n10,20,=A1+B1\n`);
    expect(engine.evaluate(0, 2)).toBe('30');
  });

  it('evaluates SUM formula', () => {
    const engine = CsvEngine.fromCSV(`Val\n10\n20\n30\n`);
    engine.set('B1', '=SUM(A1:A3)');
    expect(engine.evaluate(0, 1)).toBe('60');
  });

  it('evaluates AVG formula', () => {
    const engine = CsvEngine.fromCSV(`Val\n10\n20\n30\n`);
    engine.set('B1', '=AVG(A1:A3)');
    expect(engine.evaluate(0, 1)).toBe('20');
  });
});

describe('evaluateAll', () => {
  it('returns full evaluated grid', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const result = engine.evaluateAll();
    expect(result.length).toBe(3);
    expect(result[0]).toEqual(['Alice', '30', '95']);
  });
});

describe('set / get', () => {
  it('sets and retrieves cell values', () => {
    const engine = new CsvEngine({ headers: ['A', 'B'] });
    engine.set('A1', 'hello');
    expect(engine.evaluate(0, 0)).toBe('hello');
  });

  it('expands grid for out-of-bounds cells', () => {
    const engine = new CsvEngine({ headers: ['A'] });
    engine.set('C5', 'test');
    expect(engine.evaluate(4, 2)).toBe('test');
    expect(engine.colCount).toBe(3);
    expect(engine.rowCount).toBe(5);
  });
});

describe('add', () => {
  it('adds a row by column name', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const row = engine.add({ Name: 'Diana', Age: '28', Score: '91' });
    expect(row).toBe(4);
    expect(engine.evaluate(3, 0)).toBe('Diana');
  });

  it('fills first empty row', () => {
    const engine = new CsvEngine({ headers: ['A', 'B'] });
    engine.set('A1', 'x');
    engine.set('A2', ''); // empty row
    engine.add({ A: 'y' });
    // Should use row 2 (the empty one after row 1... actually row 2 is index 1)
    // Row at index 1 is empty, so it gets filled
    expect(engine.evaluate(1, 0)).toBe('y');
  });
});

describe('remove', () => {
  it('removes a row', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    engine.remove(2);
    expect(engine.rowCount).toBe(2);
    expect(engine.evaluate(1, 0)).toBe('Charlie');
  });

  it('throws on invalid row', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    expect(() => engine.remove(10)).toThrow('does not exist');
  });
});

describe('update', () => {
  it('updates fields in a row', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const changes = engine.update(1, { Age: '31' });
    expect(engine.evaluate(0, 1)).toBe('31');
    expect(changes[0]).toContain('30 -> 31');
  });
});

describe('push', () => {
  it('appends array rows', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const added = engine.push([['Diana', '28', '91'], ['Eve', '22', '88']]);
    expect(added).toBe(2);
    expect(engine.rowCount).toBe(5);
  });

  it('appends object rows', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    engine.push([{ Name: 'Diana', Age: '28' }]);
    expect(engine.evaluate(3, 0)).toBe('Diana');
  });
});

describe('sort', () => {
  it('sorts by column ascending', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    engine.sort('Age');
    expect(engine.evaluate(0, 0)).toBe('Bob');
    expect(engine.evaluate(2, 0)).toBe('Charlie');
  });

  it('sorts by column descending', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    engine.sort('Score', 'desc');
    expect(engine.evaluate(0, 0)).toBe('Alice');
    expect(engine.evaluate(2, 0)).toBe('Charlie');
  });
});

describe('fill', () => {
  it('fills a range with a pattern', () => {
    const engine = new CsvEngine({ headers: ['A', 'B'] });
    engine.resize(3);
    engine.fill('A1:A3', '1,2,3');
    expect(engine.evaluate(0, 0)).toBe('1');
    expect(engine.evaluate(1, 0)).toBe('2');
    expect(engine.evaluate(2, 0)).toBe('3');
  });
});

describe('clear', () => {
  it('clears all cells', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    engine.clear();
    expect(engine.rowCount).toBe(0);
  });

  it('clears a range', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    engine.clear('B1:B3');
    expect(engine.evaluate(0, 1)).toBe('');
    expect(engine.evaluate(0, 0)).toBe('Alice');
  });
});

describe('resize', () => {
  it('expands rows', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    engine.resize(5);
    expect(engine.rowCount).toBe(5);
  });

  it('shrinks rows', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    engine.resize(1);
    expect(engine.rowCount).toBe(1);
  });

  it('expands columns', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    engine.resize(undefined, 5);
    expect(engine.colCount).toBe(5);
  });
});

describe('rename', () => {
  it('renames a column', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const old = engine.rename('A', 'FirstName');
    expect(old).toBe('Name');
    expect(engine.getHeaders()[0]).toBe('FirstName');
  });
});

describe('format', () => {
  it('sets column formatting', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    engine.format('Age', { align: 'right', type: 'number' });
    const meta = engine.getColumnMeta();
    expect(meta[1].align).toBe('right');
    expect(meta[1].type).toBe('number');
    expect(engine.getMetaCustomized()).toBe(true);
  });
});

describe('query', () => {
  it('filters rows by condition', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const result = engine.query('Age > 25');
    expect(result.matchCount).toBe(2);
    expect(result.data[0][0]).toBe('Alice');
    expect(result.data[1][0]).toBe('Charlie');
    expect(result.columnMeta).toHaveLength(3);
  });

  it('respects limit', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const result = engine.query('Age > 20', 1);
    expect(result.matchCount).toBe(1);
  });

  it('handles contains', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const result = engine.query('Name contains ali');
    expect(result.matchCount).toBe(1);
    expect(result.data[0][0]).toBe('Alice');
  });
});

describe('toCSV', () => {
  it('round-trips basic CSV', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const csv = engine.toCSV();
    const engine2 = CsvEngine.fromCSV(csv);
    expect(engine2.getHeaders()).toEqual(engine.getHeaders());
    expect(engine2.evaluateAll()).toEqual(engine.evaluateAll());
  });

  it('round-trips CSV with format row', () => {
    const engine = CsvEngine.fromCSV(FORMAT_CSV);
    const csv = engine.toCSV();
    const engine2 = CsvEngine.fromCSV(csv);
    expect(engine2.getHeaders()).toEqual(['Name', 'Age', 'Score']);
    expect(engine2.getColumnMeta()[1].type).toBe('number');
  });

  it('respects formatRow option', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const csvWithFormat = engine.toCSV({ formatRow: true });
    expect(csvWithFormat.split('\n')[0]).toMatch(/^:---/);

    const csvWithout = engine.toCSV({ formatRow: false });
    expect(csvWithout.split('\n')[0]).toMatch(/^Name/);
  });

  it('preserves formulas in CSV output', () => {
    const engine = CsvEngine.fromCSV(`A,B\n10,=A1*2\n`);
    const csv = engine.toCSV();
    expect(csv).toContain('=A1*2');
  });
});

describe('toObjects', () => {
  it('converts to typed objects', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const objects = engine.toObjects();
    expect(objects.length).toBe(3);
    expect(objects[0]).toEqual({ Name: 'Alice', Age: 30, Score: 95 });
    // Numbers are auto-coerced
    expect(typeof objects[0].Age).toBe('number');
  });
});

describe('toTable', () => {
  it('formats as ASCII table', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const table = engine.toTable();
    expect(table).toContain('Alice');
    expect(table).toContain('Row');
  });
});

describe('snapshot', () => {
  it('returns full engine state', () => {
    const engine = CsvEngine.fromCSV(`A,B\n10,=A1*2\n`);
    const snap = engine.snapshot('test');
    expect(snap.message).toBe('test');
    expect(snap.data[0][1]).toBe('20');
    expect(snap.formulas['B1']).toBe('=A1*2');
    expect(snap.headers).toEqual(['A', 'B']);
  });

  it('includes chart descriptors for visual formulas', () => {
    const engine = CsvEngine.fromCSV(`Label,Value,Chart\nA,10,\nB,20,\n`);
    engine.set('C1', '=PIE(A1:A2,B1:B2)');
    const snap = engine.snapshot();
    expect(snap.charts.length).toBe(1);
    expect(snap.charts[0].type).toBe('pie');
  });
});

describe('schema', () => {
  it('returns column schema', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const schema = engine.schema();
    expect(schema.length).toBe(3);
    expect(schema[0].column).toBe('Name');
    expect(schema[0].type).toBe('text');
    expect(schema[1].column).toBe('Age');
    expect(schema[1].type).toBe('number');
  });
});

describe('sql', () => {
  it('runs SQL queries', async () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const result = await engine.sql('SELECT * FROM data WHERE Age > 25');
    expect(result.count).toBe(2);
    expect(result.result[0].Name).toBe('Alice');
    expect(result.columnMeta).toHaveLength(3);
  });

  it('supports aggregation', async () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const result = await engine.sql('SELECT COUNT(*) as cnt FROM data');
    expect(result.result[0].cnt).toBe(3);
  });

  it('supports ORDER BY', async () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const result = await engine.sql('SELECT Name FROM data ORDER BY Age DESC');
    expect(result.result[0].Name).toBe('Charlie');
  });
});

describe('loadCSV', () => {
  it('replaces engine state', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    engine.loadCSV(`X,Y\n1,2\n`);
    expect(engine.getHeaders()).toEqual(['X', 'Y']);
    expect(engine.rowCount).toBe(1);
  });
});

describe('appendCSVLines', () => {
  it('appends new data lines', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const added = engine.appendCSVLines(['Diana,28,91']);
    expect(added).toBe(1);
    expect(engine.rowCount).toBe(4);
  });

  it('skips header and format rows', () => {
    const engine = CsvEngine.fromCSV(SAMPLE_CSV);
    const added = engine.appendCSVLines(['Name,Age,Score', ':---,:---:,:---:']);
    expect(added).toBe(0);
  });
});
