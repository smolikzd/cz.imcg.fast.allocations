---
title: "Est 185 resolve params sxml uppercase keys"
type: feature
ticket: "story-est-185-resolve-params-sxml-uppercase-keys"
created: "2026-04-12"
status: done
---

# Est 185 resolve params sxml uppercase keys

Migrated from BMad v6. The v6 record is kept below unchanged. No baseline revision was recorded in v6.

## v6 tracking

- v6 key: `est-185-resolve-params-sxml-uppercase-keys`
- v6 status: `done`
- completion_date: 2026-04-12
- commit_hash: 031003d
- commit_repository: cz.en.orch
- notes: sXML cl_sxml_string_reader returns element names in UPPERCASE. XCO JSON builder emitted uppercase keys (e.g. PROCESS_TYPE) which /ui2/cl_json=>deserialize with pretty_mode-low_case could not map to struct fields. Applied to_lower() at both parse sites in resolve_params (score-level ~line 1285 + step-level ~line 1316). Partial fix only — to_lower() applied to element type name ('str') not JSON key. Root cause discovered later (EST-186). Linear: EST-185 (child of EST-168).

## v6 build record

The v6 build record is missing. The tracking above is all that is known.
