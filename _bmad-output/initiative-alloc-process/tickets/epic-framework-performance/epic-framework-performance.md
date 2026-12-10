---
id: 26
type: epic
title: "Performance of long allocation runs"
parent: initiative-alloc-process
covers: []
okrs: []
invariants: []
sources: []
after: []
refined: false
risk: medium
---

# Performance of long allocation runs

## Description

A PHASE2 run has 50,000 to 150,000 substeps and takes 8 to 40 hours. Each substep runs for about 0.7 seconds, but the framework needs about 0.86 seconds per substep, and some end users report that later steps are slower.
This epic finds and removes the avoidable cost around the substeps. Work starts with cheap fixes in the framework, then analysis of the bgRFC parallelism and the serial PHASE3 run.

## Outcome

The allocation owner gets the result of a large run in clearly less time, with the same statuses and the same allocation items.

## Invariants

- **INV-1 — Same result:** WHEN a run finishes, the framework shall give the same statuses and the same allocation items as before the tuning.

## Done when

- The substeps per hour of a large test run in F4D are higher than the measured baseline.
- A run in F4P with the same parameters gives the same allocation items as the previous run.
- The causes of low parallelism and of the long PHASE3 run are recorded, with a fix or a decision for each.

## Boundaries

- Non-goal: change of allocation business rules or amounts.
- Non-goal: dashboard changes, except the statistics interval accepted in story 1.
- Touch point: `ZFI_BGRFC_EXEC_SUBSTEP` and `ZCL_FI_PROCESS_INSTANCE` — repository `planner`.
- Touch point: PHASE3 step code — repository `ovysledovka`, read only until a story says otherwise.

## References

- parent — _bmad-output/initiative-alloc-process/initiative-alloc-process.md
- evidence — analysis of 2026-12-08 on `ZFI_PROC_INST` and `ZFI_PROC_STEP` in F4P: 156,525 substeps in 37.7 hours at 4,200 per hour, 0.70 to 0.78 seconds per substep, no slowdown over time in the November run, a 29% slowdown over 6.5 hours in the March run
- evidence — step breakpoints did not make PHASE3 faster (7.0 and 8.6 hours without, 7.5 and 9.0 hours with a fresh job)
- evidence — analysis report of 2026-12-10 (`_bmad-output/alloc-run-reports/F4P_1000-2025-012-1_20261210-0624/report.md`): run 1000/2025/012/1, 324,390 substeps, 10 queues, mean 762 ms, 6.7 of 10 substeps running at the same time (67 % utilisation), 31,672 substeps per hour in PHASE2, PHASE2 effective time 6 h 51 min, PHASE3 running 3 h 59 min at report time
- config — F4P 2026-12-10: PHASE2 `queue_count` is 10 (changed from 5); destination `ZFI_ALLOCATIONS` has `TASK_CNT_MAX` 5 and `SCHEDULER_CNT` -1 (changed 2026-12-09); server defaults `GW_RESOURCES` 20
- config (old) — `ZFI_PROC_DEF`: PHASE2 was QUEUE with `queue_count` 5, PHASE3 is SERIAL

## Notes

- Decision: 2026-12-08, the user wants the performance work in its own epic, apart from the restart epic 25.
- Assumption: story 1 may be built with story 25.1 and delivered in the same transport. Not pinned as `after`, because the user decides the delivery.
- Open question: why does only about one substep run at a time, although `queue_count` is 5? See story 2. Update 2026-12-10: the newest run used 10 queues and reached 6.7 substeps at the same time, so the limit is not one queue. Closed 2026-12-10: `queue_count` was changed from 5 to 10 and the destination `TASK_CNT_MAX` set to 5. The user decided to tune by trial runs, not by a written estimate (see the plan of story 2).
