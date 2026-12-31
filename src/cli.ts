#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { FieldFilter } from "./field-filter.ts";
import { Grouping } from "./grouping.ts";
import { renderMarkdown } from "./markdown.ts";
import { DurationField, OutcomeField } from "./observation.ts";
import { ObservationWindow } from "./observation-window.ts";
import { readRecords } from "./records.ts";
import { TelemetryQuery } from "./telemetry-query.ts";
import { TelemetryReport } from "./telemetry-report.ts";

const USAGE =
  "telemetry-analyzer FILE [--group field,...] [--normalize field] [--status field --errors error,failed] [--duration field] [--where key=value] [--baseline FILE] [--json]";

const DEFAULT_ERROR_VALUES = "error,failed";

type Arguments = ReturnType<typeof parseArguments>;

function parseArguments() {
  return parseArgs({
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
}

function buildQuery({ values }: Arguments) {
  const grouping = new Grouping(values.group?.split(",") ?? [], values.normalize);
  const filters = (values.where ?? []).map((condition) => FieldFilter.parse(condition));
  const errorValues = (values.errors ?? DEFAULT_ERROR_VALUES).split(",");
  const outcome = values.status ? new OutcomeField(values.status, errorValues) : undefined;
  const duration = values.duration ? new DurationField(values.duration) : undefined;
  return new TelemetryQuery({ grouping, filters, outcome, duration });
}

function packageVersion() {
  return JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
}

function main() {
  if (process.argv.length === 3 && process.argv[2] === "--version") return console.log(packageVersion());

  const args = parseArguments();
  if (args.values.help) return console.log(USAGE);
  if (args.positionals.length !== 1) throw Error("Supply one input file. See --help");

  const query = buildQuery(args);
  const current = ObservationWindow.collect(readRecords(args.positionals[0]), query);
  const baseline = args.values.baseline
    ? ObservationWindow.collect(readRecords(args.values.baseline), query)
    : undefined;
  const report = new TelemetryReport(query.grouping.fieldNames, current, baseline);
  console.log(args.values.json ? JSON.stringify(report, null, 2) : renderMarkdown(report));
}

try {
  main();
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
