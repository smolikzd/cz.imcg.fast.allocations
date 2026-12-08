---
title: "Consumption cds view and association"
type: feature
ticket: "3"
created: "2026-04-11"
status: done
---

# Consumption cds view and association

Migrated from BMad v6. The v6 record is kept below unchanged. No baseline revision was recorded in v6.

## v6 tracking

- v6 key: `zen-8-3-consumption-cds-view-and-association`
- v6 status: `done`
- completion_date: 2026-04-11
- commit_hash: 3d8edbc
- commit_repository: cz.en.orch
- notes: ZEN_ORCH_C_PERF and ZEN_ORCH_C_P_STEP consumption views. Fixed label too long, replaced Semantics.url with UI.lineItem type #WITH_URL, removed redundant CAST to INT1. Code review patches applied 2026-04-11: Patch11 mask ParamsJson with '***' in ZEN_ORCH_C_PERF + add @UI.identification action button annotations, Patch12 @Semantics.url: true on WorkUnitHandle in ZEN_ORCH_C_P_STEP (D4 decision: mask ParamsJson; D3 decision: @Semantics.url on WorkUnitHandle).

## v6 build record

The v6 build record is missing. The tracking above is all that is known.
