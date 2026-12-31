import type { ObservationWindow } from "./observation-window.ts";

export type TelemetryReport = ReturnType<typeof buildReport>;

/** JSON and Markdown share one comparison, including groups seen only in the baseline. */
export function buildReport(fields: readonly string[], current: ObservationWindow, baseline?: ObservationWindow) {
  return {
    fields,
    rows: current.rows,
    matched: current.matched,
    baselineRows: baseline?.rows,
    baselineMatched: baseline?.matched,
    groups: current.compareWith(baseline),
  };
}
