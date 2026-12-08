---
type: story
title: "Zen live setup selscreen sweep"
refined: false
risk: low
hitl: false
---

# Zen live setup selscreen sweep

## Description

Selection screen B1 (p_bukrs/p_gjahr/p_period/p_alloc/p_export) + B2 (p_cancel/p_sweep). p_cancel cancels all active ALLOC_STEP performances (status P or R) before new run — prevents collision error. p_sweep=X creates ALLOC_STEP performance and calls sweep_all() to dispatch via ZCL_FI_ALLOC_ORCH_ADAPTER.

## Notes

- v6 key: `zen-live-setup-selscreen-sweep`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
