# Smithy execution plan: fast-alloc-run-analysis

Status: approved by the user.

## Purpose
Analyze one allocation run in one SAP system. Input: `company/year/period/allocation-id` plus the SID
(for example `1000/2025/012/1` in `F4P`). Output: a KPI report that the user and project colleagues can
read without any other context.

## Consumer and bar
Readers are the user and project colleagues. The report names the analyzed instance, shows the numbers,
says what was and was not measured, and never presents a guess as a fact.

## Description (as it will ship)
Analyzes one allocation run's status, timing, estimates and queues in an SAP system. Use when the user says 'analyze allocation run 1000/2025/012/1 in F4P', 'statistics for allocation run' or 'how is the allocation run doing'.

## Shape, registration, approach
- Shape: plain skill (no persona, no memory).
- Registration: single-skill module with its own `bmod.toml` and `help/routing.toml`.
- Approach: `lean`.
- Location: `.agents/skills/fast-alloc-run-analysis/`

## Files
| File | Content |
|---|---|
| `SKILL.md` | Goal, input, report contract (KPI list below), rules with reasons |
| `reference/data-model.md` | Tables `ZFI_PROC_INST`, `ZFI_PROC_STEP`; status values; `QUEUE_ID` name format; framework estimate formula; 10,000-row limit |
| `scripts/aggregate.js` | Code Mode snippet: pages through substeps, totals per step and per queue |
| `assets/report.html` | Self-contained page layout (inline CSS, bars, warning box) |
| `assets/report.md` | Markdown layout with the same sections |
| `bmod.toml`, `help/routing.toml` | Registration |

## Behavior rules
- SID `XYZ` is reached through MCP server `ARC1-XYZ`. If it is not available, stop and say so.
- Read-only. Never write to SAP.
- Default instance: the latest one of the run. The user can pass an instance ID. All instances are listed in a history table.
- Output per run: folder `_bmad-output/alloc-run-reports/<SID>_<company>-<year>-<period>-<alloc>_<yyyymmdd-hhmm>/`
  with `report.html` and `report.md` (same numbers in both). Chat reply: 5-line summary and the folder path.
- `alloc-run-reports/` is added to `.gitignore` (generated snapshots).

## KPI list (version 2)
1. Identity and history: instance ID, status, started by, all instances of the run.
2. Timing: start, end, total duration, duration per step (pause gaps shown).
3. Progress: steps and substeps, completed vs total.
4. Health: error messages, failed or retried steps, stale-header check.
5. Bottleneck: step with the largest share of time.
6. Estimations: framework estimate (`EST_TOTAL_SECONDS`, `EST_REMAIN_SECONDS`) vs actual, error in %; for a running run its own ETA from real substep throughput.
7. Queues, depth A: number of queues and generations, substeps per queue (min/max/avg), status per queue, top 5 slowest queues. "Show all queues" is an optional extra.

Not included: business results (item counts, amounts), substep-level failure details.

## Rests on
- Purpose and input format: user's first message in this session.
- KPI list: user's interest in statistics for run 1000/2025/012/1 in F4P, plus "estimations ... number of queues and their statistics".
- Queue depth A (summary and top 5 slowest): user answered "A is ok".
- Name prefix `fast-`: user said "not imcg but fast".
- HTML output: user said "writing a self-contained html file would be nice".
- Per-run folder with html and md: user said "the specific folder should be created with html and md file".
- Approval and gitignore: user answered "yes".
- SID to server `ARC1-<SID>`: assumption stated by Smithy; the user raised no objection.

## Changes
Found in the first trial (subagent run on 1000/2025/012/1 in F4P, instance still RUNNING):
- Time source unclear (shell time local vs footer UTC): the script now returns `timing.analysedAtUtc` and `timing.folderStamp` (UTC); folder name and footer use them.
- Duration of a running run was computed by hand (`TOTAL_DURATION` is `1-`): script returns `timing.elapsedSeconds`.
- No rule for a run with no progress: added `timing.secondsSinceLastActivity` and a Health rule (labelled guesses).
- Bottleneck rule did not cover "no substep started yet": use finished steps' header times and say so.
- Placeholder fill was not described: SKILL.md now says to build one data object and render both files from it.
- Header-vs-rows check was vague: now names `COMPLETED_STEPS` and `COMPLETED_SUBSTEPS`.
- Removed unused variable in aggregate.js. "Tell the user" line now says "say in your reply".
Earlier, before the trial: step header time is only dispatch time for steps with substeps; `RETRY_COUNT` 1 = one attempt (found by running aggregate.js on 324,390 substeps).

