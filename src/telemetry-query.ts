import type { FieldFilter } from "./field-filter.ts";
import type { FieldPath, TelemetryRecord } from "./field-path.ts";
import type { Grouping } from "./grouping.ts";
import type { DurationField, Observation, OutcomeField } from "./observation.ts";

/** Everything the command line asks of one observation window. The same query is applied to the baseline. */
export class TelemetryQuery {
  readonly grouping: Grouping;
  private readonly filters: readonly FieldFilter[];
  private readonly outcome?: OutcomeField;
  private readonly duration?: DurationField;

  constructor(parts: {
    grouping: Grouping;
    filters: readonly FieldFilter[];
    outcome?: OutcomeField;
    duration?: DurationField;
  }) {
    this.grouping = parts.grouping;
    this.filters = parts.filters;
    this.outcome = parts.outcome;
    this.duration = parts.duration;
  }

  referencedFields(): FieldPath[] {
    const optional = [this.outcome?.field, this.duration?.field].filter((field) => field !== undefined);
    return [...this.grouping.fields, ...optional, ...this.filters.map((filter) => filter.field)];
  }

  selects(record: TelemetryRecord) {
    return this.filters.every((filter) => filter.matches(record));
  }

  observe(record: TelemetryRecord): Observation {
    return {
      outcome: this.outcome?.classify(record) ?? "unobserved",
      duration: this.duration?.measure(record) ?? null,
    };
  }
}
