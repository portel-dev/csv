/**
 * CsvEngine — Stateful CSV engine composing all modules.
 *
 * Pure library class: no file I/O, no async, no side effects.
 * The photon wraps this with load/save/emit/watch.
 */

import type {
  ColumnMeta, ChartDescriptor, CsvEngineOptions, ToCsvOptions,
  EngineSnapshot, QueryResult, SqlResult, SchemaColumn, ParsedCondition,
} from './types.js';
import { escapeCSV, parseCSVLine } from './csv.js';
import { numberToColumnName, columnNameToNumber, cellToIndex, rangeToIndices, resolveColumnIndex } from './cells.js';
import { isFormatRow, parseFormatCell, buildFormatRow, initDefaultMeta } from './format.js';
import { evaluateFormula, isVisualFormula, type FormulaContext } from './formulas.js';
import { parseVisualFormula } from './charts.js';
import { parseCondition, matchCondition } from './query.js';
import { formatTable, formatFilteredTable } from './table.js';

export class CsvEngine {
  private cells: string[][] = [];
  private headers: string[] = [];
  private columnMeta: ColumnMeta[] = [];
  private hasFormatRow = false;
  private metaCustomized = false;
  private _rowCount = 0;
  private _colCount = 0;

  constructor(options?: CsvEngineOptions) {
    const cols = options?.defaultCols ?? 10;
    this.headers = options?.headers ?? Array.from({ length: cols }, (_, i) => numberToColumnName(i));
    this._colCount = this.headers.length;
    this.columnMeta = options?.columnMeta ?? initDefaultMeta(this._colCount);
    this._rowCount = 0;
  }

  /** Create an engine from CSV text. */
  static fromCSV(csvText: string): CsvEngine {
    const engine = new CsvEngine({ defaultCols: 0 });
    engine._loadFromCSV(csvText);
    return engine;
  }

  private _loadFromCSV(csvText: string): void {
    const lines = csvText.split('\n').filter(l => l.length > 0);
    if (lines.length === 0) {
      this._colCount = 10;
      this.headers = Array.from({ length: 10 }, (_, i) => numberToColumnName(i));
      this.columnMeta = initDefaultMeta(10);
      return;
    }

    const firstRow = parseCSVLine(lines[0]);
    let dataStart: number;

    if (isFormatRow(firstRow)) {
      this.hasFormatRow = true;
      this.columnMeta = firstRow.map(c => parseFormatCell(c));
      this.headers = lines.length > 1 ? parseCSVLine(lines[1]) : firstRow.map((_, i) => numberToColumnName(i));
      dataStart = 2;
    } else {
      this.hasFormatRow = false;
      this.headers = firstRow;
      dataStart = 1;
    }

    this._colCount = this.headers.length;
    this._rowCount = lines.length - dataStart;
    this.cells = [];

    for (let i = dataStart; i < lines.length; i++) {
      const row = parseCSVLine(lines[i]);
      while (row.length < this._colCount) row.push('');
      this.cells.push(row);
    }

    if (!this.hasFormatRow || this.columnMeta.length < this._colCount) {
      while (this.columnMeta.length < this._colCount) {
        this.columnMeta.push({ align: 'left', type: 'text' });
      }
    }
  }

  // --- Read ---

  get rowCount(): number { return this.cells.length; }
  get colCount(): number { return this._colCount; }

  getHeaders(): string[] { return [...this.headers]; }
  getColumnMeta(): ColumnMeta[] { return this.columnMeta.map(m => ({ ...m })); }
  getRawCell(row: number, col: number): string { return this.cells[row]?.[col] ?? ''; }
  getCells(): string[][] { return this.cells.map(r => [...r]); }
  getHasFormatRow(): boolean { return this.hasFormatRow; }
  getMetaCustomized(): boolean { return this.metaCustomized; }

  /** Evaluate a single cell, resolving formulas. */
  evaluate(row: number, col: number): string {
    const raw = this.cells[row]?.[col] ?? '';
    if (!raw.startsWith('=')) return raw;
    const ctx = this._formulaContext();
    const result = evaluateFormula(raw.substring(1), ctx, row, col);
    return String(result);
  }

  /** Evaluate all cells, returning a grid of computed values. */
  evaluateAll(): string[][] {
    const result: string[][] = [];
    for (let r = 0; r < this.cells.length; r++) {
      const row: string[] = [];
      for (let c = 0; c < this._colCount; c++) {
        row.push(this.evaluate(r, c));
      }
      result.push(row);
    }
    return result;
  }

  // --- Mutate ---

  /** Set a single cell value. */
  set(cell: string, value: string): void {
    const { row, col } = cellToIndex(cell);
    this._ensureCapacity(row, col);
    this.cells[row][col] = String(value);
  }

