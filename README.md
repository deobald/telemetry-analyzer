# telemetry-analyzer

Group exported events by service, operation, release, or signature. Compare two observation windows locally. Node 24 or newer.

```sh
npm install -g telemetry-analyzer
telemetry-analyzer current.csv --group app,operation --status result --duration ms
telemetry-analyzer current.csv --baseline prior.csv --where app=store --group operation --duration ms --json
```

Example current.csv

```csv
app,operation,result,ms
store,save,ok,10
store,save,error,40
store,load,ok,5
```

The save group has two rows, one error in two observed outcomes, and p95 of 40. Omit grouping for the whole input. Markdown goes to stdout by default. Redirect it to a reviewed wiki source or pass `--json` for a machine-readable report with current and previous group statistics.

- Supply UTF-8 CSV with a header, a JSON array of objects, or line-delimited objects in .ndjson or .jsonl. Extract the record array from vendor envelopes first. Files are read into memory. Choose bounded exports of comparable duration, units, volume and sampling.
- Field names are case sensitive. Literal keys take precedence over dot paths. Repeat `--where field=value` for exact matches combined with AND. Group on scalar fields. Missing dimensions form a separate group.
- `--normalize message` replaces UUIDs and standalone integers in one grouped dimension. This can merge different status codes. Use an explicit signature field when available. Group values appear in output. Remove personal data and secrets before analysis.
- `--status result` counts exact `error,failed` outcomes by default. Customize with `--errors 500,503`. Empty outcomes are excluded from the rate. A log row can represent multiple messages for a single request. Use one row per attempt for failure rates.
- `--duration ms` accepts finite nonnegative values in a consistent unit. Empty values are excluded. Percentiles use nearest rank. Matched deltas are current minus baseline. JSON rates are fractions, Markdown rate changes use percentage points. New and baseline-only groups display their available window and have no delta.

Run `mise install` for Node 24, then `npm ci`, `npm run check` and `npm run build` to develop. Try `node src/cli.ts --help`. Invalid inputs exit 1. Use `--version` to check the installed release. Use `-` for a JSON array on standard input.

Use `npm run lint` for diagnostics and `npm run format` to format source and tests. The prepack check verifies formatting, imports, lint, types, and tests.

[Publishing](PUBLISHING.md)
