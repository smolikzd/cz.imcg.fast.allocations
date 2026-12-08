---
type: story
title: "Est 194 dashboard ux statustext sort startedat"
refined: false
risk: low
hitl: false
---

# Est 194 dashboard ux statustext sort startedat

## Description

Full TIMESTAMPL→DATS+TIMS split: ZEN_ORCH_DE_DATE/ZEN_ORCH_DE_TIME dtels added; perf/p_step/s_perf_step tables split started_at/ended_at to _on+_at pairs; sched table splits last_fired_ts to last_fired_on+last_fired_at; interface views rewritten with TSTMP_FROM_DATS computed fields + StatusText CASE; c_perf sorts by CreatedAt DESC, c_p_step shows StatusText+StartedAt+EndedAt; engine all SET patterns converted to CONVERT TIME STAMP INTO DATE/TIME; is_schedule_due signature changed to on/at params; health_chk_query adapted; diag prog SELECT lists updated. Linear: EST-194.

## Notes

- v6 key: `est-194-dashboard-ux-statustext-sort-startedat`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
