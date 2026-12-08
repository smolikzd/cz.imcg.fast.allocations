---
type: story
title: "EST-197: Add delete() action to dashboard"
refined: false
risk: low
hitl: false
---

# EST-197: Add delete() action to dashboard

## Description

DeletePerformance instance action. BDEF + side effects; engine delete_performance (BSR best-effort → DELETE p_step → DELETE perf; guard C/F/X); RAP handler deleteperformance; feature control (C/F/X enabled); CDS @UI.lineItem + @UI.fieldGroup Delete button (pos 40). Linear: EST-197 closed.

## Notes

- v6 key: `est-197-add-delete-action-to-dashboard`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
