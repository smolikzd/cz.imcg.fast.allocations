---
id: 1
type: story
title: "Reduce per-substep overhead in the bgRFC function and the queue polling loop"
parent: epic-framework-performance
covers: []
okrs: []
invariants: []
context:
  - _bmad-output/initiative-alloc-process/tickets/epic-safe-step-restart-and-recovery/tickets/story-release-ready-framework-restart-plan.md
after: []
refined: true
hitl: true
risk: medium
target_repository: planner
constitution_principles:
  - "Principle V - Error Handling"
  - "Principle II - SAP Standards"
  - "Principle I - DDIC-First"
---

# Reduce per-substep overhead in the bgRFC function and the queue polling loop

## Constitution Compliance

- Principle V - Error Handling: a failing substep is still logged to SLG1 and fails with the real cause.
- Principle II - SAP Standards: SAP naming, line length 120 characters or less.
- Principle I - DDIC-First: no local TYPE definitions.
- Target repository: `planner` (`ZFI_BGRFC_EXEC_SUBSTEP`, `ZCL_FI_PROCESS_INSTANCE`). The change is in the framework only.

## Description

A QUEUE step such as PHASE2 runs 50,000 to 150,000 substeps, and each substep runs for about 0.7 seconds. Around every substep the framework does extra work that grows with the size of the instance.
This story removes the two cheapest sources of that extra work: the full instance load with an SLG1 write in every substep, and the full reload of all rows once per second in the polling loop.
It starts with a measurement, so the gain is known and not only assumed.

## Requirements

Local IDs, because the epic is not refined yet.

- **REQ-01 — Baseline:** WHEN a substep runs in a test instance with at least 5,000 substeps, the SAT trace shall show the time outside `execute_substep`.
- **REQ-02 — Light load:** WHEN the bgRFC function starts a substep, it shall read only the rows it needs, not all rows of the instance.
- **REQ-03 — No log on load:** WHEN the bgRFC function loads a substep, the framework shall not write an SLG1 message.
- **REQ-04 — Error log kept:** IF a substep fails, THEN the framework shall write the error to SLG1 as before.
- **REQ-05 — Light polling:** WHILE a QUEUE step waits for its substeps, the polling loop shall read only the number of substeps per status.
- **REQ-06 — Statistics interval:** WHILE a QUEUE step waits, the framework shall update the instance statistics at most once per configured interval.
- **REQ-07 — Same result:** WHEN a QUEUE step finishes, the instance, step and substep statuses shall equal the statuses of the current code.
- **REQ-08 — Measured gain:** WHEN the trace of REQ-01 is repeated after the change, the time outside `execute_substep` shall be lower than the baseline.

## Invariants & Boundaries

- Must not change: the status values and the status transitions of substeps, steps and instances.
- Must not change: the restart logic of story 25.1 (`decide_pending_unit`) and the PHASE2 delete of bug 25.2.
- Must not change: the dashboard fields and their meaning (progress, completed substeps, duration).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01, REQ-08 | Test instance with 5,000 or more substeps, trace of one substep | Time outside `execute_substep` is recorded before and is lower after | ABAP trace (SAT) in F4D |
| REQ-02 | Same trace | No read of all instance rows in the bgRFC function | SAT trace |
| REQ-03 | Same trace, successful substep | No write to the application log | SAT trace, SLG1 |
| REQ-04 | Substep that raises an error | SLG1 entry with the error text | ABAP Unit or test run |
| REQ-05 | Polling of a running step | No read of all rows per cycle | SAT trace |
| REQ-06 | Step with substeps for 2 minutes | Statistics updated not more often than the interval | Test run, table `ZFI_PROC_INST` |
| REQ-07 | Test instance with 200 substeps, one failing | Same final statuses as before the change | Test run, compare `ZFI_PROC_STEP` |

Verify: run a test instance with 5,000 or more substeps in F4D. The substeps per hour shall be higher than before, and the dashboard shall show the same progress and the same final status.

## References

- research — conversation of 2026-12-08, analysis of the F4P process data (`ZFI_PROC_INST`, `ZFI_PROC_STEP`)
- code — `ZFI_BGRFC_EXEC_SUBSTEP` calls `load_process` for each substep; `load_instance` loads all rows and writes SLG1 message 002
- code — `ZCL_FI_PROCESS_INSTANCE=>process_substeps_queued`, polling loop (reload of all rows, statistics, update of the header, commit, every second)
- parent — _bmad-output/initiative-alloc-process/tickets/epic-framework-performance/epic-framework-performance.md
- related — _bmad-output/initiative-alloc-process/tickets/epic-safe-step-restart-and-recovery/ (story 25.1 changes the same class)

## Notes

- Evidence: a PHASE2 run with 156,525 substeps kept 4,200 substeps per hour for 37.7 hours, and one substep ran 0.70 to 0.78 seconds. The pace per substep is 0.86 seconds, so about 0.16 seconds per substep is spent outside the run itself.
- Evidence: an older run with 55,629 substeps lost 29% of its pace over 6.5 hours. This points to a cost that grows with the number of rows.
- Assumption: the full instance load and the log write are a large part of that time. This is from reading the code and was not measured. REQ-01 settles it. If the gain is small, record the numbers here and stop.
- Decision: 2026-12-08, the user agreed that SLG1 message 002 on load can be dropped.
- Decision: 2026-12-08, the user accepted a statistics interval of 30 seconds for the dashboard.
- Open question: the main limit may be the bgRFC parallelism (`queue_count` = 5, but only about one substep runs at a time). It is not in this story. Check `SBGRFCCONF` and `SBGRFCMON` separately.
- Human step (hitl): the user runs the trace and the larger test instance, and releases and imports the transport.
- High-risk check beyond the criteria: not needed, the risk is medium. Run one real instance in F4P after import and compare the final result with the previous run of the same parameters.
