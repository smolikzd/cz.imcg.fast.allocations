---
type: bug
title: "Restart check for bgRFC units fails the step for reset substeps without a unit id"
parent: none
covers: []
invariants: []
context:
  - _bmad-output/backlog/bug-phase2-restart-deletes-completed-substep-items.md
after: []
refined: false
hitl: false
risk: medium
severity: P2
target_repository: planner
constitution_principles:
  - "Principle V - Error Handling"
  - "Principle II - SAP Standards"
---

# Restart check for bgRFC units fails the step for reset substeps without a unit id

## Constitution Compliance

- Principle V - Error Handling: the step fails only for a real error, and the message names the real cause.
- Principle II - SAP Standards: SAP naming, line length 120 characters or less.
- Target repository: `planner` (class `ZCL_FI_PROCESS_INSTANCE`, table `ZFI_PROC_STEP`).

## Description

Transport `F4DK913979` (not released, F4D only) adds a restart check (EST-216) to `ZCL_FI_PROCESS_INSTANCE=>execute_step`.
On a restart of a QUEUED or RUNNING step, the framework resets FAILED substeps to PENDING.
It then asks the bgRFC API for the state of the unit of every PENDING substep, and it fails the step with "Unit was deleted manually" when the state is not runnable, in execution, blocked or executed.
The check cannot tell a deleted unit from a substep that has no unit id, or from a unit that bgRFC already removed after it ran.
The restart shall not fail the step in these cases.

## Reproduction

Found by reading the source in F4D (2026-12-08). It was not run. Please confirm first.

1. Take an instance created before the new column `ZFI_PROC_STEP-UNIT_ID` exists, with a QUEUE-mode step in status QUEUED or RUNNING and one substep in FAILED.
2. Restart the process from that step.
3. Actual (expected from the code): the substep becomes PENDING, `UNIT_ID` is empty, `get_unit_state` returns an unknown state, and the step ends FAILED with "Unit was deleted manually".
4. Expected: the failed substep is queued again and the step continues.

Second case to check: a FAILED substep whose bgRFC unit already ran and was removed by bgRFC after its retention time. The same message appears, although nobody deleted a unit.

## Cause Hypothesis

The check loop in `execute_step` selects every PENDING substep, and the comment says "already dispatched".
The loop has no condition for an empty `UNIT_ID`, and it does not separate substeps that the restart just reset from substeps that wait in the queue.
`UNIT_ID` is a new column, so every row created before the transport has an empty value.
This is a hypothesis from the source. The behavior of `cl_qrfc_client_inbound=>get_unit_state` for an empty or removed unit was not tested.

## Acceptance Criteria

- **BUG-01 — Legacy substep:** WHEN a restart finds a reset substep with an empty `UNIT_ID`, the framework shall queue that substep again.
- **BUG-02 — Removed unit after run:** WHEN a restart finds a reset substep whose unit bgRFC already removed, the framework shall queue that substep again.
- **BUG-03 — Unit deleted by hand:** IF a waiting substep has no existing unit, THEN the framework shall fail the step and name the unit id.
- **BUG-04 — Active units untouched:** WHEN a restart finds a unit that is runnable, in execution or blocked, the framework shall not dispatch that substep again.
- **BUG-05 — Regression tests:** WHEN the test suite runs, new regression tests shall fail without the fix and pass across affected cases.
- **BUG-06 — No-change proof:** IF the reproduction passes on current code, THEN the implementer shall record proof in `Notes` (superseding `BUG-01` to `BUG-05`).

## Verification

| Case | Input | Expected |
|---|---|---|
| Legacy rows | QUEUED step, one FAILED substep, empty `UNIT_ID` | Substep queued again, step not failed |
| Unit removed after run | FAILED substep, unit state unknown, `UNIT_ID` set | Substep queued again |
| Unit deleted by hand | Substep waiting, unit state unknown, `UNIT_ID` set | Step FAILED, message has the unit id |
| Active unit | Substep in execution | Not dispatched again |

## References

- parent — none (standalone bug)
- code — `ZCL_FI_PROCESS_INSTANCE=>execute_step` in F4D, transport `F4DK913979` (task `F4DK913980`), not released
- related — `_bmad-output/backlog/bug-phase2-restart-deletes-completed-substep-items.md`

## Notes

- Decision: 2026-12-08, the user asked for this ticket. The user is not sure the defect is real, because the code is old (April 2026).
- Open question: does this check run for substeps that were never dispatched? In `process_substeps_queued` all substeps get a unit id at dispatch, so in new instances only reset substeps are affected.
- Open question: how long does bgRFC keep executed units? This decides whether the second case happens.
- Assumption: this must be settled before F4DK913979 is released and imported into F4P. No process instance is active in F4P now (checked 2026-12-08).
