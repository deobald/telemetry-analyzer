import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import type { Row } from "./analysis.ts";

export function readRecords(path: string): Row[] {
  const raw = readFileSync(path === "-" ? 0 : path, "utf8").replace(/^\uFEFF/, "");
  const records = path.endsWith(".csv")
    ? parse(raw, { columns: true, skip_empty_lines: true })
    : /\.(ndjson|jsonl)$/.test(path)
      ? raw
          .split(/\r?\n/)
          .filter((line) => line.trim())
          .map((line) => JSON.parse(line))
      : JSON.parse(raw);
  if (!Array.isArray(records)) throw Error("Expected an array of records");
  return records;
}