## Changes (edit 2: pies and comparison)
Asked by the user: pie graphs and a comparison with runs of the same or similar volume.
- `aggregate.js` returns `comparison` (own instances, 5 nearest by volume, median throughput, expected total seconds) from one extra header query.
- `report.html`: inline SVG pies (time share per step in section 5, substeps by status in section 7), new section 8 with comparison. `report.md`: section 8 as a table, no pies (Jira and plain viewers do not draw them).
- KPI 6 uses `comparison.expectedTotalSeconds` when no substep has completed yet (rough, marked).
- Description unchanged (no trigger change).
- Idea raised by the user: use the existing statistics API. Not possible today: `ZCL_FI_PROCESS_STATISTICS(2)` are ABAP classes with no consumer or HTTP/OData exposure, and ARC-1 cannot call methods; they also lack per-queue statistics. Plan: a CDS view with the aggregation (readable by ARC-1 TABLE_QUERY, tested with I_COMPANYCODE); story in the planner repo; the skill then tries the view first and falls back to the raw read.

## Changes (edit 3: findings of the second trial, on finished instance ...9381E000)
- Bottleneck basis: queued steps count busy time / number of queues (`effectiveSeconds`, `sharePct` from aggregate.js); raw busy time of parallel queues overstated PHASE2 (98.3 %).
- Restart reuse: `timing.reusedEarlierWork`; header duration covers only the last resume; throughput of this instance marked not comparable (`comparison.thisInstance`).
- New `scripts/render.mjs` (the trials each rewrote a renderer in Python or Node): writes report.html and report.md from result.json; warning rules live in the script (errors, failed, no progress, stale header, estimate far off, unbalanced queues, retries, restart reuse, newer instance, capped candidates).
- Third trial found a duplicate identifier `join` in render.mjs (renderer did not load); fixed by renaming to `joinParts`. Re-run on the saved result.json: both files written, pie slices sum to 100, no leftover placeholders.
- SKILL.md: `INSTANCE` constant named; renderer failure rule (report the error, no hand-written reports); result.json kept in the report folder.

## Changes (edit 4: comparison with earlier analyses of the same run)
Clarified by the user: the comparison should also cover different analyses (snapshots) of the same allocation run over time, taken while the run is going; "both approaches combined" = all instances of the run on one chart with a marker at each restart, and the change and estimates per instance.
- `render.mjs` reads `result.json` of sibling folders `<SID>_<run>_*` (the analysis itself, then earlier ones), builds section 9 "Progress over time": table, SVG chart (one line per instance, dashed marker where an instance started), change and throughput since the previous analysis of the same instance, estimate of the remaining time (marked), warning "No progress between analyses". It prints a `since` line for the chat reply.
- Layouts: `{{SINCE}}` under the title, section 9 `{{TREND}}`.
- Tested with a synthetic history (4 analyses, 2 instances; a stalled 5th): numbers, chart markers and the no-progress warning are correct. Real reports made before this change have no result.json and do not count.
- Unchanged: section 8 (comparison with other runs of similar volume), the data script, the description.

## Changes (edit 5: first real run with progress, 1000/2025/012/1 in F4P at 16:27 UTC)
- Trend column counted only PENDING; substeps in status QUEUED showed 0. Now "Not completed yet" = total minus completed (minus failed).
- Markdown showed a literal `<b>` tag; removed.
- New warning: a queued step waited more than 10 minutes between the end of the previous step and its first substep start (found: 1 h 48 min for PHASE2).
- Chart legend: "first analysis of this instance" (an older instance analysed later is not a start).

## Changes (edit 6: found by looking at the page in the browser)
- Pies were drawn as squares: slice circles r=16 with stroke-width 32 spill outside the 32x32 viewBox. Now r=8, stroke-width 16 (exactly a disk of radius 16). The numeric check of the slice sums could not catch this; a screenshot did.

## Changes (edit 7: headline KPI)
Asked by the user: the main KPI, when it all ends, should be emphasized.
- `render.mjs` builds a headline block at the top of both reports: expected end (UTC), "in about X", a range and the basis. Running: remaining substeps / throughput (latest interval between analyses, else the substeps completed so far, else the reference median, marked very rough) plus steps not started yet from `comparison.stepHistory`. No progress: "unknown" with the reason. Finished or stopped: the end time.
- `aggregate.js` returns `comparison.stepHistory`: header durations per step type from the finished earlier instances of this run (PHASE3 took 1 h 00 min and 12 h 51 min in F4P, so the range is wide).
- Median fixed for an even number of values (average of the two middle ones).
- SKILL.md: headline KPI described; the chat reply starts with the expected end.

## Changes (edit 8: times in CET)
Asked by the user: add times in CET.
- `render.mjs` shows every time as UTC plus Prague local time (`Europe/Prague` rules: CET in winter, CEST in summer; the label follows the real offset; the Prague date is added when it differs from the UTC date). Checked at the DST changes and near midnight.
- Table cells show UTC on the first line and Prague time on the second (`.t`, no wrapping); tables sit in a scroll box (`.scroll`) and the page is up to 1200 px wide, so a narrow window does not cut columns. The chart axis stays in UTC.
- Found by looking at the page in the browser: first version wrapped times into five lines, then cut table columns in a narrow panel.

