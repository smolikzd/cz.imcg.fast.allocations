---
type: story
title: "Est 198 remove setup checkboxes"
refined: false
risk: low
hitl: false
---

# Est 198 remove setup checkboxes

## Description

Removed p_cancel/p_sweep/p_swpol params and conditional blocks from ZEN_ORCH_SETUP. Program now unconditionally: (1) runs setup sections 1-3, (2) cancels all active ALLOC_STEP performances (prevents ZFI_PROCESS duplicate hash collision), (3) creates new performance and calls sweep_all(), (4) reads back DB status to surface FAILED in spool. Commits: f7c0d03, f2ccea8, 5491361, d27497e, d9a83fb, 2ba927a (cz.en.orch). Linear: EST-198.

## Notes

- v6 key: `est-198-remove-setup-checkboxes`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
