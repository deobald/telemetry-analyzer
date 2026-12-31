import { FieldPath, type TelemetryRecord } from "./field-path.ts";

/** An exact-match condition from `--where field=value`. */
export class FieldFilter {
  readonly field: FieldPath;
  private readonly expected: string;

  private constructor(field: FieldPath, expected: string) {
    this.field = field;
    this.expected = expected;
  }

  /** Splits on the first `=`, so expected values may themselves contain `=`. */
  static parse(condition: string) {
    const separator = condition.indexOf("=");
    if (separator < 1) throw Error("Expected --where key=value");
    return new FieldFilter(new FieldPath(condition.slice(0, separator)), condition.slice(separator + 1));
  }

  matches(record: TelemetryRecord) {
    return this.field.readFrom(record) === this.expected;
  }
}
