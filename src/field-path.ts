/** One exported event. Exports may nest objects, so values are unknown until a field is read. */
export type TelemetryRecord = Readonly<Record<string, unknown>>;

/**
 * A field named on the command line, such as `operation` or `app.id`.
 *
 * A literal key takes precedence over a dotted path, so exports with flattened names like `"app.id"`
 * keep working alongside exports that nest `{ "app": { "id": ... } }`.
 */
export class FieldPath {
  readonly name: string;
  private readonly parts: readonly string[];

  constructor(name: string) {
    this.name = name;
    this.parts = name.split(".");
  }

  /** The field's scalar value as text, or null when the field is absent or empty. */
  readFrom(record: TelemetryRecord): string | null {
    const value = Object.hasOwn(record, this.name) ? record[this.name] : this.readNested(record);
    if (value == null || value === "") return null;
    if (typeof value === "object") throw Error(`Expected scalar field ${this.name}`);
    return String(value);
  }

  /** A key that is present with an empty value still counts, so a sparse column is not mistaken for a typo. */
  isPresentIn(record: TelemetryRecord): boolean {
    return Object.hasOwn(record, this.name) || this.readFrom(record) !== null;
  }

  private readNested(record: TelemetryRecord): unknown {
    let value: unknown = record;
    for (const part of this.parts) {
      if (!isObject(value) || !Object.hasOwn(value, part)) return null;
      value = value[part];
    }
    return value;
  }
}

function isObject(value: unknown): value is TelemetryRecord {
  return Boolean(value) && typeof value === "object";
}