  /** Add a row using column name → value mapping. */
  add(values: Record<string, string>): number {
    let targetRow = this.cells.length;
    for (let r = 0; r < this.cells.length; r++) {
      if (this.cells[r].every(v => v === '')) {
        targetRow = r;
        break;
      }
    }

    this._ensureCapacity(targetRow, this._colCount - 1);

    for (const [colName, value] of Object.entries(values)) {
      const colIndex = resolveColumnIndex(colName, this.headers);
      if (colIndex >= 0) {
        this._ensureCapacity(targetRow, colIndex);
        this.cells[targetRow][colIndex] = String(value);
      }
    }
    return targetRow + 1; // 1-indexed row number
  }

  /** Remove a row (1-indexed). */
  remove(row: number): void {
    const idx = row - 1;
    if (idx < 0 || idx >= this.cells.length) {
      throw new Error(`Row ${row} does not exist`);
    }
    this.cells.splice(idx, 1);
    this._rowCount = this.cells.length;
  }

  /** Update fields in a row (1-indexed). */
  update(row: number, values: Record<string, string>): string[] {
    const idx = row - 1;
    if (idx < 0 || idx >= this.cells.length) {
      throw new Error(`Row ${row} does not exist`);
    }

    const changes: string[] = [];
    for (const [colName, value] of Object.entries(values)) {
      const colIndex = resolveColumnIndex(colName, this.headers);
      this._ensureCapacity(idx, colIndex);
      const old = this.evaluate(idx, colIndex);
      this.cells[idx][colIndex] = String(value);
      changes.push(`${colName}: ${old} -> ${this.evaluate(idx, colIndex)}`);
    }
    return changes;
  }

  /** Batch-append rows. Each row is an array of values or a column→value object. */
  push(rows: (string[] | Record<string, string>)[]): number {
    let added = 0;
    for (const row of rows) {
      const targetRow = this.cells.length;
      this._ensureCapacity(targetRow, this._colCount - 1);

      if (Array.isArray(row)) {
        for (let c = 0; c < row.length && c < this._colCount; c++) {
          this.cells[targetRow][c] = String(row[c]);
        }
      } else {
        for (const [colName, value] of Object.entries(row)) {
          const colIndex = resolveColumnIndex(colName, this.headers);
          if (colIndex >= 0) {
            this._ensureCapacity(targetRow, colIndex);
            this.cells[targetRow][colIndex] = String(value);
          }
        }
      }
      added++;
    }
    return added;
  }

