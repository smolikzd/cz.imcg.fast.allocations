---
type: bug
title: "Est 195 dashboard ux fix timestamps sort order job reference"
refined: false
risk: low
hitl: false
---

# Est 195 dashboard ux fix timestamps sort order job reference

## Description

Same commit as EST-194 — CREATED_AT timestamp now comes from CREATED_ON+CREATED_AT (DATS+TIMS) pair fed through TSTMP_FROM_DATS in interface view, giving full datetime. Sort by CreatedAt DESC (never NULL). JobName exposed in c_perf at pos 25. Linear: EST-195.

## Notes

- v6 key: `est-195-dashboard-ux-fix-timestamps-sort-order-job-reference`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
