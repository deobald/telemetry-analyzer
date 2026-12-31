import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), "cli-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return {
    write: (name, data) => writeFileSync(join(cwd, name), typeof data === "string" ? data : JSON.stringify(data)),
    read: (name) => readFileSync(join(cwd, name), "utf8"),
    run: (...args) =>
      promisify(execFile)(process.execPath, [join(import.meta.dirname, "src/cli.ts"), ...args], {
        cwd,
        env: { ...process.env, WIKI_TOKEN: "fake" },
      }),
  };
}

test("counts only observed outcomes and suppresses raw fields", async (t) => {
  const { write, run } = fixture(t);
  write("a.csv", 'op,ms,status,secret\n"x,y",10,ok,private\n"x,y",20,error,private\n"x,y",,,private');
  write("b.json", [{ op: "x,y", ms: 5, status: "ok" }]);
  const { stdout } = await run(
    "a.csv",
    "--baseline",
    "b.json",
    "--group",
    "op",
    "--duration",
    "ms",
    "--status",
    "status",
    "--json",
  );
  const [g] = JSON.parse(stdout).groups;
  assert.equal(g.p95, 20);
  assert.equal(g.rate, 0.5);
  assert.equal(g.change.count, 2);
  assert.equal(g.change.rate, 0.5);
  assert.doesNotMatch(stdout, /private/);
});

test("filters nested records and reports missing baseline groups", async (t) => {
  const { write, run } = fixture(t);
  write("a.ndjson", '{"app":{"id":"a"},"env":"prod"}\n{"env":"dev"}');
  write("b.json", [{ app: { id: "b" }, env: "prod" }]);
  const { stdout } = await run("a.ndjson", "--group", "app.id", "--where", "env=prod", "--baseline", "b.json");
  assert.match(stdout, /baseline only/i);
  assert.match(stdout, /new/i);
});

test("separates products and normalizes variable IDs before grouping", async (t) => {
  const { write, run } = fixture(t);
  write("rows.json", [
    { message: "read 123", app: "Blue" },
    { message: "read 345", app: "Blue" },
    { message: "read 234", app: "Red" },
  ]);
  const { stdout } = await run("rows.json", "--group", "app,message", "--normalize", "message", "--json");
  const { groups } = JSON.parse(stdout);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].count, 2);
  assert.doesNotMatch(stdout, /123/);
});

test("rejects a missing field instead of silently producing empty telemetry", async (t) => {
  const { write, run } = fixture(t);
  write("rows.json", [{ ms: 1 }]);
  await assert.rejects(run("rows.json", "--duration", "time"), /Unknown field/);
});

test("renders group values as text even for image syntax", async (t) => {
  const { write, run } = fixture(t);
  write("events.json", [{ value: "![example](https://example.org/image)" }]);
  const { stdout } = await run("events.json", "--group", "value");
  assert.doesNotMatch(stdout, /!\[example\]/);
});

test("prints the package version", async (t) => {
  const { run } = fixture(t);
  const version = JSON.parse(readFileSync(join(import.meta.dirname, "package.json"))).version;
  assert.equal((await run("--version")).stdout.trim(), version);
});

import { FieldFilter } from "./src/field-filter.ts";
import { FieldPath } from "./src/field-path.ts";
import { nearestRank } from "./src/group-statistics.ts";
import { Grouping, normalizeVariableParts } from "./src/grouping.ts";
import { DurationField, OutcomeField } from "./src/observation.ts";
import { ObservationWindow } from "./src/observation-window.ts";
import { TelemetryQuery } from "./src/telemetry-query.ts";

const query = new TelemetryQuery({
  grouping: new Grouping([]),
  filters: [],
  outcome: new OutcomeField("status", ["error"]),
  duration: new DurationField("ms"),
});

test("zero latency remains a measurement", () => {
  const [group] = ObservationWindow.collect([{ ms: 0, status: null }], query).compareWith();
  assert.equal(group.current.p95, 0);
  assert.equal(group.current.rate, null);
});

test("a literal key takes precedence over a nested path", () => {
  assert.equal(new FieldPath("app.id").readFrom({ "app.id": "flat", app: { id: "nested" } }), "flat");
});

test("a nested path reads through objects", () => {
  assert.equal(new FieldPath("app.id").readFrom({ app: { id: 7 } }), "7");
});

test("a filter value may contain an equals sign", () => {
  assert.ok(FieldFilter.parse("query=a=b").matches({ query: "a=b" }));
});

test("a filter needs a field name", () => {
  assert.throws(() => FieldFilter.parse("=value"), /key=value/);
});

test("normalization replaces UUIDs and standalone integers", () => {
  const message = "user 42 read 0b5e1c1e-9a8b-4c3d-8e7f-001122334455 on v2";
  assert.equal(normalizeVariableParts(message), "user {number} read {uuid} on v2");
});

test("nearest rank picks an observed value", () => {
  assert.equal(nearestRank([10, 20, 30, 40], 0.5), 20);
  assert.equal(nearestRank([], 0.95), null);
});

test("empty outcomes are unobserved rather than successful", () => {
  assert.equal(new OutcomeField("result", ["error"]).classify({ result: "" }), "unobserved");
});

test("a negative duration is rejected", () => {
  assert.throws(() => new DurationField("ms").measure({ ms: -1 }), /Invalid duration/);
});

test("field validation uses all rows even when a filter excludes the only row with a duration", async (t) => {
  const { write, run } = fixture(t);
  write("rows.json", [{ kind: "request" }, { kind: "other", timing: { ms: 12 } }]);
  const { stdout } = await run("rows.json", "--where", "kind=request", "--duration", "timing.ms", "--json");
  const { rows, matched, groups } = JSON.parse(stdout);
  assert.deepEqual([rows, matched, groups[0].timed], [2, 1, 0]);
});
