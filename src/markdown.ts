import type { Query, Window } from "./analysis.ts";

export function markdown(
  current: Window,
  previous: Window | undefined,
  query: Query,
  groups: ReturnType<Window["compare"]>,
) {
  const lines: string[] = [];
  lines.push(
    "# Telemetry\n\nMatched " +
      current.matched +
      " of " +
      current.rows +
      " rows." +
      (previous ? ` Baseline ${previous.matched} of ${previous.rows}.` : ""),
  );
  lines.push(
    "\n| " +
      (query.fields.join(", ") || "Group") +
      " | Window | Rows | Errors / observed | Rate | Timed | p50 | p95 | Δ rows | Δ rate (pp) | Δ p95 |\n|---|---|---|---|---|---|---|---|---|---|---|",
  );
  for (const group of groups) {
    const stats = group.count === undefined ? group.baseline : group;
    if (!stats) throw Error("Missing group statistics");
    const key =
      group.key
        .map((x) => (x ?? "(missing)").replace(/[\r\n]/g, " ").replace(/[\\|<>*_\x60[\]]/g, "\\$&"))
        .join(", ") || "All";
    lines.push(
      "| " +
        [
          key,
          group.state,
          stats.count,
          stats.observed ? `${stats.errors}/${stats.observed}` : "—",
          stats.rate == null ? "—" : `${(100 * stats.rate).toFixed(2)}%`,
          stats.timed,
          stats.p50,
          stats.p95,
          group.change?.count,
          group.change?.rate == null ? null : (group.change.rate * 100).toFixed(2),
          group.change?.p95,
        ]
          .map((x) => x ?? "—")
          .join(" | ") +
        " |",
    );
  }
  return lines.join("\n");
}
