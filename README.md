# @portel/csv

A CSV engine with formulas, format rows, and SQL queries. Implements the [Photon CSV Format](https://github.com/portel-dev/photon/blob/main/docs/reference/CSV-FORMAT.md) specification.

## Features

- **RFC 4180** parsing with formula-aware quoting
- **Format rows** — embed column types, alignment, width, and wrapping in the CSV itself
- **Formula engine** — SUM, AVG, MAX, MIN, COUNT, IF, LEN, ABS, ROUND, CONCAT
- **Visual formulas** — PIE, BAR, LINE, SPARKLINE, GAUGE chart descriptors
- **Cell references** — A1 notation, ranges (A1:B5), column ranges (A:C)
- **Query** — simple conditions (`Age > 25`, `Name contains Ali`)
- **SQL** — full SQL via [alasql](https://github.com/AlaSQL/alasql) (optional peer dependency)
- **ASCII tables** — markdown-formatted table output
- **Zero dependencies** — pure library, no I/O, no side effects

## Install

```bash
npm install @portel/csv
```

For SQL support:

```bash
npm install @portel/csv alasql
```

## Quick Start

```typescript
import { CsvEngine } from '@portel/csv';

// Parse CSV
const engine = CsvEngine.fromCSV(`
Name,Age,Score
Alice,30,95
Bob,25,87
Charlie,35,72
`);

// Read data
console.log(engine.getHeaders());    // ['Name', 'Age', 'Score']
console.log(engine.evaluate(0, 1));  // '30'
console.log(engine.toTable());       // ASCII markdown table

// Mutate
engine.set('D1', '=SUM(B1:B3)');
engine.add({ Name: 'Diana', Age: '28', Score: '91' });
engine.sort('Score', 'desc');

// Query
const result = engine.query('Age > 25');
console.log(result.matchCount); // 3

// SQL (requires alasql)
const sql = engine.sql('SELECT Name FROM data WHERE Score > 85 ORDER BY Score DESC');
console.log(sql.result); // [{ Name: 'Alice' }, { Name: 'Diana' }, { Name: 'Bob' }]

// Serialize
const csv = engine.toCSV();
const objects = engine.toObjects();
const snapshot = engine.snapshot('Updated');
```

## Photon CSV Format

An optional format row as the first line encodes column metadata:

```csv
:---,:---#:,:---$:
Product,Quantity,Price
Widget,42,9.99
Gadget,17,24.50
```

### Alignment

| Pattern | Alignment |
|---------|-----------|
| `:---` | Left |
| `---:` | Right |
| `:---:` | Center |

### Type Indicators

| Char | Type | Char | Type |
|------|------|------|------|
| `#` | number | `?` | bool |
| `$` | currency | `=` | select |
| `%` | percent | `~` | formula |
| `D` | date | `M` | markdown |
| | | `T` | longtext |

### Modifiers

| Modifier | Meaning |
|----------|---------|
| `w{N}` | Width in pixels |
| `+` | Text wrapping |
| `*` | Required field |
| `>` prefix | Sort ascending |
| `<` prefix | Sort descending |

Example: `:---M+w200*:` = centered, markdown, wrapped, 200px, required.

## API Reference

### `CsvEngine`

#### Construction

```typescript
new CsvEngine(options?)
// options.headers: string[]     — column headers
// options.columnMeta: ColumnMeta[] — column metadata
// options.defaultCols: number   — default column count (10)

CsvEngine.fromCSV(csvText: string): CsvEngine
```

#### Read

| Method | Returns | Description |
|--------|---------|-------------|
| `rowCount` | `number` | Number of data rows |
| `colCount` | `number` | Number of columns |
| `getHeaders()` | `string[]` | Column headers |
| `getColumnMeta()` | `ColumnMeta[]` | Column metadata |
| `evaluate(row, col)` | `string` | Evaluated cell value |
| `evaluateAll()` | `string[][]` | Full evaluated grid |

#### Mutate

All mutations are synchronous — no I/O.

| Method | Description |
|--------|-------------|
| `set(cell, value)` | Set cell by A1 reference |
| `add(values)` | Add row by column name map |
| `remove(row)` | Remove row (1-indexed) |
| `update(row, values)` | Update fields in a row |
| `push(rows)` | Batch-append rows |
| `fill(range, pattern)` | Fill range with repeating values |
| `clear(range?)` | Clear cells or range |
| `resize(rows?, cols?)` | Resize grid |
| `rename(column, name)` | Rename column header |
| `sort(column, order?)` | Sort by column |
| `format(column, opts)` | Set column formatting |

#### Query

```typescript
engine.query('Age > 25', limit?): QueryResult
engine.sql('SELECT * FROM data WHERE Age > 25'): SqlResult  // requires alasql
```

#### Serialize

| Method | Returns | Description |
|--------|---------|-------------|
| `toCSV(options?)` | `string` | CSV text with optional format row |
| `toObjects()` | `object[]` | Type-coerced row objects |
| `toTable(range?)` | `string` | ASCII markdown table |
| `snapshot(message?)` | `EngineSnapshot` | Full state for UI rendering |
| `schema()` | `SchemaColumn[]` | Column types and stats |

### Standalone Exports

All internal modules are exported for direct use:

```typescript
import { escapeCSV, parseCSVLine } from '@portel/csv';
import { numberToColumnName, cellToIndex, rangeToIndices } from '@portel/csv';
import { isFormatRow, parseFormatCell, buildFormatCell } from '@portel/csv';
import { parseCondition, matchCondition } from '@portel/csv';
import { isVisualFormula, parseVisualFormula } from '@portel/csv';
```

## Formulas

Cells starting with `=` are evaluated as formulas:

| Formula | Description | Example |
|---------|-------------|---------|
| `SUM(range)` | Sum | `=SUM(A1:A10)` |
| `AVG(range)` | Average | `=AVG(B1:B5)` |
| `MAX(range)` | Maximum | `=MAX(C1:C10)` |
| `MIN(range)` | Minimum | `=MIN(C1:C10)` |
| `COUNT(range)` | Count | `=COUNT(A1:A10)` |
| `IF(cond, t, f)` | Conditional | `=IF(A1>10,"high","low")` |
| `LEN(text)` | Length | `=LEN(A1)` |
| `ABS(num)` | Absolute | `=ABS(A1)` |
| `ROUND(num, d)` | Round | `=ROUND(A1,2)` |
| `CONCAT(a,b,...)` | Join | `=CONCAT(A1," ",B1)` |

Visual formulas return chart descriptors:

| Formula | Chart |
|---------|-------|
| `PIE(labels, values)` | Pie chart |
| `BAR(labels, values)` | Bar chart |
| `LINE(labels, values)` | Line chart |
| `SPARKLINE(range)` | Sparkline |
| `GAUGE(val, min, max)` | Gauge |

## License

MIT
