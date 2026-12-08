---
type: story
title: "EST-196: Add sweep() action to dashboard (instance)"
refined: false
risk: low
hitl: false
---

# EST-196: Add sweep() action to dashboard (instance)

## Description

SweepPerformance instance action on dashboard. BDEF action (features: instance) with external alias sweepPerformance; side effects (all fields); RAP handler delegates to engine sweep_all(iv_score_id); feature control (P/R enabled). CDS @UI.lineItem + @UI.fieldGroup Sweep button. Button renamed Sweep→Refresh and Actions facet added to object page (commit 2ba927a). Linear: EST-196.

## Notes

- v6 key: `est-196-sweep-performance-dashboard-action`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
