import type { GroupComparison } from "./group-comparison.ts";
import type { GroupKey } from "./grouping.ts";
import type { TelemetryReport } from "./telemetry-report.ts";

const NOT_AVAILABLE = "—";
const COLUMNS = [
  "Window",
  "Rows",
  "Errors / observed",
  "Rate",
  "Timed",
  "p50",
  "p95",
  "Δ rows",
  "Δ rate (pp)",
  "Δ p95",
];

type Cell = string | number | null | undefined;

/** Renders a report as a Markdown table. Group values come from exported data, so they are escaped as text. */
export function renderMarkdown(report: TelemetryReport) {
  return [renderIntroduction(report), renderTableHeader(report), ...report.groups.map(renderGroupRow)].join("\n");
}

function renderIntroduction({ rows, matched, baselineRows, baselineMatched }: TelemetryReport) {
  const baseline = baselineRows === undefined ? "" : ` Baseline ${baselineMatched} of ${baselineRows}.`;
  return `# Telemetry\n\nMatched ${matched} of ${rows} rows.${baseline}`;
}

function renderTableHeader(report: TelemetryReport) {
  const groupColumn = report.fields.join(", ") || "Group";
  const columns = [groupColumn, ...COLUMNS];
  return `\n${renderRow(columns)}\n|${"---|".repeat(columns.length)}`;
}

function renderGroupRow(group: GroupComparison) {
  const stats = group.displayed;
  const change = group.change;
  return renderRow([
    renderKey(group.key),
    group.presence,
    stats.count,
    stats.observed ? `${stats.errors}/${stats.observed}` : NOT_AVAILABLE,
    stats.rate === null ? NOT_AVAILABLE : `${asPercentage(stats.rate)}%`,
    stats.timed,
    stats.p50,
    stats.p95,
    change?.count,
    change?.rate == null ? null : asPercentage(change.rate),
    change?.p95,
  ]);
}

function renderRow(cells: readonly Cell[]) {
  return `| ${cells.map((cell) => cell ?? NOT_AVAILABLE).join(" | ")} |`;
}

function renderKey(key: GroupKey) {
  return key.map((value) => escapeText(value ?? "(missing)")).join(", ") || "All";
}

/** Keeps exported values from breaking the table or rendering as links, images or emphasis. */
function escapeText(value: string) {
  return value.replace(/[\r\n]/g, " ").replace(/[\\|<>*_\x60[\]]/g, "\\$&");
}

/** Rates are fractions; a rate change is shown in percentage points. */
function asPercentage(fraction: number) {
  return (100 * fraction).toFixed(2);
}
