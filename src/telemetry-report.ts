import type { GroupComparison } from "./group-comparison.ts";
import type { ObservationWindow } from "./observation-window.ts";

/** The result of one run: the current window, the optional baseline, and the comparison of their groups. */
export class TelemetryReport {
  readonly fieldNames: readonly string[];
  readonly current: ObservationWindow;
  readonly baseline?: ObservationWindow;
  readonly groups: readonly GroupComparison[];

  constructor(fieldNames: readonly string[], current: ObservationWindow, baseline?: ObservationWindow) {
    this.fieldNames = fieldNames;
    this.current = current;
    this.baseline = baseline;
    this.groups = current.compareWith(baseline);
  }

  /** Published JSON shape for `--json`. */
  toJSON() {
    return {
      fields: this.fieldNames,
      rows: this.current.rows,
      matched: this.current.matched,
      baselineRows: this.baseline?.rows,
      baselineMatched: this.baseline?.matched,
      groups: this.groups,
    };
  }
}
