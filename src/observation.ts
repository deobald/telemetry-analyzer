import { FieldPath, type TelemetryRecord } from "./field-path.ts";

/**
 * How a record's outcome counts towards the error rate. Records without an outcome are left out of the rate,
 * because a missing status says nothing about success or failure.
 */
export type Outcome = "error" | "other" | "unobserved";

/** What one record contributes to its group. A missing duration is null, which is distinct from zero. */
export type Observation = { outcome: Outcome; duration: number | null };

/** The `--status` field and the exact values (`--errors`) that count as failures. */
export class OutcomeField {
  readonly field: FieldPath;
  private readonly errorValues: readonly string[];

  constructor(name: string, errorValues: readonly string[]) {
    this.field = new FieldPath(name);
    this.errorValues = errorValues;
  }

  classify(record: TelemetryRecord): Outcome {
    const value = this.field.readFrom(record);
    if (!value) return "unobserved";
    return this.errorValues.includes(value) ? "error" : "other";
  }
}

/** The `--duration` field. Values must be finite, nonnegative and in one consistent unit. */
export class DurationField {
  readonly field: FieldPath;

  constructor(name: string) {
    this.field = new FieldPath(name);
  }

  measure(record: TelemetryRecord): number | null {
    const text = this.field.readFrom(record);
    if (!text) return null;
    const duration = Number(text);
    if (!text.trim() || !Number.isFinite(duration) || duration < 0)
      throw Error(`Invalid duration in ${this.field.name}`);
    return duration;
  }
}
