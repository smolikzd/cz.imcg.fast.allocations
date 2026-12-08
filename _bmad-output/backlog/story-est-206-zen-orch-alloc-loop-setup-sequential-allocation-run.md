---
type: story
title: "ZEN_ORCH_ALLOC_LOOP_SETUP — sequential allocation run periods 1–6"
refined: false
risk: low
hitl: false
---

# ZEN_ORCH_ALLOC_LOOP_SETUP — sequential allocation run periods 1–6

## Description

Created ZEN_ORCH_ALLOC_LOOP_SETUP program using ZCL_EN_ORCH_SCORE_BUILDER fluent API. Defines score ALLOC_CZ01_2024 with 6 sequential STEPs (periods 001-006, FY2024, company 1000). Cancel-before-create + sweep_all pattern. Idempotent.

## Notes

- v6 key: `EST-206`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
