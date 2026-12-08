---
title: "Zen9 engine 8x timestamp and bal flush"
type: bugfix
ticket: "bug-fix-zen9-engine-8x-timestamp-and-bal-flush"
created: "2026-04-12"
status: done
---

# Zen9 engine 8x timestamp and bal flush

Migrated from BMad v6. The v6 record is kept below unchanged. No baseline revision was recorded in v6.

## v6 tracking

- v6 key: `fix-zen9-engine-8x-timestamp-and-bal-flush`
- v6 status: `done`
- completion_date: 2026-04-12
- commit_hash: b062210
- commit_repository: cz.en.orch
- notes: Fixed 8 vars (lv_sweep_fail_ts, lv_cancel_ts, lv_perf_end_ts, lv_step_ts, lv_perf_ts, lv_perm_fail_ts, lv_poll_ts, lv_step_ended_at) from TYPE timestamp (DEC15) to TYPE timestampl (DEC21) — silent truncation on TIMESTAMPL table fields. Added get_logger()->save() after log_exception() in sweep_all CATCH — failures now persist to SLG1.

## v6 build record

The v6 build record is missing. The tracking above is all that is known.
