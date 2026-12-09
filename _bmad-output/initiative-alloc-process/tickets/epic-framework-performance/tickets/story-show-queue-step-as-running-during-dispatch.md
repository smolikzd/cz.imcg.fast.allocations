---
id: 5
type: story
title: "Show a QUEUE step as Running, with start time and substep total, while its substeps are dispatched"
parent: epic-framework-performance
covers: []
okrs: []
invariants: []
context:
  - _bmad-output/initiative-alloc-process/tickets/epic-framework-performance/tickets/story-dispatch-large-queue-steps-in-minutes-no-linear-searches-no.md
after: [4]
refined: true
hitl: true
risk: medium
target_repository: planner
constitution_principles:
  - "Principle II - SAP Standards"
  - "Principle V - Error Handling"
---

# Show a QUEUE step as Running, with start time and substep total, while its substeps are dispatched

## Constitution Compliance

- Principle II - SAP Standards: SAP naming, line length 120 characters or less.
- Principle V - Error Handling: if the dispatch is interrupted, the step is not left in a state that blocks a restart.
- Target repository: `planner` (`ZCL_FI_PROCESS_INSTANCE`, methods `execute_step` and `process_substeps_queued`). The dashboard code is not changed.

## Description

A QUEUE step first plans its substeps, then assigns queues and registers one bgRFC unit for each substep. For 100,000 or more substeps this takes from minutes to hours.
During this time the framework keeps the step header at `PENDING` and the instance counts 0 substeps. The dashboard shows the step as Pending, without start time, and users think that nothing happens, although the work process is busy.
This story makes the step visible as running from the start of the dispatch. It does not make the dispatch faster (story 26.4) and does not change the order or the commit of the dispatch.

## Requirements

Local IDs, because the epic is not refined yet.

- **REQ-01 — Running at start:** WHEN a QUEUE step starts planning its substeps, the framework shall set the step header to `RUNNING` and write its start time.
- **REQ-02 — Visible before dispatch:** WHEN the step header is set to `RUNNING`, the framework shall commit that change before the dispatch of the first unit begins.
- **REQ-03 — Substep total:** WHEN the substeps are planned, the framework shall write the total number of substeps to the process instance before the dispatch begins.
- **REQ-04 — Same end state:** WHEN the dispatch finishes, the framework shall set the step header to `QUEUED` and later to `RUNNING` and `COMPLETED` as before.
- **REQ-05 — Interrupted dispatch:** IF the dispatch is interrupted before its commit, THEN a restart shall plan and dispatch the substeps again.
- **REQ-06 — Start time kept:** WHEN the step goes from `QUEUED` to `RUNNING` and `COMPLETED`, the framework shall keep the start time from REQ-01.

## Invariants & Boundaries

- Must not change: one `COMMIT WORK` registers all units of the step, and the bgRFC units exist only after it.
- Must not change: the status values of substeps and the transitions of substeps and instances.
- Must not change: the restart logic of story 25.1 (`decide_pending_unit`), including the check in `execute_step` that skips planning for a step already `QUEUED` or `RUNNING`.
- Must not change: the dispatch of story 26.4 and the polling loop of story 26.1.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01, REQ-02, REQ-03 | Test instance with 5,000 or more substeps, read during the dispatch | Step header `RUNNING` with start time; instance `TOTAL_SUBSTEPS` greater than 0; no unit registered yet | Read `ZFI_PROC_STEP` and `ZFI_PROC_INST` with ARC-1 while the dispatch runs; dashboard shows the step as Running |
| REQ-04, REQ-06 | Same instance, after it ends | Header goes `QUEUED`, `RUNNING`, `COMPLETED`; start time is the one from the dispatch start | Compare `ZFI_PROC_STEP` after the run |
| REQ-05 | Cancel the dispatch job before its commit, then restart the instance | Substeps are planned and dispatched again, none is skipped, none is run twice | Run in F4D; compare substep and unit rows with a normal run |

Verify: run a test instance with 5,000 or more substeps in F4D. Read the step header during the dispatch and see `RUNNING` with a start time and a substep total. After the run, the final statuses equal those of an earlier run with the same parameters, and a restart after an interrupted dispatch works.

## References

- research — conversation of 2026-12-09, F4P screenshot of allocation run 1000/2025/012/1 (step 4 Pending, Duration 55m) and SM66 entry (`CL_BGRFC_DB_HELPER`, DB Insert on `QRFC_I_QIN`)
- data — F4P instance `566F15D400081FD1BCF932F76244A000`: step 4 header `PENDING` without start time, more than 324,000 substeps with queue IDs and empty unit IDs, instance `TOTAL_SUBSTEPS` 0
- code — `ZCL_FI_PROCESS_INSTANCE=>execute_step`: initial status of a QUEUE step is `PENDING`, of other steps `RUNNING`; skip check for steps `QUEUED` or `RUNNING`
- code — `ZCL_FI_PROCESS_INSTANCE=>process_substeps_queued`: header set to `QUEUED` only after the dispatch commit
- parent — _bmad-output/initiative-alloc-process/tickets/epic-framework-performance/epic-framework-performance.md
- related — story 26.4 (same method; speeds up the dispatch), story 25.1 (restart logic)

## Notes

- Decision: 2026-12-09, the user accepted the assumption below about the restart check.
- Assumption: the `PENDING` start status of a QUEUE step is there on purpose, so that a restart does not skip planning (check in `execute_step`). Setting `RUNNING` early needs another way to tell an interrupted dispatch from a running one, for example a check that no unit exists yet. The builder chooses the way and shows it works for REQ-05.
- Assumption: the dashboard reads the step status and start time from `ZFI_PROC_STEP` and the substep total from `ZFI_PROC_INST`, so no dashboard change is needed. Confirm with one test run.
- Decision: 2026-12-09, the user chose that this story is built after story 26.4, because both change `process_substeps_queued`.
- Out of scope: progress during the dispatch (number of units registered). The dispatch is one `COMMIT WORK`, so such a number would not be visible to other sessions without a commit. Open question: is a progress number needed after 26.4 is built?
- Human step (hitl): the user runs the larger test instance, checks the dashboard, and releases and imports the transport.
- Risk: medium. Check beyond the criteria: after the import, one real run in F4P, watch the step during the dispatch and compare the final allocation items with an earlier run.
