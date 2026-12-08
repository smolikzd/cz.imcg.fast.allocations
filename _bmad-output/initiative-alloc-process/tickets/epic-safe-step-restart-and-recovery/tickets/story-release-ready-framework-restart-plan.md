---
title: 'Release-ready framework restart (transport F4DK913979)'
type: bugfix
ticket: '1'
created: '2026-12-08'
status: in-review
baseline_revision: 'planner f4e734c366ead2cb697f53725990ef5c1164f670 (work is done live in F4D; git lags)'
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

**Problem:** The restart check (EST-216) in `ZCL_FI_PROCESS_INSTANCE=>execute_step` fails a step for every PENDING substep
whose bgRFC unit state is unknown. This includes substeps with an empty `UNIT_ID` and substeps that were just reset from
FAILED, whose unit already ran. One unit test (`TEST_ADPT_MAP_STATUS_BRKPOINT`) also disagrees with the decided mapping.

**Approach:** Decide per PENDING substep with a small pure method (reset or waiting, unit state), so that the rules are
unit-testable without bgRFC. Fix the one test to expect "running". Prove with ABAP Unit, syntax check and ATC in F4D.

## Boundaries & Constraints

**Always:** `INV-2` restart keeps completed work. Only FAILED substeps are reset. Units that are runnable, in execution
or blocked are never dispatched again.

**Never:** Change `map_status` in `ZCL_FI_ALLOC_ORCH_ADAPTER`. Change the PHASE2 delete (story 2). Release, create or
change a transport (the user does this). Add local TYPE definitions (Principle I/V of the constitution).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | Legacy substep | Reset substep, empty `UNIT_ID` | Stays PENDING, is queued again | No error |
| REQ-02 | Unit gone after run | Reset substep, `UNIT_ID` set, state unknown | Stays PENDING, is queued again | No error |
| REQ-03 | Unit deleted by hand | Waiting (not reset) substep, `UNIT_ID` set, state unknown | Step FAILED | Message names the unit id |
| REQ-04 | Active unit | Unit runnable, in execution or blocked | Substep is not dispatched again | No error |
| Decision | Executed unit | Reset substep, unit state "executed" | Stays PENDING, is queued again | No error |
| Decision | Reset substep, active unit | Unit runnable, in execution or blocked | Substep status set back to QUEUED | No error |
| Decision | Legacy waiting substep | Not reset, empty `UNIT_ID` | Stays PENDING, is queued again | No error |

</frozen-after-approval>

## Code Map

- `ZCL_FI_PROCESS_INSTANCE=>execute_step` (F4D, lines ~958-1030) -- reset loop (FAILED to PENDING), then EST-216 check loop; calls `process_substeps_queued` after.
- `ZCL_FI_PROCESS_INSTANCE=>process_substeps_queued` -- dispatches every PENDING/RUNNING substep and sets `UNIT_ID`. Do not change.
- `ZCL_FI_PROCESS_INSTANCE` is FINAL, CREATE PRIVATE, and has no test include yet. A local test class needs `LOCAL FRIENDS`.
- `ZCL_EN_ORCH_HEALTH_CHK_QUERY` test include -- `test_adpt_map_status_brkpoint` expects failed; change to running.
- `ZCL_FI_ALLOC_ORCH_ADAPTER=>map_status` -- BREAKPOINT already returns running. Do not change.
- Unit state API: `cl_qrfc_client_inbound=>get_unit_state`; constants in `if_bgrfc_client`.

## Tasks & Acceptance

