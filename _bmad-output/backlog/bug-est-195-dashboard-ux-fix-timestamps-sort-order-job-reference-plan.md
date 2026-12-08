---
title: "Est 195 dashboard ux fix timestamps sort order job reference"
type: bugfix
ticket: "bug-est-195-dashboard-ux-fix-timestamps-sort-order-job-reference"
created: "2026-04-17"
status: done
---

# Est 195 dashboard ux fix timestamps sort order job reference

Migrated from BMad v6. The v6 record is kept below unchanged. No baseline revision was recorded in v6.

## v6 tracking

- v6 key: `est-195-dashboard-ux-fix-timestamps-sort-order-job-reference`
- v6 status: `done`
- completion_date: 2026-04-17
- commit_hash: 31cc4bd
- commit_repository: cz.en.orch
- notes: Same commit as EST-194 — CREATED_AT timestamp now comes from CREATED_ON+CREATED_AT (DATS+TIMS) pair fed through TSTMP_FROM_DATS in interface view, giving full datetime. Sort by CreatedAt DESC (never NULL). JobName exposed in c_perf at pos 25. Linear: EST-195.

## v6 build record

The v6 build record is missing. The tracking above is all that is known.
