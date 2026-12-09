---
id: 4
type: story
title: "Dispatch large QUEUE steps in minutes: no linear searches, no row-by-row writes, one destination object"
parent: epic-framework-performance
covers: []
okrs: []
invariants: []
context:
  - _bmad-output/initiative-alloc-process/tickets/epic-framework-performance/tickets/story-reduce-substep-and-polling-overhead.md
after: []
refined: true
hitl: true
risk: medium
target_repository: planner
constitution_principles:
  - "Principle I - DDIC-First"
  - "Principle II - SAP Standards"
  - "Principle V - Error Handling"
---

# Dispatch large QUEUE steps in minutes: no linear searches, no row-by-row writes, one destination object

## Constitution Compliance

- Principle I - DDIC-First: no local TYPE definitions. Use DDIC types such as `ZFI_TT_PROC_STEP`. A new DDIC table type is not needed; if the builder thinks it is, ARC-1 cannot write `TTYP`, so it must be changed in git and pulled with abapGit.
- Principle II - SAP Standards: SAP naming, line length 120 characters or less.
- Principle V - Error Handling: a unit that cannot be registered is still marked `FAILED` with the real cause.
- Target repository: `planner` (`ZCL_FI_PROCESS_INSTANCE=>process_substeps_queued`). The change is in the framework only.

## Description

Before the first substep of a QUEUE step starts, the framework dispatches all substeps: it assigns a queue to each one and registers one bgRFC unit for each one. For 100,000 or more substeps this takes 40 minutes to 7 hours, and no bgRFC unit is visible during this time.
This story makes the dispatch cost grow with the number of substeps and not with its square. It does not change the order or the commit of the dispatch.

## Requirements

Local IDs, because the epic is not refined yet.

- **REQ-01 — Baseline:** WHEN a QUEUE step with 100,000 or more substeps is dispatched, the measurement shall record the minutes until the first substep starts.
- **REQ-02 — Row lookup:** WHEN the dispatch assigns a queue or records a unit, the framework shall find the substep row without a linear search.
- **REQ-03 — Block writes:** WHEN the dispatch writes queue IDs or unit data, the framework shall write the changed substep rows in blocks of several rows per database statement.
- **REQ-04 — One destination object:** WHEN the dispatch registers units for one step, the framework shall create the inbound destination object once for the step.
- **REQ-05 — Same substeps:** WHEN the dispatch finishes, each substep shall have the same queue ID as before, a unit ID and status `QUEUED`.
- **REQ-08 — Same header:** WHEN the dispatch finishes, the framework shall set the step header to `QUEUED`.
- **REQ-06 — Failure path:** IF a unit cannot be registered, THEN the framework shall mark that substep `FAILED` with the error text as before.
- **REQ-07 — Target time:** WHEN a QUEUE step with 170,000 substeps is dispatched, the first substep shall start within 15 minutes.

## Invariants & Boundaries

- Must not change: the status values and the status transitions of substeps, steps and instances.
- Must not change: one `COMMIT WORK` registers all units of the step, and the bgRFC units exist only after it.
- Must not change: the queue naming (`generate_queue_name`), the round-robin assignment and the generation limit of 9.
- Must not change: the restart logic of story 25.1 (`decide_pending_unit`) and the PHASE2 delete of bug 25.2.
- Must not change: the work of story 26.1 (light load in the bgRFC function, count-based polling loop).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01, REQ-07 | Test instance with 100,000 or more substeps | Minutes from step 3 end to first substep start: baseline before, 15 minutes or less (scaled to 170,000 substeps) after | Compare `ENDED_AT` of step 3 with the earliest substep `STARTED_AT` in `ZFI_PROC_STEP`; SAT trace of the dispatch process |
| REQ-02, REQ-03 | Same trace | No `READ TABLE` on the full row table per substep; no single-row `MODIFY` per substep | SAT trace of the dispatch work process (one process, so a parallel-session trace works) |
| REQ-04 | Same trace | One destination object per dispatch | SAT trace or ABAP Unit |
| REQ-05, REQ-08 | Test instance with 5,000 substeps, old and new code | Same queue IDs, unit IDs set, status `QUEUED`, header `QUEUED` | Compare `ZFI_PROC_STEP` rows; table `ZFI_PROC_INST` |
| REQ-06 | Substep with an unknown destination | Substep `FAILED`, error text in SLG1 and in `ERROR_MESSAGE` | ABAP Unit or test run |

Verify: run a test instance with 100,000 or more substeps in F4D. The first substep starts within 15 minutes for 170,000 substeps (or in proportion for fewer), all substeps get a unit ID, and the final statuses and the allocation items are the same as in the earlier run of the same parameters.

## References

- research — conversation of 2026-12-09, analysis of the dispatch of runs in F4P (`ZFI_PROC_INST`, `ZFI_PROC_STEP`) and the debugger and SM66 views of the running instance `…1D2000`
- code — `ZCL_FI_PROCESS_INSTANCE=>process_substeps_queued`: round-robin loop (`READ TABLE mt_steps … WITH KEY`, `MODIFY zfi_proc_step` per substep), dispatch loop (`create` destination, `create_qrfc_unit`, `CALL FUNCTION … IN BACKGROUND UNIT`, `update_step_status` per substep)
- code — `update_step_status`: `READ TABLE mt_steps` by step and substep number, then `MODIFY zfi_proc_step`
- DDIC — `ZFI_TT_PROC_STEP` is a standard table (access mode T), so key reads are linear
- parent — _bmad-output/initiative-alloc-process/tickets/epic-framework-performance/epic-framework-performance.md
- related — story 26.1 (same class, polling loop and bgRFC function), story 25.1 (restart logic in the same method)

## Notes

- Evidence: delay between the end of step 3 and the first substep start in F4P grows about with the square of the substep count: 104,770 substeps 48 minutes; 128,445 substeps 75 minutes; 156,525 substeps 98 minutes; 324,390 substeps 289 to 400 minutes. A fit of 98 × (n / 156,525)² minutes gives 44, 66, 98 and 421 minutes.
- Evidence: the instance `…1D2000` (170,417 substeps) showed queue IDs set after less than 25 minutes (round-robin finished) and unit IDs empty afterwards. SM66 showed 75% CPU and "DB Update ZFI_PROC_STEP". The debugger stood at line 100 with `SY-TABIX` 98,260.
- Evidence: no change in this delay after the DDIC changes of 2026-04-30 and 2026-12-08. Those changes are not the cause.
- Assumption: the cost is mostly the two linear searches and the row-by-row writes. Not measured. REQ-01 and a SAT trace settle it. If the trace shows another main cost, record it here and adjust the tasks before building.
- Assumption: a sorted or hashed access to the rows, or the row reference the loop already has, is enough for REQ-02. Which one is the builder's choice, within Principle I.
- Decision: 2026-12-09, the user set the target of REQ-07 to 15 minutes for 170,000 substeps.
- Decision: 2026-12-09, dispatching in blocks with an intermediate `COMMIT WORK` is not required and is not part of this story. It would change the order of status transitions and touch the restart logic of story 25.1.
- Decision: 2026-12-09, no `after` on story 26.1. Story 26.1 is in production already, and the current allocation process uses it, so this story builds on it.
- Human step (hitl): the user runs the measurement and the larger test instance, and releases and imports the transport.
- Risk: medium. Check beyond the criteria: after the import, one real run in F4P with the same parameters as an earlier run, compare the final allocation items, as in story 26.1.
