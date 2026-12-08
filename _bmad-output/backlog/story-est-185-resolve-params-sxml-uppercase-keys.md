---
type: story
title: "Est 185 resolve params sxml uppercase keys"
refined: false
risk: low
hitl: false
---

# Est 185 resolve params sxml uppercase keys

## Description

sXML cl_sxml_string_reader returns element names in UPPERCASE. XCO JSON builder emitted uppercase keys (e.g. PROCESS_TYPE) which /ui2/cl_json=>deserialize with pretty_mode-low_case could not map to struct fields. Applied to_lower() at both parse sites in resolve_params (score-level ~line 1285 + step-level ~line 1316). Partial fix only — to_lower() applied to element type name ('str') not JSON key. Root cause discovered later (EST-186). Linear: EST-185 (child of EST-168).

## Notes

- v6 key: `est-185-resolve-params-sxml-uppercase-keys`
- Initiative: initiative-zen-orch
- Target repository: cz.en.orch
