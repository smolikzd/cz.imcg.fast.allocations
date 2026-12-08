---
type: story
title: "Est 187 rap lock handler not implemented"
refined: false
risk: low
hitl: false
---

# Est 187 rap lock handler not implemented

## Description

BDEF declares lock master but lhc_perf had no FOR LOCK method. RAP strict(2) requires it. Added empty lock handler — no-op correct since all fields readonly and engine owns LUW. Fixes CX_RAP_HANDLER_NOT_IMPLEMENTED short dump on Cancel/Restart/Resume dashboard actions. Linear: EST-187 (child of EST-168).

## Notes

- v6 key: `est-187-rap-lock-handler-not-implemented`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
