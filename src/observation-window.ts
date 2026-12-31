import type { TelemetryRecord } from "./field-path.ts";
import { GroupComparison } from "./group-comparison.ts";
import { GroupStatistics, type GroupSummary } from "./group-statistics.ts";
import { type GroupKey, groupIdentity } from "./grouping.ts";
import type { TelemetryQuery } from "./telemetry-query.ts";

type Group = { key: GroupKey; summary: GroupSummary };

/** The grouped statistics of one export, such as this week's events or last week's baseline. */
export class ObservationWindow {
  /** Records in the export. */
  readonly rows: number;
  /** Records that passed every `--where` filter. */
  readonly matched: number;
  private readonly groups: ReadonlyMap<string, Group>;

  private constructor(rows: number, matched: number, groups: ReadonlyMap<string, Group>) {
    this.rows = rows;
    this.matched = matched;
    this.groups = groups;
  }

  static collect(records: readonly unknown[], query: TelemetryQuery) {
    assertRecords(records);
    assertKnownFields(records, query);
    const statistics = new Map<string, { key: GroupKey; statistics: GroupStatistics }>();
    const selected = records.filter((record) => query.selects(record));
    for (const record of selected) {
      const key = query.grouping.keyFor(record);
      const identity = groupIdentity(key);
      const group = statistics.get(identity) ?? { key, statistics: new GroupStatistics() };
      group.statistics.record(query.observe(record));
      statistics.set(identity, group);
    }
    const groups = new Map(
      [...statistics].map(([id, group]) => [id, { key: group.key, summary: group.statistics.summarize() }]),
    );
    return new ObservationWindow(records.length, selected.length, groups);
  }

  /** Every group from either window, largest current group first. Baseline-only groups sort last. */
  compareWith(baseline?: ObservationWindow): GroupComparison[] {
    const identities = new Set([...this.groups.keys(), ...(baseline?.groups.keys() ?? [])]);
    const comparisons = Array.from(identities, (identity) => {
      const current = this.groups.get(identity);
      const previous = baseline?.groups.get(identity);
      const key = current?.key ?? previous?.key ?? [];
      return new GroupComparison(key, baseline !== undefined, current?.summary, previous?.summary);
    });
    return comparisons.sort((a, b) => (b.current?.count ?? 0) - (a.current?.count ?? 0));
  }
}

function assertRecords(records: readonly unknown[]): asserts records is readonly TelemetryRecord[] {
  for (const record of records) {
    if (!record || typeof record !== "object" || Array.isArray(record)) throw Error("Invalid record");
  }
}

/** A field that no record contains is almost always a typo, which would otherwise yield empty statistics. */
function assertKnownFields(records: readonly TelemetryRecord[], query: TelemetryQuery) {
  if (!records.length) return;
  for (const field of query.referencedFields()) {
    if (!records.some((record) => field.isPresentIn(record))) throw Error(`Unknown field ${field.name}`);
  }
}
