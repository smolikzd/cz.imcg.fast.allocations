---
title: "Zen live setup selscreen sweep"
type: feature
ticket: "story-zen-live-setup-selscreen-sweep"
created: "2026-04-12"
status: done
---

# Zen live setup selscreen sweep

Migrated from BMad v6. The v6 record is kept below unchanged. No baseline revision was recorded in v6.

## v6 tracking

- v6 key: `zen-live-setup-selscreen-sweep`
- v6 status: `done`
- completion_date: 2026-04-12
- commit_hash: 26012e1
- commit_repository: cz.en.orch
- notes: Selection screen B1 (p_bukrs/p_gjahr/p_period/p_alloc/p_export) + B2 (p_cancel/p_sweep). p_cancel cancels all active ALLOC_STEP performances (status P or R) before new run — prevents collision error. p_sweep=X creates ALLOC_STEP performance and calls sweep_all() to dispatch via ZCL_FI_ALLOC_ORCH_ADAPTER.

## v6 build record

The v6 build record is missing. The tracking above is all that is known.
