# Data model of an allocation run

Tables of the ZFI_PROCESS framework (package ZFI_PROCESS). Read them with `SAPRead(type="TABLE_QUERY", name=..., columns, where, maxRows)`.

## Contents

- Tables
- Status values
- Queues
- How the framework estimates
- Limits of ARC-1
- Things the data showed

## Tables

`ZFI_PROC_INST` is the header, one row per instance. Run parameters are in `PARAM_VAL_1..4` (company code, fiscal year, fiscal period, allocation ID); the same text is in `PARAMETER_DATA`. A run can have several instances, because a restart creates a new one. Useful fields: `INSTANCE_ID`, `STATUS`, `STARTED_BY`, `STARTED_AT`, `ENDED_AT`, `TOTAL_STEPS`, `COMPLETED_STEPS`, `TOTAL_SUBSTEPS`, `COMPLETED_SUBSTEPS`, `TOTAL_DURATION` (seconds), `EST_TOTAL_SECONDS`, `EST_REMAIN_SECONDS`, `ERROR_MESSAGE`.

`ZFI_PROC_STEP` has one row per step and substep. Key: instance, `STEP_NUMBER`, `SUBSTEP_NUMBER`. The row with `SUBSTEP_NUMBER = 000000000000` is the step itself; the others are its substeps. Useful fields: `STEP_TYPE`, `DESCRIPTION`, `STATUS`, `STARTED_AT`, `ENDED_AT`, `RETRY_COUNT`, `QUEUE_ID`, `ERROR_MESSAGE`.

Timestamps are UTC, written as `20261209141102.6054980`. An unset time is `0.0000000`; treat it as "not yet". A negative duration such as `1-` is a running instance, not a number.

## Status values

`NEW`, `EXECREQ`, `PENDING`, `QUEUED`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED`, `RESTREQ`, `BREAKPOINT`, `SKIPPED`, `SUPERSEDED`. `SUPERSEDED` marks an older instance replaced by a newer one of the same run. The allocation steps are INIT, PHASE1, BHC, PHASE2 and PHASE3.

## Queues

A step with many substeps spreads them over N bgRFC queues, round-robin. The queue name is stored in `QUEUE_ID` of each substep:

`ZFI_HHHHHHHH_SSSSQQQQG`: H is a checksum of the instance (the same for all queues of the instance), S the step number, Q the queue number, G the generation (1 to 9; a higher generation means the queue was created again after a failure).

## How the framework estimates

`EST_TOTAL_SECONDS` is the average duration of the started steps (header rows) times the number of main steps. `EST_REMAIN_SECONDS` is that total minus the elapsed time, never below 0. The formula ignores substeps, so it is very far off for steps that work through queues.

## Limits of ARC-1

`TABLE_QUERY` returns at most 10,000 rows, and a response above 2 MiB fails with `DATA_RESPONSE_TOO_LARGE`. There is no GROUP BY or COUNT. `scripts/aggregate.js` handles both by reading small windows of `SUBSTEP_NUMBER` and totalling in JavaScript.

## Things the data showed

These were observed on run 1000/2025/012/1 in F4P; check them again when a number looks odd.

- A queued step's header time covers only the dispatch (16 s for 324,390 substeps). The real work is the substep window (first start to last end) and the busy time (sum of substep durations). Use those for duration and bottleneck.
- All substeps of the run sat in one step (PHASE2, step 0004); the other steps had none.
- `RETRY_COUNT` is 1 for a substep that ran once. Count a substep as retried only above 1.
- `TOTAL_DURATION` in the header can cover only the last resume of a run, not the whole elapsed time.
- A queue's span from first start to last end can be days when the run was paused or resumed; the busy time shows the real work.
- Header counters can lag behind the step rows (a running instance showed 0 completed steps while three steps were completed).
- Header durations (`TOTAL_DURATION`) differ a lot between runs of equal volume (for example 32,414 s against 192,818 s), because they include pauses and restarts. A throughput comparison (substeps per hour of header duration) is therefore rough.
- The runs closest in volume can be far away from a large run; check the difference before calling a run "similar".
- A restarted instance reuses finished work: its step and substep rows can date from days before its own `STARTED_AT`, and its `TOTAL_DURATION` then covers only the last resume. `timing.reusedEarlierWork` flags this, and its throughput is not comparable.
- Queues of a step run in parallel. Their busy times add up to far more than the elapsed time, so time shares use busy time divided by the number of queues (`effectiveSeconds`).
- Parallelism is measured from the substep rows: the average number running at the same time is busy time divided by the substep window, the highest is found by sweeping start and end times, and utilisation is the average divided by the number of queues. It shows what really ran, not the configured bgRFC limit (the number of work processes the destination allows is a system setting and is not in these tables). A flat average well below the number of queues suggests a limit or waiting somewhere between the queues and the work processes.
- Durations (mean, median, percentiles, longest) count only substeps with both a start and an end. A single very slow substep (observed: 6 min 46 s against a median of 0.73 s) does not change the mean much but shows in the longest value.
- PHASE3 (serial, no substeps) writes nothing to the process tables or to `ZFI_ALLOC_STATE` (its `PHASE_3_*` fields stay empty) and does not save its application log while it runs (a bgRFC deadlock risk). It deletes the run's rows in `ZFI_ALLOC_ITEMS` at the start, then loops over the unassigned G/L lines and inserts one "O" item per processed line plus many "A" items (far more than "O" items; do not count "A" rows, it needs thousands of queries).
- PHASE3 commits only after every 100,000 inserts (`lc_commit`), so a reader sees committed rows only: the "O" count lags and grows in steps. Two counts a few minutes apart can differ by almost nothing (seen: 57,722 and 57,728 about ten minutes apart) while the step works normally; use intervals of an hour or more.
- The total number of unassigned lines comes from the view `ZFI_I_ALLOC_UNASSIGNED` with parameters, which `TABLE_QUERY` cannot bind. Finished periods keep their "O" items (the key contains the period), so the closest finished periods, scaled by the PHASE2 substep volume, give a rough total (±20 %).
- Counting rows with `TABLE_QUERY` splits document ranges until a window returns fewer than 10,000 rows; exactly 10,000 means the answer was cut (ARC-1 caps at 10,000 even when more is asked). Thousands of requests in a short time exhaust local sockets (`EADDRNOTAVAIL`), so never count the "A" rows.
- Observed on 1000/2025/012/1 in F4P (PHASE3 ran 11 h 40 min, 2026-12-10 02:25 to 14:05 UTC): the visible "O" count was 57,728 at 08:11 and 106,854 at 12:51, and the final count was 198,177 only 74 minutes after the second reading. A speed taken from the visible counts (10,500 per hour) predicted an end about 10 hours too late. The visible count is a lower bound and a poor basis for time left; the range of earlier durations of the same step (1 h 00 min to 12 h 51 min) contained the real end.
- The proxy for the final count was good: 202,699 (scaled from period 010) against the real 198,177 (2.2 % lower); the one scaled from period 011 (242,680) was 18 % too high. Final "O" counts per PHASE2 substep: 0.611 (this run), 0.625 (010), 0.748 (011).

