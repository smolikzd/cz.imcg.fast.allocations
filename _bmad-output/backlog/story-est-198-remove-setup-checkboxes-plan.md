---
title: "Est 198 remove setup checkboxes"
type: feature
ticket: "story-est-198-remove-setup-checkboxes"
created: "2026-04-17"
status: done
---

# Est 198 remove setup checkboxes

Migrated from BMad v6. The v6 record is kept below unchanged. No baseline revision was recorded in v6.

## v6 tracking

- v6 key: `est-198-remove-setup-checkboxes`
- v6 status: `done`
- completion_date: 2026-04-17
- commit_hash: 2ba927a
- commit_repository: cz.en.orch
- notes: Removed p_cancel/p_sweep/p_swpol params and conditional blocks from ZEN_ORCH_SETUP. Program now unconditionally: (1) runs setup sections 1-3, (2) cancels all active ALLOC_STEP performances (prevents ZFI_PROCESS duplicate hash collision), (3) creates new performance and calls sweep_all(), (4) reads back DB status to surface FAILED in spool. Commits: f7c0d03, f2ccea8, 5491361, d27497e, d9a83fb, 2ba927a (cz.en.orch). Linear: EST-198.

## v6 build record

The v6 build record is missing. The tracking above is all that is known.
