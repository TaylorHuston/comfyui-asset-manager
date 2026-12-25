# SourceSpec

This repository uses the SourceSpec CLI for deterministic Behavior ↔ Test ↔ Endpoint ↔ Function ↔ Table inspection.

The CLI builds and auto-refreshes a local gitignored graph cache at `.sourcespec/cache/graph.json`. No generated YAML catalogs are committed.

## CLI commands

```bash
# List discovered behaviors, endpoints, tables, functions, and tests
sourcespec list

# Inspect structure for any behavior, endpoint, function, table, or table.column
sourcespec inspect <target>

# List candidate user-facing Rules to recheck when changing code, endpoints, or schema
sourcespec impact <target>
```

## Optional runtime bridge for browser BDD

When Playwright/Cucumber tests drive the app over HTTP, record observed `Scenario → Endpoint` requests to `.sourcespec/cache/runtime-edges.json` (merging by feature path on targeted runs) so `sourcespec inspect` and `sourcespec impact` trace browser scenarios directly into server endpoints, functions, and tables.
