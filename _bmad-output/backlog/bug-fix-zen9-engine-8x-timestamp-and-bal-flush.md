---
type: bug
title: "Zen9 engine 8x timestamp and bal flush"
refined: false
risk: low
hitl: false
---

# Zen9 engine 8x timestamp and bal flush

## Description

Fixed 8 vars (lv_sweep_fail_ts, lv_cancel_ts, lv_perf_end_ts, lv_step_ts, lv_perf_ts, lv_perm_fail_ts, lv_poll_ts, lv_step_ended_at) from TYPE timestamp (DEC15) to TYPE timestampl (DEC21) — silent truncation on TIMESTAMPL table fields. Added get_logger()->save() after log_exception() in sweep_all CATCH — failures now persist to SLG1.

## Notes

- v6 key: `fix-zen9-engine-8x-timestamp-and-bal-flush`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
