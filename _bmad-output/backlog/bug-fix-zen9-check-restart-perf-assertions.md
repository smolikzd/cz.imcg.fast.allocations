---
type: bug
title: "Zen9 check restart perf assertions"
refined: false
risk: low
hitl: false
---

# Zen9 check restart perf assertions

## Description

Strengthened check_restart_performance: asserts perf.started_at IS INITIAL and 0 step rows with non-null started_at/ended_at.

## Notes

- v6 key: `fix-zen9-check-restart-perf-assertions`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
