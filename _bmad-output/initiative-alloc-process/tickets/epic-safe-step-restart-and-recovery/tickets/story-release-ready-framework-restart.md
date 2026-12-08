---
tracker_id: ""
id: 1
type: story
title: "Release-ready framework restart (transport F4DK913979)"
parent: epic-safe-step-restart-and-recovery
covers: []
okrs: []
invariants: []
context:
  - _bmad-output/initiative-alloc-process/tickets/epic-safe-step-restart-and-recovery/epic-safe-step-restart-and-recovery.md
after: []
assignee: ""
refined: false
hitl: true
risk: high
target_repository: planner
constitution_principles:
  - "Principle V - Error Handling"
  - "Principle II - SAP Standards"
---

# Release-ready framework restart (transport F4DK913979)

## Constitution Compliance

- Principle V - Error Handling: a step fails only for a real error, and the message names the real cause.
- Principle II - SAP Standards: SAP naming, line length 120 characters or less.
- Target repository: `planner` (`ZCL_FI_PROCESS_INSTANCE`). The adapter test is in `cz.en.orch` and the adapter is in `ovysledovka`.

## Description

Transport `F4DK913979` (33 objects, open in F4D since April 2026) is not safe to import into F4P yet.
This story fixes the restart check (EST-216), updates one failing unit test, proves the result with tests, and ends with the release and the import by the user.

## Requirements

Local IDs, because the epic is not refined yet.

- **REQ-01 — Legacy substep:** WHEN a restart finds a reset substep with an empty `UNIT_ID`, the framework shall queue that substep again.
- **REQ-02 — Removed unit after run:** WHEN a restart finds a reset substep whose bgRFC unit no longer exists after it ran, the framework shall queue that substep again.
- **REQ-03 — Unit deleted by hand:** IF a waiting substep has no existing unit, THEN the framework shall fail the step and name the unit id.
- **REQ-04 — Active units untouched:** WHEN a restart finds a unit that is runnable, in execution or blocked, the framework shall not dispatch that substep again.
- **REQ-05 — BREAKPOINT mapping:** WHEN a process reaches status BREAKPOINT, the adapter shall return the status "running".
- **REQ-06 — Tests agree:** WHEN the unit tests of `ZCL_EN_ORCH_HEALTH_CHK_QUERY` run, all tests shall pass.
- **REQ-07 — Checks clean:** WHEN the syntax check and ATC run for the changed objects, they shall report no error.
- **REQ-08 — Import timing:** WHEN the user imports the transport into F4P, no process instance shall be in an active status.
- **REQ-09 — Data kept:** WHEN the import finishes, `ZFI_PROC_STEP` shall keep all rows and all `QUEUE_ID` values.

## Invariants & Boundaries

- Binding invariants: `INV-2` (restart keeps completed work, epic).
- Must not change: the status mapping of other process statuses in the adapter.
- Must not change: the PHASE2 delete. Story 2 changes it.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01 | QUEUED step, one FAILED substep, empty `UNIT_ID` | Substep queued again, step not failed | ABAP Unit |
| REQ-02 | FAILED substep, unit state unknown, `UNIT_ID` set | Substep queued again | ABAP Unit |
| REQ-03 | Waiting substep, unit state unknown, `UNIT_ID` set | Step FAILED, message has the unit id | ABAP Unit |
| REQ-04 | Substep with unit in execution | Not dispatched again | ABAP Unit |
| REQ-05, REQ-06 | `TEST_ADPT_MAP_STATUS_BRKPOINT` expects "running" | 50 of 50 tests pass | ARC-1 `SAPDiagnose` unittest |
| REQ-07 | Changed objects in F4D | No syntax error, no ATC finding | ARC-1 `SAPDiagnose` syntax, atc |
| REQ-08 | `ZFI_PROC_INST` before import | No row in RUNNING, QUEUED, EXECREQ, RESTREQ, BREAKPOINT status | ARC-1 table query |
| REQ-09 | Row count and longest `QUEUE_ID` before and after | Same row count, no value cut | ARC-1 table query |

Verify: after the import, restart a test process with a QUEUED step that has a substep without `UNIT_ID`; the step does not fail with "Unit was deleted manually".

## References

- parent — _bmad-output/initiative-alloc-process/tickets/epic-safe-step-restart-and-recovery/epic-safe-step-restart-and-recovery.md
- code — `ZCL_FI_PROCESS_INSTANCE=>execute_step`, `process_substeps_queued` in F4D, transport `F4DK913979` (task `F4DK913980`), not released
- code — `ZCL_FI_ALLOC_ORCH_ADAPTER=>map_status`, test `LTCL_HEALTH_CHK_QUERY` in `ZCL_EN_ORCH_HEALTH_CHK_QUERY`
- data — `ZFI_PROC_STEP` (new column `UNIT_ID`; `QUEUE_ID` type STRING to CHAR 40; longest existing value 22 characters, checked 2026-12-08 in F4P)

## Notes

- Human step: the user releases `F4DK913979` and imports it into F4P. The agent never releases or changes a transport.
- Decision: 2026-12-08, the user chose BREAKPOINT = "running". Only the unit test changes. The adapter stays as it is.
- Decision: 2026-12-08, the restart check is treated as a defect, because the code is old and the user is not sure it works.
- Open question: how long does bgRFC keep executed units? This decides whether `REQ-02` happens in practice.
- Assumption: the restart check fails for reset substeps with an empty `UNIT_ID`. This is from reading the source and it was not run. Confirm with a test first. If it does not fail, record proof here and cut `REQ-01`.
- Assumption: a real fix needs a condition for an empty `UNIT_ID` in the check loop. The check loop also covers substeps that are reset from FAILED.
