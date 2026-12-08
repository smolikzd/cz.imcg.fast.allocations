---
type: bug
title: "ABAP Unit test for BREAKPOINT status mapping fails in F4D"
parent: none
covers: []
invariants: []
context: []
after: []
refined: false
hitl: false
risk: low
severity: P3
target_repository: ovysledovka   # adapter; the test class is in package ZEN_ORCH (repository cz.en.orch)
constitution_principles:
  - "Principle V - Error Handling"
---

# ABAP Unit test for BREAKPOINT status mapping fails in F4D

## Description

In F4D, `ZCL_FI_ALLOC_ORCH_ADAPTER=>map_status` maps the process status BREAKPOINT to "running".
The unit test `LTCL_HEALTH_CHK_QUERY->TEST_ADPT_MAP_STATUS_BRKPOINT` (class `ZCL_EN_ORCH_HEALTH_CHK_QUERY`) expects "failed" and fails.
Code and test shall agree on one mapping.

## Reproduction

1. In F4D run ABAP Unit for class `ZCL_EN_ORCH_HEALTH_CHK_QUERY`.
2. Actual: 1 of 50 tests fails: "Expected [F] Actual [R]".
3. Expected: all tests pass.

## Cause Hypothesis

The adapter was changed in transport `F4DK913979` (2026-04-29) from "failed" to "running, keep polling". The test was not updated.

## Acceptance Criteria

- **BUG-01 — Mapping decided:** WHEN a process reaches status BREAKPOINT, the adapter shall return the status "running".
- **BUG-02 — Test agrees:** WHEN the unit tests of `ZCL_EN_ORCH_HEALTH_CHK_QUERY` run, all tests shall pass.
- **BUG-03 — No-change proof:** IF the reproduction passes on current code, THEN the implementer shall record proof in `Notes` (superseding `BUG-01` and `BUG-02`).

## References

- parent — none (standalone bug)
- code — `ZCL_FI_ALLOC_ORCH_ADAPTER=>map_status`, `ZCL_EN_ORCH_HEALTH_CHK_QUERY` (local test class), transport `F4DK913979`

## Notes

- Change needed: only the test `TEST_ADPT_MAP_STATUS_BRKPOINT` (expected value F becomes R). No adapter change.

- Decision: 2026-12-08, the user chose "running" (keep polling). The unit test shall expect "running". The code in F4D stays as it is.
- Risk if "running" stays: a forgotten breakpoint shows as running in ZEN_ORCH and is never reported as an error.
