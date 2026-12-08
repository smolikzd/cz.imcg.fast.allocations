---
title: "Est 194 dashboard ux statustext sort startedat"
type: feature
ticket: "story-est-194-dashboard-ux-statustext-sort-startedat"
created: "2026-04-17"
status: done
---

# Est 194 dashboard ux statustext sort startedat

Migrated from BMad v6. The v6 record is kept below unchanged. No baseline revision was recorded in v6.

## v6 tracking

- v6 key: `est-194-dashboard-ux-statustext-sort-startedat`
- v6 status: `done`
- completion_date: 2026-04-17
- commit_hash: 31cc4bd
- commit_repository: cz.en.orch
- notes: Full TIMESTAMPL→DATS+TIMS split: ZEN_ORCH_DE_DATE/ZEN_ORCH_DE_TIME dtels added; perf/p_step/s_perf_step tables split started_at/ended_at to _on+_at pairs; sched table splits last_fired_ts to last_fired_on+last_fired_at; interface views rewritten with TSTMP_FROM_DATS computed fields + StatusText CASE; c_perf sorts by CreatedAt DESC, c_p_step shows StatusText+StartedAt+EndedAt; engine all SET patterns converted to CONVERT TIME STAMP INTO DATE/TIME; is_schedule_due signature changed to on/at params; health_chk_query adapted; diag prog SELECT lists updated. Linear: EST-194.

## v6 build record

The v6 build record is missing. The tracking above is all that is known.
