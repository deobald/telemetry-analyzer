#!/usr/bin/env node
import { readFileSync as readPackage } from "node:fs";
import { parseArgs } from "node:util";
import { Window } from "./analysis.ts";
import { markdown } from "./markdown.ts";
import { readRecords } from "./records.ts";

async function main() {
  if (process.argv.length === 3 && process.argv[2] === "--version")
    return console.log(JSON.parse(readPackage(new URL("../package.json", import.meta.url), "utf8")).version);

  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean" },
      normalize: { type: "string" },
      group: { type: "string" },
      status: { type: "string" },
      errors: { type: "string" },
      duration: { type: "string" },
      where: { type: "string", multiple: true },
      baseline: { type: "string" },
      json: { type: "boolean" },
    },
  });
  if (values.help)
    return console.log(
      "telemetry-analyzer FILE [--group field,...] [--normalize field] [--status field --errors error,failed] [--duration field] [--where key=value] [--baseline FILE] [--json]",
    );
  if (positionals.length !== 1) throw Error("Supply one input file. See --help");
  const q = {
    normalize: values.normalize,
    fields: values.group?.split(",") ?? [],
    status: values.status,
    errors: (values.errors ?? "error,failed").split(","),
    duration: values.duration,
    filters: values.where ?? [],
  };
  if (values.normalize && !q.fields.includes(values.normalize)) throw Error("Normalize a grouping field");
  if (q.filters.some((f) => f.indexOf("=") < 1)) throw Error("Expected --where key=value");
  const current = Window.collect(readRecords(positionals[0]), q);
  const previous = values.baseline ? Window.collect(readRecords(values.baseline), q) : undefined;
  const groups = current.compare(previous);
  const summary = {
    fields: q.fields,
    rows: current.rows,
    matched: current.matched,
    baselineRows: previous?.rows,
    baselineMatched: previous?.matched,
    groups,
  };
  if (values.json) return console.log(JSON.stringify(summary, null, 2));
  console.log(markdown(current, previous, q, groups));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
