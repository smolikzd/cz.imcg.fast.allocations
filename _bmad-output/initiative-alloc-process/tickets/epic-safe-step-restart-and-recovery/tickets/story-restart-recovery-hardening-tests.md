---
id: 3
type: story
title: "Test PHASE2 restart and error recovery edge cases"
parent: epic-safe-step-restart-and-recovery
covers: []
invariants: []
context:
  - _bmad-output/initiative-alloc-process/tickets/epic-safe-step-restart-and-recovery/tickets/bug-phase2-restart-deletes-completed-substep-items.md
after: [2]
refined: false
hitl: false
risk: medium
target_repository: ovysledovka
constitution_principles:
  - "Principle V - Error Handling"
  - "Principle II - SAP Standards"
  - "Principle I - DDIC-First"
---

# Test PHASE2 restart and error recovery edge cases

## Constitution Compliance

- Principle I - DDIC-First: no new local TYPE definitions in the test code.
- Principle II - SAP Standards: SAP naming, line length 120 characters or less.
- Principle V - Error Handling: a failure raises `ZCX_FI_PROCESS_ERROR` with context.
- Target repository: `ovysledovka`. Some cases may also need a change in `planner` (framework).

## Description

Story 2 (`bug-phase2-restart-deletes-completed-substep-items`) fixes the delete of completed substep results and tests the core restart cases.
This story adds tests for the harder situations: restart from other process states, bgRFC problems, dumps, locks, rollback, and PHASE3 after a restart.
Where a test finds a real defect, the story fixes it or records it as a new bug.

## Acceptance Criteria

- **HARD-01 — Cases covered:** WHEN the ABAP Unit run starts, PHASE2 shall pass one test for each case in the verification table.
- **HARD-02 — Tests prove behavior:** WHEN a case has a known failing behavior, its test shall fail before the fix for that behavior.
- **HARD-03 — Cases that need the system:** IF a case cannot run as a unit test, THEN the implementer shall record why and where it was tested instead.
- **HARD-04 — Defects found:** IF a test finds a defect outside PHASE2, THEN the implementer shall create a bug ticket for it.
- **HARD-05 — Restart from earlier steps:** WHEN the user restarts from step 2 or 3, the process shall have a documented result for the step 4 substeps.

## Verification

Each row is one test. Cases with a bgRFC, lock or commit effect may need a test on the test system (HARD-03).

| # | Case | Setup | Expected |
|---|---|---|---|
| 1 | Failure inside a substep | Substep fails after it removed its own rows and before it wrote new rows | Old rows of that key stay, because delete and insert share one commit |
| 2 | Parallel substeps | Substeps of different keys write at the same time | No row of one key is deleted by another key |
| 3 | Restart from CANCELLED | Process cancelled during step 4, then restarted | Rows of completed substeps stay |
| 4 | Restart from BREAKPOINT or RESTREQ | Process stopped at a breakpoint in step 4, then restarted | Rows of completed substeps stay |
| 5 | Substep stuck in RUNNING | System stopped during a substep. Substep reset to not started | Rows of that key are replaced once, rows of other keys stay |
| 6 | Lost or duplicate bgRFC unit | Reset substep runs while its old unit still runs or runs later | One set of rows for the key, no duplicate rows, no dump |
| 7 | Short dump in a substep | Substep ends with a dump before the commit | No half-written rows of that key. Rerun gives a complete set |
| 8 | Lock conflict | Substep cannot get a lock or a database deadlock occurs | Substep fails with a clear error. Rows of other keys stay |
| 9 | Rollback of step 4 | Framework calls `rollback` after an error | Rows of completed substeps stay unless the user cancels the whole run |
| 10 | No substeps planned | Step 4 restarts and the planned list is empty | Substeps are planned once. No row is deleted |
| 11 | Header removed meanwhile | `ZFI_ALLOC_BCHE` row of a key is missing when its substep reruns | Substep fails with a clear error. Rows of other keys stay |
| 12 | PHASE3 after a restart | Step 4 finished after a restart, then step 5 runs | Step 5 creates the same items as after a run without restart |
| 13 | PHASE3 restart | Step 5 fails and restarts | Step 5 replaces its own items once. Rows in `ZFI_ALLOC_BCITM` stay |
| 14 | Superseded run | Old instance is SUPERSEDED, new instance starts for same parameters | Rows of the new instance are complete. No row comes from the old instance |

## References

- parent — _bmad-output/initiative-alloc-process/tickets/epic-safe-step-restart-and-recovery/epic-safe-step-restart-and-recovery.md
- predecessor — `_bmad-output/initiative-alloc-process/tickets/epic-safe-step-restart-and-recovery/tickets/bug-phase2-restart-deletes-completed-substep-items.md`
- framework — `ZCL_FI_PROCESS_INSTANCE=>execute_step`, `restart`, `request_restart`, repository `cz.imcg.fast.planner`
- code — `ZCL_FI_ALLOC_STEP_PHASE2`, `ZCL_FI_ALLOC_STEP_PHASE3`, repository `cz.imcg.fast.ovysledovka`

## Notes

- Decision: 2026-12-08, the user asked to split these cases from the bug. The user has not yet approved the criteria.
- Assumption: `rollback` of PHASE2 was not read. Case 9 depends on what it does today.
- Decision: 2026-12-08, the PHASE3 guard is in story 2 (`BUG-08`), so it is not tested here.
- Assumption: cases 1, 2, 6, 7 and 8 (commit, parallel substeps, bgRFC, dump, lock) may need a test on the test system. Not confirmed.
- Open question: when the user restarts from step 2 or 3, what does the framework do with the substeps of step 4? Cases 3 and 4 only cover a restart from step 4 states (HARD-05).
