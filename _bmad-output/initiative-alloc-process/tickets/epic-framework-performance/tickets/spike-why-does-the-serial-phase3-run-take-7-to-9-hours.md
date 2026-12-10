---
id: 3
type: spike
title: "Why does the serial PHASE3 run take 7 to 9 hours?"
parent: epic-framework-performance
after: []
refined: true
hitl: true
risk: medium
---

# Why does the serial PHASE3 run take 7 to 9 hours?

## Description

PHASE3 (step 0005, class `ZCL_FI_ALLOC_STEP_PHASE3`) is registered with `substep_mode = 'SERIAL'`. It runs as one block and takes 7 to 9 hours. Step breakpoints and a fresh job did not make it faster (7.0 and 8.6 hours without, 7.5 and 9.0 hours with).
This spike finds where the time goes: database reads, calculation in ABAP, database writes, or waiting. It does not change code. Spike 26.6 waits for this answer, because it compares ways to run PHASE3 in parallel.

## Approach

1. Read `ZCL_FI_ALLOC_STEP_PHASE3` and the tables it reads and writes, with ARC-1 in F4P.
2. Take one finished PHASE3 run from F4P and read its start and end times from `ZFI_PROC_STEP` and the BAL log.
3. Record a runtime trace (ABAP trace SAT or ST12) of PHASE3 in F4D with a data volume large enough to show the pattern.
4. Split the measured time into database time, ABAP time and other time, per method or per loop.
5. Check if the time grows with the data volume (linear or worse) by comparing a small and a large run.
6. Write the answer and a recommendation: a story to fix the main cause, or a decision to leave PHASE3 as it is. Time box: 2 working days.

## Acceptance Criteria

1. **Time split:** WHEN the spike is finished, the record shall show the time of one PHASE3 run split into database, ABAP and other time, with the three largest consumers named.
   Verify: Table in `_bmad-output/initiative-alloc-process/research/phase3-time-analysis.md`.
2. **Trace evidence:** WHEN a consumer is named, the record shall cite the trace (system, trace name, date) or the table and method it comes from.
   Verify: Source column in the table has no empty cell.
3. **Growth behaviour:** WHEN the data volume changes, the record shall say if the PHASE3 time grows linearly or faster.
   Verify: Two or more runs with different volumes are compared in the same file.
4. **Recommendation:** WHEN the analysis is done, the record shall recommend a story for the main cause, or the decision to leave PHASE3 unchanged, and shall say whether parallel run (spike 26.6) is still worth comparing.
   Verify: Section "Recommendation" in the same file, linked in the Notes of this ticket.
5. **Owner sign-off:** WHEN the recommendation is written, the owner shall accept or reject it.
   Verify: Dated `Decision:` line from Zdenek Smolik in the Notes of this ticket.

## References

- parent — _bmad-output/initiative-alloc-process/tickets/epic-framework-performance/epic-framework-performance.md
- evidence — breakpoints did not speed up PHASE3 (epic 26, References)
- evidence — F4P run report `_bmad-output/alloc-run-reports/F4P_1000-2025-012-1_20261210-0624/report.md`
- code — `ZCL_FI_ALLOC_STEP_PHASE3` in repository `ovysledovka`
- waiting — spike 26.6 (options to run PHASE3 in parallel)

## Notes

- Decision: 2026-12-10, PHASE3 is step 0005, implemented in `ZCL_FI_ALLOC_STEP_PHASE3`.
- Assumption: the spike is read-only. A trace run in F4D needs no code change.
- Open question: is a large enough test data volume available in F4D? If not, the trace is taken in F4P during a real run.
