---
type: story
title: "Dashboard: Enable CreateAndExecute for cancelled process instances (reverse EST-208)"
refined: false
risk: low
hitl: false
---

# Dashboard: Enable CreateAndExecute for cancelled process instances (reverse EST-208)

## Description

Re-enables CreateAndExecute button for CANCELLED status. Reverses the two EST-208 changes: (1) restore gc_status-cancelled to CreateAndExecute COND in get_instance_features, (2) remove server-side CANCELLED rejection guard in createandexecute handler. Both Restart (EST-192) and CreateAndExecute must coexist for CANCELLED. Story: spec-est-212-createandexecute-for-cancelled.md

## Notes

- v6 key: `EST-212`
- Initiative: initiative-alloc-process
- Target repository: cz.imcg.fast.ovysledovka