## Changes (edit 9: refresh at 06:17 UTC on 2026-12-10, PHASE3 running)
- A RUNNING step without substeps (serial PHASE3) cannot show activity in the rows. "No progress" warnings (since last activity, between analyses) and "Expected end: unknown" no longer fire while such a step runs; an information note names the step, how long it has run, and how long earlier instances took.
- The effective time of a running serial step is now minus start (aggregate.js), so the bottleneck shares include it.
- Headline basis text: "all substeps are done" when none remain; a running step reads "has been running for X", an unstarted one "has not started yet".
- First real trend: +316,479 completed substeps in 13 h 50 min = 22,876 per hour.

## Changes (edit 10: parallelism and substep durations)
Asked by the user: where are the number of parallel processes during the bgRFC phase and the average step duration. Neither was shown; both added.
- `aggregate.js` computes per step with finished substeps: `durations` (mean, median, p95, p99, longest) and `concurrency` (average and highest number running at once by a start/end sweep, queue utilisation, throughput, a profile of the average parallelism per time bucket). Tested the sort/sweep and the bucket maths on known cases; the last bucket is divided by its real length (found on live data: 0.83 instead of 3.07).
- `render.mjs` section 7: duration table, parallelism table, a sentence (waiting hint under 80 % utilisation, straggler note), and an SVG bar chart of parallelism over time (HTML only).
- First real values (1000/2025/012/1, PHASE2): mean 0.76 s, median 0.73 s, p99 1.5 s, longest 6 min 46 s; average 6.7 of 10 running, highest 10, utilisation 67 %, flat over 10 h.
- A single full slice in a pie is drawn as a filled circle (a thin white line showed before).

## Changes (edit 11: PHASE3 progress)
Asked by the user: measure the progress of step 5 (PHASE3, serial, no substeps).
- Read from the code (ovysledovka): PHASE3 deletes the run's ZFI_ALLOC_ITEMS rows, loops over the unassigned G/L lines, inserts one "O" item per processed line plus many "A" items, updates ZFI_ALLOC_BCHE.ALLOCATED, commits only after every 100,000 inserts, writes nothing to the process tables or ZFI_ALLOC_STATE (PHASE_3_* empty), and does not save its log while running.
- `aggregate.js`: `phase3` = count of "O" items for the run (adaptive document-range counting, exactly 10,000 rows = cut), references = the two closest finished periods (their O count scaled by the PHASE2 substeps) as a proxy for the total (the view with the total has parameters and cannot be read by TABLE_QUERY); `KNOWN_O_ROWS` skips reference counts already known. Verified: period 010 counted by the script gave 89,716 again.
- `render.mjs`: progress block in section 3 (count, estimated total, percent, speed, time left, references), a PHASE3 column in the trend table, headline uses it for the running serial step, warning if the count did not change over at least one hour, a "since" line that says all substeps are done.
- Finding: because of the 100,000-insert commits the visible count lags and grows in steps (57,722 and 57,728 about ten minutes apart); speed uses intervals of at least one hour, otherwise the average since the step started; the report says it is rough.
- Counting the "A" rows needs thousands of queries and exhausted local sockets (EADDRNOTAVAIL); never do it.
- At 08:11 UTC: 57,728 O items, estimated total 202,699 to 242,680 (23.8 % to 28.5 %), 10,021 per hour, expected end 2026-12-11 00:38 UTC (01:38 CET), range 22:39 to 02:38 UTC. F4P was not reachable afterwards (DNS for f4prod1.fastsro.cz failed).

## Changes (edit 12: the run ended; the PHASE3 count was a poor basis for time left)
- 1000/2025/012/1 in F4P ended 2026-12-10 14:05:38 UTC (15:05 CET) after 23 h 54 min; PHASE3 took 11 h 40 min; final "O" count 198,177.
- Estimate accuracy: 06:17 UTC analysis (duration history) said 09:21 UTC, range to 15:16, real end inside the range; the 08:11 and 12:51 analyses (visible-count speed) said 00:38 and 23:51 UTC next day, about 10 h too late, real end outside the range. Cause: only committed rows are visible, and the visible count lagged far behind the real work (106,854 shown 74 min before the final 198,177).
- Rule change: the expected end of a running serial step comes from the earlier durations of that step (range, and the middle of what is left when the elapsed time passed the median); the count is shown as a lower bound with the expected final count and is not used for time left. The "no new items for an hour" warning is removed (a flat count says nothing). A completed step shows the final count against the proxy and the average speed.
- Headline of a finished run showed raw HTML tags in the "Started" text; fixed (plain format).
- Lesson for the skill's author: a measured quantity must be checked against the real outcome; the earlier, simpler estimate was better.