**Execution:**
- [ ] (not done: see notes) `ZCL_FI_PROCESS_INSTANCE` test include -- new test for the current behavior first (substep with empty `UNIT_ID`) -- confirms or cuts REQ-01
- [x] `ZCL_FI_PROCESS_INSTANCE=>execute_step` -- remember which substeps were reset; add a private pure decision method; use it in the check loop -- REQ-01 to REQ-04
- [x] `ZCL_FI_PROCESS_INSTANCE` test include -- ABAP Unit for the decision method, one test per matrix row -- REQ-01 to REQ-04
- [x] `ZCL_EN_ORCH_HEALTH_CHK_QUERY` test include -- BREAKPOINT test expects running -- REQ-05, REQ-06
- [x] F4D -- syntax check, ATC and unit tests for changed objects -- REQ-07
- [ ] User -- stage and push with abapGit; release `F4DK913979`; import to F4P when no instance is active -- REQ-08, REQ-09

**Acceptance Criteria:**
- REQ-05, REQ-06: WHEN the unit tests of `ZCL_EN_ORCH_HEALTH_CHK_QUERY` run, 50 of 50 tests shall pass.
- REQ-07: WHEN syntax check and ATC run for changed objects, they shall report no error.
- REQ-08: WHEN the user imports into F4P, no instance shall be in RUNNING, QUEUED, EXECREQ, RESTREQ or BREAKPOINT.
- REQ-09: WHEN the import finishes, `ZFI_PROC_STEP` shall keep its row count and no `QUEUE_ID` value shall be cut.

## Implementation Notes

- Done live in F4D, transport F4DK913979. Changed: `ZCL_FI_PROCESS_INSTANCE` (`execute_step`, new static `decide_pending_unit`, new local test class `LTCL_UNIT_DECISION`, 8 tests pass) and test `TEST_ADPT_MAP_STATUS_BRKPOINT` in `ZCL_EN_ORCH_HEALTH_CHK_QUERY` (50 of 50 pass).
- The decision method is static (the constructor needs a process type or instance id, so tests cannot create an instance). `SKIP` sets the substep to QUEUED and writes it to the DB.
- The first task (test of the old behavior before the fix) was not run: `execute_step` cannot be unit tested without bgRFC. The defect follows from the code: an empty `UNIT_ID` gave state unknown and went to the fail branch.
- Syntax check: no error (2 old warnings). ATC `ZCL_FI_PROCESS_INSTANCE`: none. ATC `ZCL_EN_ORCH_HEALTH_CHK_QUERY`: priority 3 SELECT SINGLE findings in old methods, not changed here.
- Not run: restart end to end with a real bgRFC unit; REQ-08, REQ-09 and the F4P import are for the user.
- ARC-1 settings for F4D were widened (packages ZFI_PROCESS, ZEN_ORCH; transport F4DK913979) in the OpenCode config.

## Plan Change Log

## Review Triage Log

## Design Notes

Decision method result: `REQUEUE` (leave PENDING), `SKIP` (do not dispatch), `FAIL`. Inputs: unit id, unit state, reset flag.

## Verification

**Commands:**
- `SAPDiagnose unittest` for `ZCL_FI_PROCESS_INSTANCE` and `ZCL_EN_ORCH_HEALTH_CHK_QUERY` -- expected: all pass
- `SAPDiagnose syntax` and `atc` for changed objects -- expected: no error

**Manual checks (if no CLI):**
- After import: restart a test process with a QUEUED step that has a substep without `UNIT_ID`; the step does not fail with "Unit was deleted manually".

## Delivery

- status: in-review. Not done until the user releases `F4DK913979` and imports it into F4P (REQ-08, REQ-09) and the manual check passes.
- date: 2026-12-08
- commit_hash: d79c992f3487509ba050509eeb0b67795e4ee842
- commit_repository: cz.imcg.fast.planner (`ZCL_FI_PROCESS_INSTANCE`, pushed from SAP with abapGit)
- commit_hash: c2da452a870bec1c500f0cc3dc4860fc47b1f584
- commit_repository: cz.en.orch (`ZCL_EN_ORCH_HEALTH_CHK_QUERY` test)
- notes: git source checked identical to SAP on 2026-12-08. Unit tests 8 of 8 and 50 of 50 pass in F4D.
