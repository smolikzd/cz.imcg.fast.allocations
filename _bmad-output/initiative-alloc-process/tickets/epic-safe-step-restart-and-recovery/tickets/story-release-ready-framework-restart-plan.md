---
title: 'Release-ready framework restart (transport F4DK913979)'
type: bugfix
ticket: '1'
created: '2026-12-08'
status: ready-for-dev
baseline_revision: 'c5afb1e33277d3316285b83077e2627fc7179b0d'
route: full
route_source: auto
risk: high
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context:
  - _bmad-output/initiative-alloc-process/tickets/epic-safe-step-restart-and-recovery/epic-safe-step-restart-and-recovery.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, REQ-08, REQ-09, INV-2

**Problem:** The restart check (EST-216) in `ZCL_FI_PROCESS_INSTANCE=>execute_step` also checks substeps that were just reset from FAILED to PENDING. Their old unit is gone or empty, so the step fails with "Unit was deleted manually". Test `TEST_ADPT_MAP_STATUS_BRKPOINT` still expects "failed", but the adapter already returns "running".

**Approach:** Skip the unit check for substeps reset in this restart, because they get a new unit. Keep the check (fail with unit id) for waiting substeps that have a unit id. Change the test expectation to "running". Prove it with ABAP Unit, then the user releases and imports the transport.

## Boundaries & Constraints

**Always:** `INV-2` restart keeps completed work. Line length 120 or less. Message names the real cause (Principle V).

**Never:** Change the adapter `map_status`. Change the PHASE2 delete (story 2). Release, reassign or change the transport (user only). Add a new repository object (the transport keeps its 33 objects).

**Decisions (2026-12-08, user):**
- Test seam: option A. A private wrapper method for the unit state, and a local test class with `FRIENDS` that gives a fake answer. No new object.
- Transport: changes go into task `F4DK913980` of `F4DK913979`.
- A reset (previously FAILED) substep whose unit state is unknown is always queued again, also when the unit was deleted by hand.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
| --- | --- | --- | --- | --- |
| REQ-01 | Legacy substep | Reset substep, empty `UNIT_ID` | Queued again | No error |
| REQ-02 | Unit removed after run | Reset substep, unit state unknown | Queued again | No error |
| REQ-03 | Unit deleted by hand | Waiting substep, `UNIT_ID` set, state unknown | Step FAILED | Message has unit id |
| REQ-04 | Active unit | Unit runnable, in execution or blocked | Not dispatched again | No error |

</frozen-after-approval>

## Code Map

- `ZCL_FI_PROCESS_INSTANCE=>execute_step` (F4D, lines 940-1399) -- restart block: resets FAILED to PENDING, then the EST-216 loop checks every PENDING substep with `cl_qrfc_client_inbound=>get_unit_state`; `WHEN OTHERS` fails the step. Executed state is accepted. Change only this loop.
- `ZCL_FI_PROCESS_INSTANCE=>process_substeps_queued` -- dispatches all PENDING/RUNNING substeps with a new unit and stores `unit_id`. Do not change.
- `ZCL_FI_PROCESS_INSTANCE` is `FINAL`, `CREATE PRIVATE`, has no test include. `get_unit_state` is a static call, so it cannot be faked today.
- `ZCL_FI_ALLOC_ORCH_ADAPTER=>map_status` -- already returns "running" for BREAKPOINT. Do not change.
- `ZCL_EN_ORCH_HEALTH_CHK_QUERY` test include, `test_adpt_map_status_brkpoint` -- expects `failed`; this is the only failing test (SAPDiagnose unittest, 2026-12-08).

## Tasks & Acceptance

**Execution:**
- [ ] `ZCL_EN_ORCH_HEALTH_CHK_QUERY` (test include) -- expect `zcl_en_orch_engine=>gc_status-running` for BREAKPOINT -- REQ-05, REQ-06
- [ ] `ZCL_FI_PROCESS_INSTANCE` -- remember the substeps reset from FAILED; check units only for the other PENDING substeps with a non-empty `UNIT_ID` -- REQ-01, REQ-02, REQ-03
- [ ] `ZCL_FI_PROCESS_INSTANCE` (test include) -- ABAP Unit for REQ-01 to REQ-04 through a private `get_unit_state` wrapper and a local test class with `FRIENDS` -- proves the fix; write the REQ-01 test first and confirm it fails before the fix
- [ ] Syntax check and ATC on changed objects in F4D -- REQ-07
- [ ] Table queries on `ZFI_PROC_INST` and `ZFI_PROC_STEP` -- REQ-08, REQ-09 (before the import)

**Acceptance Criteria:**
- REQ-01 to REQ-04: as in the matrix, shown by ABAP Unit.
- REQ-06: WHEN the unit tests of `ZCL_EN_ORCH_HEALTH_CHK_QUERY` run, all 50 pass.
- REQ-07: syntax check and ATC report no error.
- REQ-08, REQ-09: checked by the agent before, and confirmed by the user after, the import.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Verification

**Commands:**
- ARC-1 `SAPDiagnose` unittest on `ZCL_EN_ORCH_HEALTH_CHK_QUERY` and `ZCL_FI_PROCESS_INSTANCE` -- expected: all pass
- ARC-1 `SAPDiagnose` syntax and atc on changed objects -- expected: no error

**Manual checks:**
- After the user's import into F4P: restart a test process with a QUEUED step that has a substep without `UNIT_ID`; the step does not fail with "Unit was deleted manually".
