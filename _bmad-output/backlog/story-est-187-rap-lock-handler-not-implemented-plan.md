---
title: "Est 187 rap lock handler not implemented"
type: feature
ticket: "story-est-187-rap-lock-handler-not-implemented"
created: "2026-04-12"
status: done
---

# Est 187 rap lock handler not implemented

Migrated from BMad v6. The v6 record is kept below unchanged. No baseline revision was recorded in v6.

## v6 tracking

- v6 key: `est-187-rap-lock-handler-not-implemented`
- v6 status: `done`
- completion_date: 2026-04-12
- commit_hash: 3a6b480
- commit_repository: cz.en.orch
- notes: BDEF declares lock master but lhc_perf had no FOR LOCK method. RAP strict(2) requires it. Added empty lock handler — no-op correct since all fields readonly and engine owns LUW. Fixes CX_RAP_HANDLER_NOT_IMPLEMENTED short dump on Cancel/Restart/Resume dashboard actions. Linear: EST-187 (child of EST-168).

## v6 build record

The v6 build record is missing. The tracking above is all that is known.
