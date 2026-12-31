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

import { Window } from "./src/analysis.ts";

const query = { fields: [], filters: [], errors: ["error"], status: "status", duration: "ms" };

test("zero latency remains a measurement", () => {
  const [group] = Window.collect([{ ms: 0, status: null }], query).compare();
  assert.equal(group.p95, 0);
  assert.equal(group.rate, null);
});
