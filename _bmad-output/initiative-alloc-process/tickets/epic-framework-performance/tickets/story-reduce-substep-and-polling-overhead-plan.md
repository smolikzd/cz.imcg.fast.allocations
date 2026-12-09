---
title: 'Reduce per-substep overhead in the bgRFC function and the queue polling loop'
type: refactor
ticket: '1'
created: '2026-12-08'
status: in-review
baseline_revision: 'd79c992f3487509ba050509eeb0b67795e4ee842 (planner git HEAD; SAP F4D is the live baseline, git may lag)'
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context:
  - _bmad-output/initiative-alloc-process/tickets/epic-safe-step-restart-and-recovery/tickets/story-release-ready-framework-restart-plan.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, REQ-08 (local story IDs; epic INV-1 "Same result")

**Problem:** Every substep of a QUEUE step loads all rows of the instance (up to 150,000), writes SLG1 message 002 and searches the full row table several times. The polling loop reloads all rows once per second. This costs about 0.16 seconds per substep.

**Approach:** Measure first. Then load only the rows the bgRFC function needs, drop the log write on load, and make the polling loop read status counts only, with a statistics update every 30 seconds.

## Boundaries & Constraints

**Always:** Same status values and transitions for substeps, steps and instances (INV-1). Failing substeps still write SLG1 message 043 (REQ-04). Dashboard fields (progress, completed substeps, duration, estimations) keep their meaning. Final `mt_steps` and header after the polling loop equal the current result (REQ-07).

**Never:** Change `decide_pending_unit` or the restart logic (story 25.1), or the PHASE2 delete (bug 25.2). Change dashboard code, DDIC objects or step classes in `ovysledovka`. Run `execute`, `save_instance` or `get_steps` consumers on a light-loaded instance. Work on bgRFC parallelism (`queue_count`): that is story 2.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-02, REQ-03 | Substep start | Instance with 5,000+ substeps | Instance has only header row and own substep row; no SLG1 write | Unknown instance raises `zcx_fi_process_error` as before |
| REQ-04 | Substep fails | `execute_substep` fails or raises | SLG1 message 043 saved, substep `FAILED` | Logger errors stay non-critical |
| REQ-05, REQ-06 | Step waits | Polling cycle, less than 30 s since last update | Only status counts are read; no header update | None |
| REQ-06, REQ-07 | Step waits | 30 s passed, or step finished | Rows reloaded, `compute_statistics` run, header saved | Timeout still fails open substeps |

</frozen-after-approval>

## Code Map

Repository `planner` (local `/Users/smolik/DEV/cz.imcg.fast.planner/src`, SAP is edited first via ARC-1, see AGENTS.md §16).

- `zfi_bgrfc.fugr.zfi_bgrfc_exec_substep.abap` -- calls `load_process` (full load); `set_substep_status` 3–4 times; final `SELECT COUNT` queries stay.
- `zcl_fi_process_manager.clas.abap` `load_process` -- wraps `zcl_fi_process_instance=>load`; add a light variant or call the new one directly.
- `zcl_fi_process_instance.clas.abap`:
  - `load_instance` (~l.612): loads all rows, `attach_existing`, message 002, `save`. Keep unchanged for other callers.
  - `update_step_status` (~l.2156): `READ TABLE mt_steps` by step and substep number, then `MODIFY zfi_proc_step`. This is a linear read over all rows now; it works unchanged with two rows.
  - `process_substeps_queued` polling loop (~l.1988): full reload, counts, `compute_statistics`, `MODIFY zfi_proc_inst`, `COMMIT` every second.
  - `compute_statistics` (~l.1440): needs full `mt_steps`. Reuse unchanged, call less often.
  - `load_bal_config` (~l.2919): needed for `get_bal_object` in the FM.
- `zcl_fi_process_null_logger.clas.abap` -- logger to bind to `mo_log` in light mode.
- `zcl_fi_process_instance.clas.testclasses.abap` -- existing unit tests; add new ones here.
- Substep consumers of the instance (checked in `ovysledovka` and `planner`): `get_init_param_value`, `get_definition`, `serialize/deserialize_substep_data` use only the header and definition. `get_steps` is used only outside the bgRFC function (`plan_substeps`, statistics classes).

## Tasks & Acceptance

**Execution:**
- [x] `zcl_fi_process_instance.clas.abap` -- add public `load_for_substep( iv_instance_id, iv_step_number, iv_substep_number )`: reads header row, the two `zfi_proc_step` rows (step header `000000000000` and the substep), definition and `load_bal_config`; binds the null logger; no SLG1 write -- REQ-02, REQ-03
- [x] `zfi_bgrfc_exec_substep.abap` -- use `load_for_substep` instead of `load_process` -- REQ-02
- [x] `zcl_fi_process_instance.clas.abap` -- polling loop: per cycle read `SELECT status, COUNT(*)` for the step; exit when no `PENDING`/`RUNNING`/`QUEUED`; do the `QUEUED` to `RUNNING` header change from the same counts -- REQ-05
- [x] `zcl_fi_process_instance.clas.abap` -- add constant `gc_stats_interval` = 30; reload `mt_steps`, `compute_statistics`, `MODIFY zfi_proc_inst` and `COMMIT` only when 30 s passed; before the loop and after `ENDWHILE` reload `mt_steps` so timeout handling and later code see current rows -- REQ-06, REQ-07
- [ ] `zcl_fi_process_instance.clas.testclasses.abap` (PARTIAL: only the unknown-instance test exists) -- tests: light load holds two rows and no log write; failing substep still logs 043 (use the existing logger test double if present); polling helper returns the same exit decision as the full count -- REQ-02, REQ-03, REQ-04, REQ-05

