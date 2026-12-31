import { readFileSync } from "node:fs";
import { parse as parseCsv } from "csv-parse/sync";

const BYTE_ORDER_MARK = /^\uFEFF/;

/**
 * Reads an export into memory. The format follows the file name: `.csv` with a header row, `.ndjson` or `.jsonl`
 * with one object per line, and otherwise a JSON array. `-` reads a JSON array from standard input.
 */
export function readRecords(path: string): unknown[] {
  const text = readFileSync(path === "-" ? 0 : path, "utf8").replace(BYTE_ORDER_MARK, "");
  const records = parseExport(path, text);
  if (!Array.isArray(records)) throw Error("Expected an array of records");
  return records;
}

function parseExport(path: string, text: string): unknown {
  if (path.endsWith(".csv")) return parseCsv(text, { columns: true, skip_empty_lines: true });
  if (/\.(ndjson|jsonl)$/.test(path)) return parseLines(text);
  return JSON.parse(text);
}

function parseLines(text: string) {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
}
