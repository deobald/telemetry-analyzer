import type { FieldFilter } from "./field-filter.ts";
import type { TelemetryRecord } from "./field-path.ts";
import type { Grouping } from "./grouping.ts";
import type { DurationField, Observation, OutcomeField } from "./observation.ts";

type QueryFields = {
  grouping: Grouping;
  filters: readonly FieldFilter[];
  outcome?: OutcomeField;
  duration?: DurationField;
};

/** Interprets both exports with the same selection and measurement rules. */
export class TelemetryQuery {
  private readonly fields: QueryFields;

  constructor(fields: QueryFields) {
    this.fields = fields;
  }

  get fieldNames() {
    return this.fields.grouping.fieldNames;
  }

  /** Check the whole export before filtering. A sparse field may occur only on excluded records. */
  selectFrom(records: readonly TelemetryRecord[]) {
    if (!records.length) return [];
    const { grouping, outcome, duration, filters } = this.fields;
    const fields = [...grouping.fields, outcome?.field, duration?.field, ...filters.map((filter) => filter.field)];
    for (const field of fields) {
      if (field && !records.some((record) => field.isPresentIn(record))) throw Error(`Unknown field ${field.name}`);
    }
    return records.filter((record) => filters.every((filter) => filter.matches(record)));
  }

  groupKey(record: TelemetryRecord) {
    return this.fields.grouping.keyFor(record);
  }

  observe(record: TelemetryRecord): Observation {
    return {
      outcome: this.fields.outcome?.classify(record) ?? "unobserved",
      duration: this.fields.duration?.measure(record) ?? null,
    };
  }
}