**Acceptance Criteria:**
- REQ-01: WHEN a substep runs in a test instance with 5,000 or more substeps, the SAT trace shall show the time outside `execute_substep`, recorded before the change.
- REQ-02: WHEN the bgRFC function starts a substep, it shall read only the instance header, the step header row and its own substep row.
- REQ-03: WHEN a substep loads and succeeds, the framework shall not write an SLG1 message.
- REQ-04: IF a substep fails, THEN the framework shall write message 043 to SLG1 and set the substep `FAILED`.
- REQ-05: WHILE a QUEUE step waits, each polling cycle shall read only the substep counts per status.
- REQ-06: WHILE a QUEUE step waits, the framework shall update the statistics and the header at most once per 30 seconds.
- REQ-07: WHEN a QUEUE step finishes, instance, step and substep statuses shall equal the statuses of the current code.
- REQ-08: WHEN the trace of REQ-01 is repeated, the time outside `execute_substep` shall be lower than the baseline.

## Implementation Notes

Done 2026-12-09 in F4D, transport F4DK913979 (SAP first; the abapGit push is pending, git is not updated).
- `ZCL_FI_PROCESS_INSTANCE`: new constant `gc_stats_interval` = 30, public `load_for_substep`, private `load_instance_for_substep`, constructor got optional `iv_step_number` and `iv_substep_number`. The light load keeps 2 rows in `mt_steps` and binds `zcl_fi_process_null_logger`.
- `process_substeps_queued`: counts per status each cycle; reload, `compute_statistics`, header save and commit every 30 s; reload before the timeout handling (it writes whole rows); reload, statistics and header save once after the loop. The final header save after the loop is new and makes the end statistics exact.
- Pushed from SAP: planner commit d1bfc39dd686a565f15873df9d25cddb247ce389 (pull compared with the F4D source: only the changes above, nothing else).
- `ZFI_BGRFC_EXEC_SUBSTEP`: uses `load_for_substep`. Unused `lo_manager` kept.
- Unit test: only `ltcl_light_load` (unknown instance raises). REQ-02 to REQ-07 are not unit tested; they need the test run (see Verification). ABAP Unit: 9 of 9 passed. Activation: class and function active; 2 existing timestamp warnings (lines 901, 2310) are not from this change.
- Baseline (REQ-01, table based, no SAT): run 2000/2025/007 (`...D2F4A000`, 51,497 substeps): substep 0.72 to 0.80 s, pace 0.49 to 0.54 s, gap in the same queue 1.34 to 1.43 s, parallelism about 1.5. Small run 4000/2025/012: pace 0.54 s, gap 1.69 s. bgRFC destination `ZFI_ALLOCATIONS` has Open Connections = 2 (changed 2026-12-03), which probably limits parallelism more than the code does.

## Plan Change Log

## Review Triage Log

## Design Notes

Gate: do REQ-01 first (human). If the gain looks small, record the numbers in the story and stop, as the story notes say.

`mt_steps` in light mode has two rows, so `update_step_status` stays correct and its `MODIFY` writes the same row content as before. The header row is read once at start, like today.

Polling loop sketch (time kept with `GET TIME STAMP`, or `sy-uzeit` with the date):

```abap
SELECT status, COUNT(*) AS cnt FROM zfi_proc_step
  WHERE instance_id = @ms_instance-instance_id AND step_number = @iv_step_number
    AND substep_number > '000000000000' GROUP BY status INTO TABLE @DATA(lt_cnt).
```

Keep repeated code as is; do not add new abstractions. No local TYPE: use `zfi_tt_proc_step` and inline `DATA(...)` only (constitution Principle I). Run the unit tests with ARC-1 `SAPDiagnose`/unit, lint with `lintBeforeWrite=false`.

## Verification

**Commands:**
- ARC-1 ABAP Unit on `ZCL_FI_PROCESS_INSTANCE` -- expected: all tests pass, including the new ones
- ARC-1 `SAPActivate` of the class and the function group -- expected: activated without errors

**Manual checks (human, hitl):**
- SAT trace in F4D of one substep in an instance with 5,000+ substeps, before and after: time outside `execute_substep` is lower after (REQ-01, REQ-02, REQ-03, REQ-05, REQ-08).
- Test instance with 200 substeps, one failing: final rows in `ZFI_PROC_STEP` equal those before the change (REQ-07); SLG1 shows 043 (REQ-04).
- Step waiting 2 minutes: `ZFI_PROC_INST` changes about every 30 seconds (REQ-06).
- After import, one real run in F4P with the same parameters as before: same final result.
