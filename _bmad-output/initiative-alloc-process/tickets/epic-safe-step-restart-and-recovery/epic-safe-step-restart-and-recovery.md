---
id: 25
type: epic
title: "Safe restart and recovery of allocation steps"
parent: initiative-alloc-process
covers: []
okrs: []
invariants: []
sources:
  - _bmad-output/initiative-alloc-process/tickets/epic-safe-step-restart-and-recovery/tickets/bug-phase2-restart-deletes-completed-substep-items.md
after: []
refined: false
risk: high
---

# Safe restart and recovery of allocation steps

## Description

On 2026-12-07 a restart of step 4 (PHASE2) for process instance `566F8669000B1FD1BABC46A89381E000` (1000/2025/012/1) deleted the results of 324,389 completed substeps. Step 5 (PHASE3) then created no allocation items, and the run still ended as COMPLETED.
This epic makes restarts safe in PHASE2, and makes the open framework transport `F4DK913979` safe to import into F4P.

## Outcome

The allocation owner restarts a failed step or substep, and the run ends with the same allocation items as a run without a failure.

## Invariants

- **INV-1 — No silent empty result:** IF a step finds no input items for its run, THEN the process shall fail with a message.
- **INV-2 — Restart keeps completed work:** WHEN a step restarts, the framework shall keep the results of completed substeps.

## Done when

- A restart after one failed substep in a test run gives the same `ZFI_ALLOC_BCITM` rows as a run without failure.
- The framework transport `F4DK913979` is released and imported into F4P, and no process was active during the import.
- Allocation 1000/2025/012/1 ran again in F4P and has allocation items in `ZFI_ALLOC_ITEMS`.
- The ABAP Unit tests for the restart cases pass in F4D.

## Boundaries

- Non-goal: change of allocation business rules or amounts.
- Non-goal: dashboard changes.
- Touch point: `ZCL_FI_PROCESS_INSTANCE` restart logic — repository `planner`, already changed in transport `F4DK913979`.
- Touch point: orchestrator adapter and its test — repository `ovysledovka` and `cz.en.orch`.

## References

- parent — _bmad-output/initiative-alloc-process/initiative-alloc-process.md
- evidence — process instance `566F8669000B1FD1BABC46A89381E000` and tables `ZFI_PROC_INST`, `ZFI_PROC_STEP`, `ZFI_ALLOC_BCITM` in F4P
- framework — `ZCL_FI_PROCESS_INSTANCE=>execute_step`, restart recovery (EST-199, EST-216)

## Notes

- Decision: 2026-12-08, the user accepted one epic with three stories in this order: release-ready framework restart, PHASE2 restart fix, hardening tests.
- Decision: 2026-12-08, the user chose the orchestrator mapping BREAKPOINT = "running".
- Assumption: the PHASE3 guard belongs to story 2. Not confirmed by the user.
- Assumption: requirements are written per story with local `REQ-` IDs, because the epic is not refined yet.
