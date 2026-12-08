---
id: 2
type: bug
title: "Restart of step 4 (PHASE2) deletes the items of completed substeps"
parent: epic-safe-step-restart-and-recovery
covers: []
invariants: []
context:
  - _bmad/_memory/constitution.md
after: [1]
refined: false
hitl: true
risk: high
severity: P1
target_repository: ovysledovka
constitution_principles:
  - "Principle V - Error Handling"
  - "Principle II - SAP Standards"
  - "Principle I - DDIC-First"
---

# Restart of step 4 (PHASE2) deletes the items of completed substeps

## Constitution Compliance

- Principle I - DDIC-First: no new local TYPE definitions in the changed code.
- Principle II - SAP Standards: SAP naming, line length 120 characters or less.
- Principle V - Error Handling: a failure raises `ZCX_FI_PROCESS_ERROR` with context.
- Target repository: `ovysledovka` (class `ZCL_FI_ALLOC_STEP_PHASE2`). No framework change is expected.

## Description

When a PHASE2 substep fails and the user restarts step 4, the step deletes the rows of `ZFI_ALLOC_BCITM` for the whole allocation run.
The substeps that already completed do not run again, so their rows are lost.
PHASE3 then finds no base items, creates no allocation items, and the process ends as COMPLETED.
A restart of step 4 shall keep the results of completed substeps.

## Reproduction

Observed on process instance `566F8669000B1FD1BABC46A89381E000` (company code 1000, fiscal year 2025, period 012, allocation 1), system F4P, client 300.

1. Start the allocation process. Step 4 plans 324,390 substeps. They ran from 2026-11-27 to 2026-12-02.
2. One substep failed. The user set it to "not started" and restarted step 4 on 2026-12-07.
3. Step 4 ended after 17 seconds (header start 04:44:36, end 04:44:53). Only the reset substep ran again.
4. Step 5 (PHASE3) ran 3,622 seconds instead of the usual 20,000 to 46,000 seconds.

Actual result:
- `ZFI_ALLOC_BCITM` has no rows for 1000/2025/012.
- All `ZFI_ALLOC_BCHE` headers for the run have `ALLOCATED = N`.
- `ZFI_ALLOC_ITEMS` has no rows for allocation 1.
- The step 5 result is "0 allocation items created". The process status is COMPLETED.

Expected result: the restart rebuilds only the failed substep. All other items stay in `ZFI_ALLOC_BCITM`, and PHASE3 creates the allocation items.

## Cause Hypothesis

`ZCL_FI_ALLOC_STEP_PHASE2~execute` starts with `DELETE FROM zfi_alloc_bcitm` for the company code, fiscal year, fiscal period and allocation.
The framework (`ZCL_FI_PROCESS_INSTANCE=>execute_step`) calls `execute` again on a restart when the step header is not QUEUED or RUNNING.
It does not plan the substeps again, because substeps already exist.
This is a hypothesis. The step header status before the restart and the process log of 2026-12-07 were not available.

## Acceptance Criteria

- **BUG-01 — Restart keeps results:** WHEN step 4 restarts with completed substeps, PHASE2 shall keep their `ZFI_ALLOC_BCITM` rows.
- **BUG-02 — Rerun replaces own rows:** WHEN a substep runs again, PHASE2 shall replace only the `ZFI_ALLOC_BCITM` rows of its own key.
- **BUG-03 — Fresh run starts clean:** WHEN a new process instance starts for the same company code, year, period and allocation, `ZFI_ALLOC_BCITM` shall hold no rows of older runs.
- **BUG-04 — Result after restart:** WHEN a restarted step 4 completes, `ZFI_ALLOC_BCITM` shall hold the same rows as a run without restart.
- **BUG-05 — Unit tests exist:** WHEN the ABAP Unit run starts, PHASE2 shall pass one unit test for each case in the verification table.
- **BUG-06 — Tests prove the fix:** WHEN the fix is removed, the restart and rerun unit tests shall fail.
- **BUG-07 — Tests run alone:** WHEN the unit tests run, they shall use test doubles instead of real allocation data.
- **BUG-08 — Empty input fails:** IF `ZFI_ALLOC_BCITM` has no rows for the run when step 5 starts, THEN PHASE3 shall raise `ZCX_FI_PROCESS_ERROR`.
- **BUG-09 — Rerun in F4P:** WHEN the user reruns 1000/2025/012/1 after the import, `ZFI_ALLOC_ITEMS` shall have rows for the run.
- **BUG-10 — No-change proof:** IF the reproduction passes on current code, THEN the implementer shall record proof in `Notes` (superseding `BUG-01` to `BUG-09`).

