---
title: 'Dispatch large QUEUE steps in minutes: no linear searches, no row-by-row writes, one destination object'
type: refactor
ticket: '4'
created: '2026-12-09'
status: in-progress
baseline_revision: 'c9bd1598d35ef865117d6d3a04ef53dae19c5fea (planning repo); planner git d1bfc39dd686a565f15873df9d25cddb247ce389 equals F4D class version 00013 (SAP is the live baseline)'
route: full
route_source: pinned
risk: medium
review: quick
review_source: pinned
lenses_ran: [adversarial, edge-case-hunter, verification-gap]
review_loop_iteration: 0
context:
  - _bmad-output/initiative-alloc-process/tickets/epic-framework-performance/tickets/story-reduce-substep-and-polling-overhead-plan.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, REQ-08 (local story IDs; epic INV-1 "Same result")

**Problem:** `process_substeps_queued` searches the standard table `mt_steps` linearly and writes one row per `MODIFY` for every substep, and creates the destination object per substep. The time grows with n squared: 98 minutes before the first substep for 156,525 substeps.

**Approach:** Work on the rows the loops already hold, write them in blocks, and create the destination object once. Keep order, statuses and the single `COMMIT WORK`.

## Boundaries & Constraints

**Always:** Same status values and transitions, queue names, round-robin, generation limit 9, one `COMMIT WORK` for all units. A unit that cannot be registered still marks that substep `FAILED` with the real cause. No local TYPE (Principle I), lines of 120 characters or less.

**Never:** Change `decide_pending_unit`, the restart logic (25.1), the PHASE2 delete (25.2), the work of story 26.1, DDIC objects. No dispatch in blocks with intermediate commits. No transport action other than writing to F4DK913979.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-05 | Normal dispatch | 5,000 PENDING substeps | Same queue IDs as before, unit ID set, status `QUEUED` after the commit | None |
| REQ-08 | End of dispatch | All units registered | Step header `QUEUED` | None |
| REQ-06 | Unit cannot be registered | Unknown destination | Substep `FAILED`, real cause in `ERROR_MESSAGE`; units of earlier substeps are written before | Logged as before |
| REQ-04 | One step | Any number of substeps | One `cl_bgrfc_destination_inbound=>create` call per dispatch | None |

</frozen-after-approval>

## Code Map

- `ZCL_FI_PROCESS_INSTANCE=>process_substeps_queued` (git `src/zcl_fi_process_instance.clas.abap` l.1736): round-robin loop (l.1793, `MODIFY` and `READ TABLE mt_steps` per row), dispatch loop (l.1827 to 1956), polling loop from l.2027 (story 26.1, do not touch).
- `update_step_status` (l.2217): linear read of `mt_steps`. Stays unchanged. Only the failure path still calls it during dispatch.
- `mt_steps` is reloaded from the database before the polling loop, so its in-memory state after dispatch does not matter.

## Tasks & Acceptance

**Execution:**
- [ ] `process_substeps_queued` round-robin: assign `queue_id` in `lt_all`, then one `MODIFY zfi_proc_step FROM TABLE lt_all`; no `READ TABLE mt_steps`; reload `mt_steps` once after the commit so the failure path sees the queue IDs -- REQ-02, REQ-03
- [ ] dispatch loop: create the destination once (lazy, inside the `TRY`); on success set status `PENDING`, `result_data`, `unit_id` on the row `ls_unit` and collect it in `lt_disp`; write `lt_disp` with one `MODIFY ... FROM TABLE` before the failure path, before the generation-limit exception and before the commit -- REQ-02, REQ-03, REQ-04, REQ-05
- [ ] ABAP Unit: keep 9 of 9 green; add a test only if feasible without a bgRFC system -- REQ-06
- [ ] SAT trace and run by the user (hitl) -- REQ-01, REQ-07

**Acceptance Criteria:**
- REQ-02: WHEN the dispatch assigns a queue or records a unit, it shall not search `mt_steps`.
- REQ-03: WHEN the dispatch writes rows, it shall use `MODIFY ... FROM TABLE`.
- REQ-04: WHEN a step is dispatched, the destination object shall be created once.
- REQ-05, REQ-08: WHEN the dispatch finishes, queue IDs equal the old ones, unit IDs are set, substeps are `QUEUED`, the header is `QUEUED`.
- REQ-06: IF a unit cannot be registered, THEN that substep shall be `FAILED` with the error text.
- REQ-07: WHEN 170,000 substeps are dispatched, the first substep shall start within 15 minutes.

## Implementation Notes

