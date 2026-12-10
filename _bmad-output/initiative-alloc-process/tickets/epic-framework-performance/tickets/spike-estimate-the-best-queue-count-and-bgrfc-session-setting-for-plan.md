---
title: "Estimate the best queue count and bgRFC session setting for PHASE2"
ticket: 2
status: done
---

## Delivery

- completion date: 2026-12-10
- commit hash: n/a (decision only, no code)
- commit repository: n/a
- Decision: the user closed the spike without a written estimate. The queue count and the bgRFC settings are tuned by trial runs in F4P, using the analysis report (`fast-alloc-run-analysis`) to compare the runs.
- Starting point: 10 queues, destination `ZFI_ALLOCATIONS` with `TASK_CNT_MAX` 5 and `SCHEDULER_CNT` -1. Run 1000/2025/012/1 gave 6.7 of 10 substeps in parallel (67 % utilisation), 31,672 substeps per hour, PHASE2 wall time 10 h 14 min.
- Open hypothesis, not verified: `TASK_CNT_MAX` limits the open tasks per scheduler. The other possible cause of the idle time is slow dispatching (story 26.4).
- Reminder for trial runs: each parallel substep needs a dialog work process.
