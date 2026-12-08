---
type: story
title: "Log per-semantic-tag export row/document counts in ZCL_FI_OV_KEBOOLA_EXTRACTOR"
refined: false
risk: low
hitl: false
---

# Log per-semantic-tag export row/document counts in ZCL_FI_OV_KEBOOLA_EXTRACTOR

## Description

Diagnostic follow-up: one exported gz CSV was found empty. Theory: the semantic tag it belongs to has no relevant data for the extracted period. Add explicit per-semantic-tag row/document count logging (via ZIF_FI_PROCESS_LOGGER, message class ZFI_OV_KBC) in EXECUTE, including a distinct warning-severity entry when a tag exports 0 rows or has 0 matching packets, to make this scenario visible in the application log instead of silent. Story: spec-keboola-extractor-semtag-row-count-log.md

## Notes

- v6 key: `keboola-semtag-row-count-logging`
- Initiative: initiative-alloc-process
- Target repository: cz.imcg.fast.ovysledovka
- Original v6 record (folded, unchanged): `_bmad-output/initiative-alloc-process/archive-v6/spec-keboola-extractor-semtag-row-count-log.md`
