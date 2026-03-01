/**
 * Core CSV parsing and escaping — RFC 4180 compatible with formula-aware quoting.
 */

/** Escape a value for CSV output. Quotes values containing commas, quotes, newlines, or leading `=`. */
export function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n') || value.startsWith('=')) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return value;
}

/** Parse a single CSV line into an array of trimmed cell values. Handles quoted fields and escaped quotes. */
export function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}