Done 2026-12-09 in F4D, transport F4DK917520 (F4DK913979 was already released; the user named F4DK917520). SAP first; the abapGit push is pending.
- `ZCL_FI_PROCESS_INSTANCE=>process_substeps_queued` only. Round-robin: one `MODIFY ... FROM TABLE lt_all`, no `READ TABLE mt_steps`, `mt_steps` reloaded once. Dispatch: destination created once (`IF my_destination IS NOT BOUND`), successful rows collected in `lt_disp` (`zfi_tt_proc_step`) and written in one block before the failure path, before the generation-limit exception and before the commit. Failure path unchanged (`update_step_status`).
- Sync check: F4D method equals git d1bfc39 (16,922 characters, 381 lines). Activation OK, 2 old timestamp warnings. ABAP Unit 9 of 9 passed. No unit test for REQ-02 to REQ-06; they need the test run.
- Pushed from SAP: planner commit f05176c9e906d4fea8632ec4004b67aa70deeea2 (one file; the pull equals the F4D method, 17,225 characters; only the changes above).
- Decision 2026-12-09 (user): no test with made-up data in F4D, because the data volume exists only in F4P. The measurement is one real run in F4P after the import. No SAT trace in F4P unless the user asks. Reason for low risk: only the orchestration changed, the step classes are untouched.
- Memory check F4P (TPFET): heap_area_dia and heap_area_nondia 8 GB, ztta/roll_extension 12 GB. One row is about 0.9 KB (strings 79 and 45 characters), so 170,000 rows are about 150 MB per copy and the method holds up to about 5 copies, about 0.75 GB. No memory risk.
- Open: SAT trace and run with 100,000 or more substeps (user), then measurement.

## Design Notes

Repeated code stays repeated (the block flush appears three times); no new method, so no definition change. No DDIC change.

## Verification

- ARC-1 `SAPActivate` of the class, then `SAPDiagnose(action="unittest")`: all tests pass.
- Human (hitl): SAT trace of the dispatch, and a run with 100,000 or more substeps and a new allocation ID; then ARC-1 calculation of minutes from step 0003 `ENDED_AT` to the earliest step 0004 substep `STARTED_AT`, compared with the baselines (104,770: 48 min; 128,445: 75 min; 156,525: 98 min), and `ZFI_ALLOC_ITEMS` compared with an earlier run.

## Measurements

Run `…D1D2000` in F4P (allocation 1, company code 1000, 2026/009, 170,417 substeps), old dispatch code, story 26.1 active. All times UTC.

- Dispatch (old code): step 0003 ended 08:50:20, first step 0004 substep started 10:29:53, so 99.6 minutes (baseline for REQ-01 at 170,417 substeps).
- Snapshot before the change of the bgRFC parallelism (header: 15,923 of 170,417 completed at 11:19:56), four windows of 5 minutes, substeps ended in the window:

| Window | Substeps | Per second | Average substep duration (s) | Parallelism |
|---|---|---|---|---|
| 11:00 to 11:05 | 1,666 | 5.55 | 0.593 | 3.29 |
| 11:05 to 11:10 | 1,739 | 5.80 | 0.584 | 3.39 |
| 11:10 to 11:15 | 1,707 | 5.69 | 0.587 | 3.34 |
| 11:15 to 11:20 | 1,744 | 5.81 | 0.579 | 3.37 |

- All 5 queues are used equally (about 340 substeps each per window), no failed substeps. Parallelism = per second x average duration. Estimate before the change: about 5.7 per second, step 0004 ends about 19:00 UTC.

## Review Triage Log

Review 2026-12-09 of the diff planner d1bfc39..f05176c (3 lenses, 30 findings, many overlapping). Fixed in F4D (transport F4DK917520, second edit, not yet pushed by abapGit):
- `mt_steps` was not updated for dispatched rows, but `save_instance` writes the whole `mt_steps`, so an exception path could overwrite unit IDs. Fix: after `APPEND ... TO lt_disp` the row in `mt_steps` gets status, result_data and unit_id (binary search, `mt_steps` is sorted by step and substep after the reload).
- The safety branch (queue_id initial) commits in the loop while `lt_disp` was not written. Fix: flush `lt_disp` before it.
- The exception "still has no queue_id" did not flush `lt_disp`. Fix: flush before it.
- After a failed unit the destination object is reused. Fix: `CLEAR my_destination` in the CATCH, so the next substep gets a fresh object (as before).
Not changed, with reason:
- Mid-dispatch commit in the failure path (`update_step_status` commits), dead `sy-subrc` check after `COMMIT WORK`, kept error text on restart: all existing behavior, and the story says status transitions and commit order must not change.
- `sy-subrc` of `MODIFY ... FROM TABLE`: database errors end in a dump, not in `sy-subrc`.
- Full reload of `mt_steps` after the round-robin: the 26.1 code reloads it the same way before the polling loop, and every `update_step_status` already writes the row at once.
- Sorted secondary key on `mt_steps`: needs a change of the class definition; the failure path reads linearly only for failing substeps.
Verification gap (accepted): REQ-04 to REQ-08 and the 15-minute target can only be proven by a real dispatch. The cheap check is a real run with about 200 substeps before the large run.