  /** Fill a range with a repeating pattern of values. */
  fill(range: string, pattern: string): void {
    const { startRow, startCol, endRow, endCol } = rangeToIndices(range, this.cells.length - 1);
    const values = pattern.split(',').map(v => v.trim());

    let idx = 0;
    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        this._ensureCapacity(r, c);
        this.cells[r][c] = values[idx % values.length];
        idx++;
      }
    }
  }

  /** Clear all cells or a specific range. */
  clear(range?: string): void {
    if (range) {
      const { startRow, startCol, endRow, endCol } = rangeToIndices(range, this.cells.length - 1);
      for (let r = startRow; r <= endRow && r < this.cells.length; r++) {
        for (let c = startCol; c <= endCol && c < this._colCount; c++) {
          this.cells[r][c] = '';
        }
      }
    } else {
      this.cells = [];
      this._rowCount = 0;
    }
  }

  /** Resize the grid. */
  resize(rows?: number, cols?: number): void {
    if (rows !== undefined) {
      while (this.cells.length < rows) {
        this.cells.push(new Array(this._colCount).fill(''));
      }
      if (rows < this.cells.length) {
        this.cells.length = rows;
      }
      this._rowCount = this.cells.length;
    }

    if (cols !== undefined) {
      if (cols > this._colCount) {
        for (const r of this.cells) {
          while (r.length < cols) r.push('');
        }
        while (this.headers.length < cols) {
          this.headers.push(numberToColumnName(this.headers.length));
        }
      } else {
        for (const r of this.cells) r.length = cols;
        this.headers.length = cols;
      }
      this._colCount = cols;
    }
  }

  /** Rename a column header. */
  rename(column: string, name: string): string {
    const colIndex = resolveColumnIndex(column, this.headers);
    if (colIndex < 0 || colIndex >= this._colCount) {
      throw new Error(`Unknown column: ${column}`);
    }
    const old = this.headers[colIndex];
    this.headers[colIndex] = name;
    return old;
  }

  /** Sort rows by a column. */
  sort(column: string, order?: string): void {
    const colIndex = resolveColumnIndex(column, this.headers);
    if (colIndex < 0 || colIndex >= this._colCount) {
      throw new Error(`Unknown column: ${column}`);
    }

    const direction = order === 'desc' ? -1 : 1;
    const evaluated = this.evaluateAll();

    const indices = Array.from({ length: this.cells.length }, (_, i) => i);
    indices.sort((a, b) => {
      const va = evaluated[a][colIndex];
      const vb = evaluated[b][colIndex];
      if (va === '' && vb === '') return 0;
      if (va === '') return 1;
      if (vb === '') return -1;
      const na = Number(va);
      const nb = Number(vb);
      if (!isNaN(na) && !isNaN(nb)) return (na - nb) * direction;
      return va < vb ? -1 * direction : va > vb ? 1 * direction : 0;
    });

    this.cells = indices.map(i => this.cells[i]);
  }

  /** Set column formatting. */
  format(column: string, opts: { align?: string; type?: string; width?: number; wrap?: boolean }): void {
    const colIndex = resolveColumnIndex(column, this.headers);
    if (colIndex < 0 || colIndex >= this._colCount) {
      throw new Error(`Unknown column: ${column}`);
    }

    const meta = this.columnMeta[colIndex];
    if (opts.align && ['left', 'right', 'center'].includes(opts.align)) meta.align = opts.align;
    if (opts.type) meta.type = opts.type;
    if (opts.width !== undefined) meta.width = opts.width;
    if (opts.wrap !== undefined) meta.wrap = opts.wrap;

    this.metaCustomized = true;
  }

  // --- Query ---

  /** Filter rows by a simple condition string. */
  query(where: string, limit?: number): QueryResult {
    const { col, op, value } = parseCondition(where);
    const colIndex = resolveColumnIndex(col, this.headers);

    if (colIndex < 0 || colIndex >= this._colCount) {
      throw new Error(`Unknown column: ${col}`);
    }

    const evaluated = this.evaluateAll();
    const matching: number[] = [];
    for (let r = 0; r < evaluated.length; r++) {
      if (evaluated[r].every(v => v === '')) continue;
      if (matchCondition(evaluated[r][colIndex], op, value)) {
        matching.push(r);
        if (limit && matching.length >= limit) break;
      }
    }

    const filteredData = matching.map(r => [...evaluated[r]]);
    const table = formatFilteredTable(evaluated, this.headers, this.columnMeta, this._colCount, matching);

    return {
      table,
      data: filteredData,
      headers: [...this.headers],
      columnMeta: this.columnMeta.map(m => ({ ...m })),
      message: `Found ${matching.length} row(s) matching "${where}"`,
      matchCount: matching.length,
    };
  }

  /** Run a SQL query. Requires alasql as a peer dependency. */
  async sql(queryStr: string): Promise<SqlResult> {
    let alasql: any;
    try {
      const mod = await import('alasql');
      alasql = mod.default ?? mod;
    } catch {
      throw new Error(
        'SQL queries require the "alasql" package. Install it with: npm install alasql'
      );
    }

    const rows = this.toObjects();
    const rewritten = queryStr.replace(/\bFROM\s+data\b/gi, 'FROM ?');
    const result = alasql(rewritten, [rows]);
    return {
      result,
      columnMeta: this.columnMeta.map(m => ({ ...m })),
      count: Array.isArray(result) ? result.length : 1,
      message: `Query returned ${Array.isArray(result) ? result.length : 1} result(s)`,
    };
  }

  // --- Serialize ---

  /** Serialize to CSV text. */
  toCSV(options?: ToCsvOptions): string {
    // Trim trailing empty rows
    let lastDataRow = -1;
    for (let r = this.cells.length - 1; r >= 0; r--) {
      if (this.cells[r].some(v => v !== '')) {
        lastDataRow = r;
        break;
      }
    }

    const rows = this.cells.slice(0, lastDataRow + 1);
    const csvLines: string[] = [];

    const writeFormatRow = options?.formatRow ?? (this.hasFormatRow || this.metaCustomized);
    if (writeFormatRow) {
      csvLines.push(buildFormatRow(this.columnMeta).join(','));
    }

    csvLines.push(this.headers.map(h => escapeCSV(h)).join(','));
    for (const row of rows) {
      csvLines.push(row.map(v => escapeCSV(v)).join(','));
    }
    return csvLines.join('\n') + '\n';
  }

  /** Convert to array of typed objects, with auto-coercion for numeric columns. */
  toObjects(): Record<string, any>[] {
    const evaluated = this.evaluateAll();
    const rows: Record<string, any>[] = [];

    for (const row of evaluated) {
      if (row.every(v => v === '')) continue;
      const obj: Record<string, any> = {};
      for (let c = 0; c < this.headers.length; c++) {
        const raw = row[c] ?? '';
        const meta = this.columnMeta[c];
        if (meta && ['number', 'currency', 'percent'].includes(meta.type)) {
          const cleaned = raw.replace(/[$%,]/g, '');
          const num = Number(cleaned);
          obj[this.headers[c]] = isNaN(num) ? raw : num;
        } else {
          const num = Number(raw);
          obj[this.headers[c]] = raw !== '' && !isNaN(num) ? num : raw;
        }
      }
      rows.push(obj);
    }
    return rows;
  }

  /** Format as an ASCII markdown table. */
  toTable(range?: string): string {
    const evaluated = this.evaluateAll();
    if (range) {
      const { startRow, startCol, endRow, endCol } = rangeToIndices(range, this.cells.length - 1);
      return formatTable(evaluated, this.headers, this.columnMeta, this._colCount, startRow, endRow, startCol, endCol);
    }
    return formatTable(evaluated, this.headers, this.columnMeta, this._colCount);
  }

  /** Get a full engine state snapshot for UI rendering. */
  snapshot(message?: string): EngineSnapshot {
    const evaluated = this.evaluateAll();

    const data: string[][] = [];
    for (const row of evaluated) {
      if (row.some(v => v !== '')) data.push([...row]);
    }

    const formulas: Record<string, string> = {};
    const charts: ChartDescriptor[] = [];
    const ctx = this._formulaContext();

    for (let r = 0; r < this.cells.length; r++) {
      for (let c = 0; c < this._colCount; c++) {
        const raw = this.cells[r][c];
        if (raw?.startsWith('=')) {
          formulas[this.headers[c] + (r + 1)] = raw;
          const formulaBody = raw.substring(1);
          if (isVisualFormula(formulaBody)) {
            const chart = parseVisualFormula(formulaBody, r, c, ctx);
            if (chart) charts.push(chart);
          }
        }
      }
    }

    return {
      table: formatTable(evaluated, this.headers, this.columnMeta, this._colCount),
      data,
      formulas,
      headers: [...this.headers],
      columnMeta: this.columnMeta.map(m => ({ ...m })),
      charts,
      message: message ?? '',
      rows: this.cells.length,
      cols: this._colCount,
    };
  }

  /** Get column schema with type detection. */
  schema(): SchemaColumn[] {
    const evaluated = this.evaluateAll();
    return this.headers.map((h, i) => {
      const values = evaluated.map(r => r[i]).filter(v => v !== '');
      const numericCount = values.filter(v => !isNaN(Number(v))).length;
      const detectedType = values.length === 0 ? 'empty' : numericCount > values.length / 2 ? 'number' : 'text';
      const meta = this.columnMeta[i] || { align: 'left', type: 'text' };
      return {
        column: h,
        type: meta.type !== 'text' ? meta.type : detectedType,
        align: meta.align,
        nonEmpty: values.length,
        total: evaluated.length,
      };
    });
  }

  /** Load CSV data from text (replaces current state). */
  loadCSV(csvText: string): void {
    this.cells = [];
    this.headers = [];
    this.columnMeta = [];
    this.hasFormatRow = false;
    this.metaCustomized = false;
    this._loadFromCSV(csvText);
  }

  /** Append parsed CSV rows, skipping headers and format rows. */
  appendCSVLines(lines: string[]): number {
    let added = 0;
    for (const line of lines) {
      const values = parseCSVLine(line);
      if (values.length === this.headers.length && values.every((v, i) => v === this.headers[i])) continue;
      if (isFormatRow(values)) continue;

      const targetRow = this.cells.length;
      this._ensureCapacity(targetRow, Math.max(this._colCount - 1, values.length - 1));
      for (let c = 0; c < values.length; c++) {
        this.cells[targetRow][c] = values[c];
      }
      added++;
    }
    this._rowCount = this.cells.length;
    return added;
  }

  // --- Internal ---

  private _ensureCapacity(row: number, col: number): void {
    while (this.cells.length <= row) {
      this.cells.push(new Array(this._colCount).fill(''));
    }
    this._rowCount = this.cells.length;
    if (col >= this._colCount) {
      const newColCount = col + 1;
      for (const r of this.cells) {
        while (r.length < newColCount) r.push('');
      }
      while (this.headers.length < newColCount) {
        this.headers.push(numberToColumnName(this.headers.length));
      }
      while (this.columnMeta.length < newColCount) {
        this.columnMeta.push({ align: 'left', type: 'text' });
      }
      this._colCount = newColCount;
    }
  }

  private _formulaContext(): FormulaContext {
    const self = this;
    return {
      cells: self.cells,
      headers: self.headers,
      colCount: self._colCount,
      evaluate: (r, c) => self.evaluate(r, c),
    };
  }
}