## Verification

Each row is one ABAP Unit test method that runs with test doubles. The tests run through ARC-1 (`SAPDiagnose` action `unittest`). Each row is a required case.
The hardening cases (restart from other states, bgRFC, dumps, locks, rollback, PHASE3 after a restart) are in story 3 of this epic.

| # | Case | Setup | Expected |
|---|---|---|---|
| 1 | Normal run | No failure, no restart | Rows for every key, same as before the change |
| 2 | Restart after one failed substep | Substeps 1 and 2 completed, substep 3 reset to not started, step 4 restarted | Rows of substeps 1, 2 and 3 exist |
| 3 | Restart, all substeps completed | Step 4 restarted with no failed substep | No row is deleted or duplicated |
| 4 | Restart, no substep completed | All substeps not started | Same result as a fresh run |
| 5 | Restart, several substeps failed | Substeps 2 and 5 reset, others completed | Rows of all substeps exist, no duplicates |
| 6 | Substep runs twice | Substep 1 runs twice for the same key | One set of rows for that key |
| 7 | Key without items | Substep returns no items, old rows for that key exist | Old rows of that key are removed, no row is added |
| 8 | Other keys untouched | Substep 1 reruns | Rows of every other key are unchanged |
| 9 | Other runs untouched | Rows exist for another company code, year, period or allocation | Those rows are unchanged after a restart and after a fresh run |
| 10 | Fresh run | Old rows exist for the same run parameters, new instance starts | No old row remains before the substeps write |
| 11 | Step header QUEUED or RUNNING | Framework skips `execute` on restart | No row is deleted |
| 12 | No base headers | `ZFI_ALLOC_BCHE` has no rows for the run | Step ends without error, no rows are deleted or added |
| 13 | Key removed by rule | `lv_remove` is true for the key | Substep ends, rows of other keys are unchanged |
| 14 | Partial write, then failure | Substep wrote some rows of its key, then failed, then was reset and rerun | Rows of that key are complete, none missing and none doubled |
| 15 | Failure twice | Substep fails, is reset, fails again, is reset, then succeeds | Rows of all other keys stay. Rows of that key exist once |
| 16 | Two step restarts in a row | Step 4 restarted, failed again, restarted again | Rows of completed substeps stay after both restarts |
| 17 | Step restart with step still failing | Restart, substep fails again | Step ends FAILED. No row of a completed substep is lost |
| 18 | Restart from FAILED | Step 4 header FAILED, restart from step 4 | Rows of completed substeps stay |
| 19 | Empty input for PHASE3 | `ZFI_ALLOC_BCITM` has no rows for the run, step 5 starts | Step 5 ends FAILED with `ZCX_FI_PROCESS_ERROR` and a message |

## References

- parent — _bmad-output/initiative-alloc-process/tickets/epic-safe-step-restart-and-recovery/epic-safe-step-restart-and-recovery.md
- code — `ZCL_FI_ALLOC_STEP_PHASE2` (methods `execute`, `execute_substep`), repository `cz.imcg.fast.ovysledovka`
- framework — `ZCL_FI_PROCESS_INSTANCE=>execute_step`, restart recovery block (EST-199), repository `cz.imcg.fast.planner`
- data — table `ZFI_PROC_STEP`, instance `566F8669000B1FD1BABC46A89381E000`, step 0004 and 0005 (system F4P)

## Notes

- Assumption: PHASE2 code can be tested with test doubles (test seams or an injected data access). If this needs a refactoring of PHASE2, the refactoring is part of this ticket. Not confirmed.
- Decision: 2026-12-08, the user split the tests. Hardening cases are in story 3 (`story-restart-recovery-hardening-tests`).
- Assumption: the PHASE3 guard (`BUG-08`) belongs to this story. Not confirmed by the user.
- Assumption: other steps (for example `ZCL_FI_ALLOC_STEP_CORR_BCHE`) may delete data in `execute` in the same way. They were not checked.
- Assumption: how a fresh run clears old `ZFI_ALLOC_BCITM` rows (BUG-03) was not checked. PHASE1 or the framework may need to do it once the delete leaves PHASE2 `execute`.
- Open question: which status had the step 4 header before the restart? This confirms the hypothesis.
- Wait: this story needs story 1 (framework transport imported), so the two changes stay in separate transports.
- Workaround until the fix: after a failed PHASE2 substep, start the process again from step 1. Do not restart only step 4.
- Decision: 2026-12-08, the user asked for a fix ticket. The user has not yet approved the criteria.
