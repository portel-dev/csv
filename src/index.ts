/**
 * @portel/csv — CSV engine with formulas, format rows, and SQL queries.
 *
 * Implements the Photon CSV Format specification.
 */

// Main engine
export { CsvEngine } from './engine.js';

// CSV primitives
export { escapeCSV, parseCSVLine } from './csv.js';

// Cell addressing
export { numberToColumnName, columnNameToNumber, cellToIndex, rangeToIndices, resolveColumnIndex } from './cells.js';

// Format row
export { isFormatRow, parseFormatCell, buildFormatCell, buildFormatRow, initDefaultMeta } from './format.js';

// Query
export { parseCondition, matchCondition } from './query.js';

// Formulas
export { evaluateFormula, evaluateFunctions, splitFormulaArgs, safeEval, isVisualFormula, resolveRangeToStrings, resolveRangeToNumbers } from './formulas.js';
export type { FormulaContext } from './formulas.js';

// Charts
export { parseVisualFormula } from './charts.js';

// Tables
export { formatTable, formatFilteredTable } from './table.js';

// Types
export type {
  ColumnMeta,
  ChartDescriptor,
  CellIndex,
  RangeBounds,
  ParsedCondition,
  QueryResult,
  SqlResult,
  SchemaColumn,
  EngineSnapshot,
  CsvEngineOptions,
  ToCsvOptions,
} from './types.js';
