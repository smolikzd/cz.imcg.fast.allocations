---
type: story
title: "Est 193 restart from cancelled"
refined: false
risk: low
hitl: false
---

# Est 193 restart from cancelled

## Description

Extended restart_performance: T1.2 guard accepts FAILED or CANCELLED; T1.3 adds second UPDATE for CANCELLED steps (sum dbcnt); T1.4 clears ended_at on perf row (started_at left intact). get_instance_features: RestartPerformance enabled for status X. Code verified in cz.en.orch — all spec tasks present. Linear: EST-193.

## Notes

- v6 key: `est-193-restart-from-cancelled`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
