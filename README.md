# @portel/csv

A pure, zero-dependency CSV engine for JavaScript and TypeScript. Parse, query, mutate, and serialize CSV data with built-in formula evaluation, rich column metadata, and optional SQL support.

Implements the [Photon CSV Format](#photon-csv-format) — a backward-compatible extension to RFC 4180 that embeds column types, alignment, and formatting hints directly in the CSV file.

## Why?

Most CSV libraries stop at parsing. `@portel/csv` gives you a **stateful engine** that understands your data:

- Formulas like `=SUM(A1:A10)` evaluate at read time
- A format row tells consumers that column B is currency, right-aligned, 120px wide — no sidecar schema needed
- Query with simple conditions or full SQL
- Mutations are synchronous — set a cell, add a row, sort, resize — no I/O, no async
- Serialize back to CSV, typed objects, ASCII tables, or a full UI snapshot

```
:---,:---#:,:---$:
Product,Quantity,Price         ← standard CSV headers
Widget,42,9.99                 ← standard CSV data
Gadget,17,24.50
```

The first row is a **format row** — any CSV reader that doesn't understand it simply sees a row of dashes. Zero cost to ignore, rich metadata for tools that support it.

## Install

```bash
npm install @portel/csv
```

For SQL queries (optional):

```bash
npm install @portel/csv alasql
```

## Quick Start

### Parse and read

```typescript
import { CsvEngine } from '@portel/csv';

const engine = CsvEngine.fromCSV(`
Name,Age,Score
Alice,30,95
Bob,25,87
Charlie,35,72
`);

engine.getHeaders();       // ['Name', 'Age', 'Score']
engine.rowCount;           // 3
engine.evaluate(0, 1);     // '30'
engine.evaluateAll();      // [['Alice','30','95'], ['Bob','25','87'], ...]
```

### Mutate

All mutations are synchronous — no file I/O, no promises.

```typescript
engine.set('D1', '=SUM(B1:B3)');                          // formulas
engine.add({ Name: 'Diana', Age: '28', Score: '91' });    // add by column name
engine.push([['Eve', '22', '88'], ['Frank', '40', '76']]); // batch append
engine.update(2, { Score: '90' });                         // update row 2
engine.remove(3);                                          // remove row 3
engine.sort('Score', 'desc');                              // sort descending
engine.rename('A', 'FullName');                            // rename column
engine.fill('C1:C5', '0');                                 // fill range
engine.clear('B:B');                                       // clear column B
engine.resize(10, 5);                                      // resize grid
```

### Query

```typescript
// Simple conditions
const result = engine.query('Age > 25');
result.matchCount;    // 2
result.data;          // [['Alice','30','95'], ['Charlie','35','72']]
result.columnMeta;    // [{align:'left',type:'text'}, ...] — for formatting

// SQL (requires alasql)
const sql = engine.sql('SELECT Name, Score FROM data WHERE Score > 85 ORDER BY Score DESC');
sql.result;           // [{ Name: 'Alice', Score: 95 }, { Name: 'Bob', Score: 87 }]
sql.columnMeta;       // column metadata for display formatting
```

### Serialize

```typescript
engine.toCSV();                        // CSV text (with format row if present)
engine.toCSV({ formatRow: true });     // force format row
engine.toCSV({ formatRow: false });    // suppress format row
engine.toObjects();                    // [{ Name: 'Alice', Age: 30, Score: 95 }, ...]
engine.toTable();                      // ASCII markdown table
engine.snapshot('Updated data');       // full state for UI rendering
engine.schema();                       // column types and stats
```

### Format rows and column metadata

```typescript
const engine = CsvEngine.fromCSV(`
:---,---#:,:---$:
Product,Quantity,Price
Widget,42,9.99
`);

engine.getColumnMeta();
// [
//   { align: 'left',   type: 'text' },
//   { align: 'right',  type: 'number' },
//   { align: 'right',  type: 'currency' },
// ]

// Set formatting programmatically
engine.format('Quantity', { align: 'center', type: 'number' });

// Metadata travels with every result
const result = engine.query('Quantity > 10');
result.columnMeta[2].type;  // 'currency' — consumer can format as $9.99
```

> **Design note:** The library stores metadata but never applies display formatting. `type: 'currency'` is a hint — your UI decides whether to show `$9.99`, `€9,99`, or `9.99 USD`. This keeps the engine locale-agnostic.

### Standalone utilities

Every internal module is exported for direct use:

```typescript
import {
  // CSV primitives
  escapeCSV, parseCSVLine,

  // Cell addressing
  numberToColumnName, columnNameToNumber, cellToIndex, rangeToIndices,

  // Format rows
  isFormatRow, parseFormatCell, buildFormatCell, buildFormatRow,

  // Queries
  parseCondition, matchCondition,

  // Formulas
  evaluateFormula, isVisualFormula, parseVisualFormula,
} from '@portel/csv';
```

## Formulas

Cells starting with `=` are evaluated when read. The formula engine supports cell references in A1 notation, ranges, and these functions:

| Formula | Description | Example |
|---------|-------------|---------|
| `=SUM(range)` | Sum of numeric values | `=SUM(A1:A10)` |
| `=AVG(range)` | Average (alias: `AVERAGE`) | `=AVG(B1:B5)` |
| `=MAX(range)` | Maximum value | `=MAX(C1:C10)` |
| `=MIN(range)` | Minimum value | `=MIN(C1:C10)` |
| `=COUNT(range)` | Count of numeric values | `=COUNT(A:A)` |
| `=IF(cond, t, f)` | Conditional | `=IF(A1>10,"high","low")` |
| `=LEN(value)` | String length | `=LEN(A1)` |
| `=ABS(number)` | Absolute value | `=ABS(A1)` |
| `=ROUND(number, digits)` | Round to N decimal places | `=ROUND(A1, 2)` |
| `=CONCAT(a, b, ...)` | Concatenate values | `=CONCAT(A1, " ", B1)` |

### Visual formulas

These formulas return **chart descriptors** instead of scalar values. The engine resolves the data ranges; your UI renders the visualization.

| Formula | Descriptor Type | Example |
|---------|-----------------|---------|
| `=PIE(labels, values)` | Pie chart | `=PIE(A1:A5, B1:B5)` |
| `=BAR(labels, values)` | Bar chart | `=BAR(A1:A5, B1:B5)` |
| `=LINE(labels, values)` | Line chart | `=LINE(A1:A10, B1:B10)` |
| `=SPARKLINE(range)` | Sparkline | `=SPARKLINE(B1:B10)` |
| `=GAUGE(value, min, max)` | Gauge meter | `=GAUGE(B1, 0, 100)` |

Access chart data via `snapshot()`:

```typescript
const snap = engine.snapshot();
snap.charts;
// [{ cell: 'C1', type: 'pie', resolvedLabels: ['A','B'], resolvedValues: [10,20] }]
```

## Photon CSV Format

The Photon CSV Format is a backward-compatible extension to RFC 4180. An optional **format row** as the very first line encodes column metadata using a compact dash-based syntax inspired by Markdown table separators.

See the full specification: **[FORMAT.md](./FORMAT.md)**

### At a glance

```
  :---#w120+*:
  │ │  ││   ││
  │ │  ││   │└─ right/center align marker
  │ │  ││   └── required field
  │ │  ││ └──── wrap enabled
  │ │  │└────── width in pixels
  │ │  └─────── type indicator
  │ └────────── dashes (minimum 2)
  └──────────── left/center align marker
```

| Alignment | Pattern | Type | Char | Modifier | Syntax |
|-----------|---------|------|------|----------|--------|
| Left | `:---` | number | `#` | width | `w120` |
| Right | `---:` | currency | `$` | wrap | `+` |
| Center | `:---:` | percent | `%` | required | `*` |
| | | date | `D` | sort asc | `>` prefix |
| | | bool | `?` | sort desc | `<` prefix |
| | | markdown | `M` | | |
| | | longtext | `T` | | |

### Compatibility

| Reader | Behavior |
|--------|----------|
| Standard CSV parser | Sees format row as data — harmless |
| Excel / Google Sheets | Shows as text row with dashes |
| pandas | `skiprows=[0]` to skip |
| `@portel/csv` | Full metadata extraction |

## API Reference

### `CsvEngine`

#### Construction

```typescript
// Empty engine
new CsvEngine()
new CsvEngine({ headers: ['Name', 'Age'], defaultCols: 5 })

// From CSV text
CsvEngine.fromCSV(csvText: string): CsvEngine
```

#### Read

| Property / Method | Returns | Description |
|-------------------|---------|-------------|
| `rowCount` | `number` | Number of data rows |
| `colCount` | `number` | Number of columns |
| `getHeaders()` | `string[]` | Column headers (copy) |
| `getColumnMeta()` | `ColumnMeta[]` | Column metadata (copy) |
| `evaluate(row, col)` | `string` | Single cell evaluated value |
| `evaluateAll()` | `string[][]` | Full evaluated grid |
| `getRawCell(row, col)` | `string` | Raw cell content (formula string if any) |

#### Mutate

| Method | Signature | Returns |
|--------|-----------|---------|
| `set` | `(cell: string, value: string)` | `void` |
| `add` | `(values: Record<string, string>)` | `number` — 1-indexed row |
| `remove` | `(row: number)` | `void` |
| `update` | `(row: number, values: Record<string, string>)` | `string[]` — change descriptions |
| `push` | `(rows: (string[] \| Record<string, string>)[])` | `number` — rows added |
| `fill` | `(range: string, pattern: string)` | `void` |
| `clear` | `(range?: string)` | `void` |
| `resize` | `(rows?: number, cols?: number)` | `void` |
| `rename` | `(column: string, name: string)` | `string` — old name |
| `sort` | `(column: string, order?: 'asc' \| 'desc')` | `void` |
| `format` | `(column: string, opts: FormatOpts)` | `void` |

#### Query

| Method | Returns | Notes |
|--------|---------|-------|
| `query(where, limit?)` | `QueryResult` | Simple conditions: `>`, `<`, `=`, `!=`, `>=`, `<=`, `contains` |
| `sql(query)` | `SqlResult` | Full SQL — requires `alasql` peer dependency |

Both return `columnMeta` alongside results for display formatting.

#### Serialize

| Method | Returns | Description |
|--------|---------|-------------|
| `toCSV(options?)` | `string` | CSV text; `{ formatRow: true/false }` controls format row |
| `toObjects()` | `Record<string, any>[]` | Type-coerced objects (numbers auto-converted) |
| `toTable(range?)` | `string` | ASCII markdown table |
| `snapshot(message?)` | `EngineSnapshot` | Full state: data, formulas, charts, metadata |
| `schema()` | `SchemaColumn[]` | Column types and statistics |

#### Data loading

| Method | Description |
|--------|-------------|
| `loadCSV(csvText)` | Replace engine state from CSV text |
| `appendCSVLines(lines)` | Append parsed lines, skipping headers/format rows |

### Types

```typescript
interface ColumnMeta {
  align: string;           // 'left' | 'right' | 'center'
  type: string;            // 'text' | 'number' | 'currency' | 'percent' | 'date' | 'bool' | 'select' | 'formula' | 'markdown' | 'longtext'
  width?: number;          // column width in pixels
  required?: boolean;
  sort?: string;           // 'asc' | 'desc'
  wrap?: boolean;
}

interface EngineSnapshot {
  table: string;           // ASCII table
  data: string[][];        // evaluated values (non-empty rows)
  formulas: Record<string, string>;  // cell → raw formula
  headers: string[];
  columnMeta: ColumnMeta[];
  charts: ChartDescriptor[];
  message: string;
  rows: number;
  cols: number;
}

interface QueryResult {
  table: string;
  data: string[][];
  headers: string[];
  columnMeta: ColumnMeta[];
  message: string;
  matchCount: number;
}

interface SqlResult {
  result: any;
  columnMeta: ColumnMeta[];
  count: number;
  message: string;
}

interface ChartDescriptor {
  cell: string;
  type: 'pie' | 'bar' | 'line' | 'sparkline' | 'gauge';
  labelRange?: string;
  valueRange?: string;
  resolvedLabels: string[];
  resolvedValues: number[];
  min?: number;
  max?: number;
}
```

## Design Decisions

**Pure library.** No file I/O, no `fs`, no `fetch`, no async. The engine operates on strings in, strings out. Wrap it with your own persistence layer.

**Metadata, not rendering.** Column types and alignment are stored and returned but never applied as display formatting. `type: 'currency'` means "this column holds currency" — your UI or formatter decides how to render it.

**alasql is optional.** Most users just need CSV + formulas. SQL is a power feature behind an optional peer dependency. Calling `sql()` without alasql installed throws a clear error message, not a cryptic module-not-found.

**Format rows are preserved.** `fromCSV → mutate → toCSV` round-trips the format row. If you set formatting programmatically, `toCSV()` auto-includes a format row.

## License

MIT
