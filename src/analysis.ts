export type Row = Record<string, unknown>;

export type Query = {
  normalize?: string;
  fields: string[];
  filters: string[];
  status?: string;
  duration?: string;
  errors: string[];
};

function field(row: Row, path: string) {
  let value: unknown = row[path];
  if (!Object.hasOwn(row, path)) {
    value = row;
    for (const part of path.split(".")) {
      if (!value || typeof value !== "object" || !Object.hasOwn(value, part)) return null;
      value = (value as Row)[part];
    }
  }
  if (value == null || value === "") return null;
  if (typeof value === "object") throw Error(`Expected scalar field ${path}`);
  return String(value);
}

function validateFields(records: Row[], query: Query) {
  const fields = [
    ...query.fields,
    query.status,
    query.duration,
    ...query.filters.map((f) => f.slice(0, f.indexOf("="))),
  ];
  for (const key of fields) {
    if (key && records.length && !records.some((r: Row) => r && (Object.hasOwn(r, key) || field(r, key) !== null)))
      throw Error(`Unknown field ${key}`);
  }
}

function matches(row: Row, query: Query) {
  return query.filters.every((filter) => {
    const index = filter.indexOf("=");
    return field(row, filter.slice(0, index)) === filter.slice(index + 1);
  });
}

function groupKey(row: Row, query: Query) {
  return JSON.stringify(
    query.fields.map((f) => {
      const value = field(row, f);
      if (f !== query.normalize || value === null) return value;
      return value.replace(/\b[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\b/gi, "{uuid}").replace(/\b\d+\b/g, "{number}");
    }),
  );
}

class Group {
  private count = 0;
  private observed = 0;
  private errors = 0;
  private readonly durations: number[] = [];

  add(row: Row, query: Query) {
    this.count++;
    const status = query.status && field(row, query.status);
    if (status) {
      this.observed++;
      if (query.errors.includes(status)) this.errors++;
    }
    const duration = query.duration && field(row, query.duration);
    if (duration) {
      const ms = Number(duration);
      if (!duration.trim() || !Number.isFinite(ms) || ms < 0) throw Error(`Invalid duration in ${query.duration}`);
      this.durations.push(ms);
    }
  }

  summary() {
    const sorted = this.durations.toSorted((a, b) => a - b);
    const percentile = (fraction: number) => sorted[Math.ceil(this.durations.length * fraction) - 1] ?? null;
    return {
      count: this.count,
      observed: this.observed,
      errors: this.errors,
      rate: this.observed ? this.errors / this.observed : null,
      timed: this.durations.length,
      p50: percentile(0.5),
      p95: percentile(0.95),
    };
  }
}

type Summary = ReturnType<Group["summary"]>;

function difference(current?: Summary, baseline?: Summary) {
  if (!current || !baseline) return null;
  return {
    count: current.count - baseline.count,
    rate: current.rate === null || baseline.rate === null ? null : current.rate - baseline.rate,
    p95: current.p95 === null || baseline.p95 === null ? null : current.p95 - baseline.p95,
  };
}

function windowState(comparing: boolean, current?: Summary, baseline?: Summary) {
  if (!comparing) return "current";
  if (!current) return "baseline only";
  return baseline ? "matched" : "new";
}

export class Window {
  private readonly groups = new Map<string, Group>();
  rows = 0;
  matched = 0;
  private constructor() {}

  static collect(records: Row[], query: Query) {
    const window = new Window();
    window.collectRows(records, query);
    return window;
  }

  private collectRows(records: Row[], query: Query) {
    this.rows = records.length;
    validateFields(records, query);
    for (const row of records) {
      if (!row || typeof row !== "object" || Array.isArray(row)) throw Error("Invalid record");
      if (!matches(row, query)) continue;
      this.matched++;
      const key = groupKey(row, query);
      const group = this.groups.get(key) ?? new Group();
      group.add(row, query);
      this.groups.set(key, group);
    }
  }

  compare(previous?: Window) {
    return Array.from(new Set([...this.groups.keys(), ...(previous?.groups.keys() ?? [])]), (key) => {
      const current = this.groups.get(key)?.summary();
      const baseline = previous?.groups.get(key)?.summary();
      const change = difference(current, baseline);
      const state = windowState(Boolean(previous), current, baseline);

      return {
        key: JSON.parse(key) as (string | null)[],
        state,
        ...current,
        baseline,
        change,
      };
    }).sort((a, b) => (b.count ?? 0) - (a.count ?? 0));
  }
}
