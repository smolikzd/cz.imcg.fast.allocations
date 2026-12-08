---
type: story
title: "Wire real SLG1 logging into standalone ZFI_OV_KEBOOLA_EXTRACT report"
refined: false
risk: low
hitl: false
---

# Wire real SLG1 logging into standalone ZFI_OV_KEBOOLA_EXTRACT report

## Description

User ran ZFI_OV_KEBOOLA_EXTRACT and found no SLG1 messages at all, even after the semtag row-count logging was added to ZCL_FI_OV_KEBOOLA_EXTRACTOR. Root cause: the report instantiates the extractor with ZCL_FI_PROCESS_NULL_LOGGER (a no-op logger), discarding every message. Fix: replace with ZCL_FI_PROCESS_LOGGER=>create_new using BAL object ZFI_ALLOC, new subobject KEBOOLA_EXTRACT, in its own TRY/CATCH zcx_fi_process_error separate from the extraction TRY. Do NOT call save() explicitly (framework-only method; message()/log_exception_from_framework() already auto-flush to SLG1 per call with default iv_flush_interval=1, per EST-120) — corrected during spec review. Keeps the productive ALLOC_EXPORT process path (object ZFI_ALLOC / subobject PROCESS, via ZCL_FI_ALLOC_STEP_EXTRACT) untouched and distinct. Story: spec-keboola-extract-report-slg1-logging.md. OPEN FOLLOW-UP: BAL subobject KEBOOLA_EXTRACT under object ZFI_ALLOC must still be registered in SLG0 in the target system (customizing, not transportable via abapgit) before pulling this commit and testing in SAP.

## Notes

- v6 key: `keboola-extract-report-slg1-logging`
- Initiative: initiative-alloc-process
- Target repository: cz.imcg.fast.ovysledovka
