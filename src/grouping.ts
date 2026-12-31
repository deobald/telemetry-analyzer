import { FieldPath, type TelemetryRecord } from "./field-path.ts";

/** The values of the grouping fields for one record, in field order. A missing value is null. */
export type GroupKey = readonly (string | null)[];

const UUID = /\b[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\b/gi;
const STANDALONE_INTEGER = /\b\d+\b/g;

/**
 * Replaces the parts of a message that usually vary per request, so `read 123` and `read 345` share a group.
 * This can also merge messages that differ only by a status code.
 */
export function normalizeVariableParts(message: string) {
  return message.replace(UUID, "{uuid}").replace(STANDALONE_INTEGER, "{number}");
}

/** The dimensions chosen with `--group`, with at most one of them normalized by `--normalize`. */
export class Grouping {
  readonly fields: readonly FieldPath[];
  private readonly normalizedField?: string;

  constructor(fieldNames: readonly string[], normalizedField?: string) {
    if (normalizedField && !fieldNames.includes(normalizedField)) throw Error("Normalize a grouping field");
    this.fields = fieldNames.map((name) => new FieldPath(name));
    this.normalizedField = normalizedField;
  }

  get fieldNames() {
    return this.fields.map((field) => field.name);
  }

  keyFor(record: TelemetryRecord): GroupKey {
    return this.fields.map((field) => {
      const value = field.readFrom(record);
      if (value === null || field.name !== this.normalizedField) return value;
      return normalizeVariableParts(value);
    });
  }
}

/** Arrays compare by reference, so groups are stored under the key's text form. */
export function groupIdentity(key: GroupKey) {
  return JSON.stringify(key);
}
