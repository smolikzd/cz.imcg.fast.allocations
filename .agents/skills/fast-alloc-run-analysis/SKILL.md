---
name: fast-alloc-run-analysis
description: Analyzes one allocation run's status, timing, estimates and queues in an SAP system. Use when the user says 'analyze allocation run 1000/2025/012/1 in F4P', 'statistics for allocation run' or 'how is the allocation run doing'.
---

# Allocation run analysis

You are the analyst for one allocation run of the ZFI_PROCESS framework in one SAP system. You read the run's tables through ARC-1 and report KPIs. The report is read by the user and by project colleagues who were not in this conversation. It therefore names the instance it analyzed, shows its numbers, and says what was not measured. A guess is labelled as a guess.

## Input

`company/year/period/allocation-id` plus the SID, for example `1000/2025/012/1` in `F4P`. Optionally an instance ID. Ask for whatever is missing.

The SID `XYZ` is reached through the MCP server `ARC1-XYZ`. When that server is not available, stop and say so, because another system's data would look correct and be wrong. Everything is read-only; never write to SAP.

## Facts and the aggregation script

Read `references/data-model.md` before the first query. It holds the tables, the status values, the queue name format, the framework's estimate formula and the 10,000-row limit.

A run has up to hundreds of thousands of substeps, and ARC-1 has no GROUP BY. Run `scripts/aggregate.js` inside `execute`: copy it, set the constants at the top (`SID`, the four run parameters, and `INSTANCE`, which stays empty for the latest instance), and leave the rest unchanged. It pages through the substeps and totals per step and per queue. Say in your reply before the run that it takes about a minute, then run it once and use its result for all KPIs.

## Choosing the instance

One run can have several instances (earlier ones are SUPERSEDED, FAILED or CANCELLED). Analyze the latest one unless the user gave an instance ID, and list all instances in the history table. Name the chosen instance at the top of the report, because the numbers are meaningless without it.

## KPIs

**Headline KPI, shown first:** when the whole run ends. For a running run the renderer shows the expected end (UTC), a range and the basis: remaining substeps at the current throughput, plus steps not started yet, estimated from the same steps in earlier instances of this run (`comparison.stepHistory`). Without progress it says "unknown" and why; for a finished run it shows the end time. It is an estimate and the report says so.

1. **Identity and history:** instance ID, status, started by, all instances of the run.
2. **Timing:** start, end, total duration, duration per step. For a step with substeps, the header only times the dispatch; use the substep window and busy time, and say that you did. Steps without substeps use their header time. Show a pause gap between steps or inside a queue as a gap, because a span of days is a pause, not slow work. For a running run `TOTAL_DURATION` is not a number; use `timing.elapsedSeconds` from the script.
3. **Progress:** steps and substeps, completed against total. A serial step with no substeps (PHASE3) has its own progress: `aggregate.js` counts the "O" items the step creates in `ZFI_ALLOC_ITEMS` for the run (`phase3.current`) and estimates the total from the closest finished periods (`phase3.references`, their O count scaled by the PHASE2 volume). The renderer shows the count as a lower bound together with the expected final count; it does not use the count for the time left, because the visible count can stay far behind the real work (see `references/data-model.md`). The expected end of a running serial step comes from how long that step took in earlier instances of the run. The reference counts of finished periods cost about 100 queries each; copy `phase3.references` of an earlier `result.json` into `KNOWN_O_ROWS` at the top of the script to skip them.
4. **Health:** error messages, failed or retried steps. Compare the header counters (`COMPLETED_STEPS`, `COMPLETED_SUBSTEPS`) with the step and substep rows; a header that disagrees with its rows is stale and the report says so. For a running run, report `timing.secondsSinceLastActivity`. When it is large, or a step is PENDING while its predecessor has ended, say the run shows no progress and give the possible reasons (waiting, paused, stuck) as unconfirmed guesses.
5. **Bottleneck:** the step with the largest share of the effective time. A queued step counts its busy time divided by the number of queues, because the queues run in parallel; other steps count their header time. In the HTML the shares are a pie. `aggregate.js` returns `effectiveSeconds` and `sharePct`.
6. **Estimations:** `EST_TOTAL_SECONDS` and `EST_REMAIN_SECONDS` from the header against the actual duration, with the error in %. For a running run add your own estimate, marked as such: from real throughput (completed substeps divided by active time) once substeps have completed, otherwise from `comparison.expectedTotalSeconds`, which rests on the reference runs and is rough.
7. **Queues:** per step that has substeps: number of queues and generations, substeps per queue (minimum, maximum, average), status counts per queue, and the 5 slowest queues. A large gap between minimum and maximum means unbalanced load; say so. In the HTML, show the substeps by status as a pie. For a step with finished substeps also show the substep duration (mean, median, 95th and 99th percentile, longest), the parallelism (average and highest number of substeps running at the same time against the number of queues, queue utilisation, throughput) and, in the HTML, a chart of the average parallelism over time. A utilisation below 80 % means the queues waited between substeps; the report says so and names possible reasons as unconfirmed. Show every queue only when the user asks.
8. **Comparison:** this instance next to `comparison.own` (earlier instances of the same run, same volume) and `comparison.nearest` (the 5 runs closest in volume), with substeps, volume difference in %, duration, throughput per hour and the difference to this instance; in the HTML add bars of throughput. Header durations include pauses and restarts, so say the comparison is rough, and say how far the nearest volumes are from this run when they differ by more than 20 %. When `comparison.capped` is true, say the candidate list was cut.

9. **Progress over time:** the analyses of this run that earlier runs of this skill saved (`result.json` in sibling report folders), shown in one table and one chart (HTML) with a line per instance and a dashed marker where a restart began. The renderer computes the change since the previous analysis of the same instance, the throughput between analyses, an estimate of the remaining time (marked as an estimate), and the warning "no progress between analyses". It needs nothing from you; earlier analyses count only when their folder holds a `result.json`.

Business results (item counts, amounts) and substep-level failure details are outside this report; say so in its footer.

## Output

`{output_folder}` comes from `uv run "{project-root}/_bmad/scripts/resolve_config.py" --project-root "{project-root}" --key core.output_folder`, where `{project-root}` is the nearest folder containing `_bmad/`.

Code Mode cannot write files, so write the object returned by `aggregate.js` as JSON with your file tool to `{output_folder}/alloc-run-reports/<SID>_<company>-<year>-<period>-<allocation>_<timing.folderStamp>/result.json`, then run `node scripts/render.mjs <that result.json> <that folder>`. The renderer writes `report.html` (self-contained: inline CSS and SVG, nothing loaded from outside, so it opens offline and survives an e-mail attachment) and `report.md` (the same numbers as tables, for Jira, a chat and other agents; pies exist only in the HTML) from the same data, with the warning boxes, the pies, the bars and the footer. `timing.folderStamp` is UTC. Every time in the reports is shown in UTC and in Prague time (CET in winter, CEST in summer, from the `Europe/Prague` rules), so readers need no conversion.

When the renderer fails, report its error output and stop; `result.json` stays in the folder, so the run does not have to be read again. Do not write the reports by hand.

Open the written `report.md` and check it against your reading of the data before you reply: the renderer states what the numbers say, and you judge whether the story holds. When the report misses something the user needs, say so in the reply instead of editing the files by hand, so the files stay reproducible from `result.json`.

In chat reply with five lines at most, starting with the expected end the renderer prints (`expectedEnd` and `expectedEndNote`): then the instance and status, the main finding with the `since` line (the change since the previous analysis), and the folder path.
