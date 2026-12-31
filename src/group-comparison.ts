import type { GroupSummary } from "./group-statistics.ts";
import type { GroupKey } from "./grouping.ts";

/**
 * Where a group was seen. Without a baseline every group is `current`. With one, a group is `matched` in both
 * windows, `new` in the current window only, or `baseline only`.
 */
export type WindowPresence = "current" | "matched" | "new" | "baseline only";

/** Current minus baseline. A rate or p95 change is null when either window lacks that measurement. */
export type GroupChange = { count: number; rate: number | null; p95: number | null };

/** One group across the current window and an optional baseline. */
export class GroupComparison {
  readonly key: GroupKey;
  readonly presence: WindowPresence;
  readonly current?: GroupSummary;
  readonly baseline?: GroupSummary;

  constructor(key: GroupKey, comparing: boolean, current?: GroupSummary, baseline?: GroupSummary) {
    this.key = key;
    this.current = current;
    this.baseline = baseline;
    this.presence = presenceOf(comparing, current, baseline);
  }

  /** The statistics to display: the current window's, or the baseline's for a group that disappeared. */
  get displayed(): GroupSummary {
    const summary = this.current ?? this.baseline;
    if (!summary) throw Error("Missing group statistics");
    return summary;
  }

  get change(): GroupChange | null {
    if (!this.current || !this.baseline) return null;
    return {
      count: this.current.count - this.baseline.count,
      rate: difference(this.current.rate, this.baseline.rate),
      p95: difference(this.current.p95, this.baseline.p95),
    };
  }

  /** Published JSON shape: the current statistics sit beside the key, and the baseline is nested. */
  toJSON() {
    return { key: this.key, state: this.presence, ...this.current, baseline: this.baseline, change: this.change };
  }
}

function presenceOf(comparing: boolean, current?: GroupSummary, baseline?: GroupSummary): WindowPresence {
  if (!comparing) return "current";
  if (!current) return "baseline only";
  return baseline ? "matched" : "new";
}

function difference(current: number | null, baseline: number | null) {
  return current === null || baseline === null ? null : current - baseline;
}
