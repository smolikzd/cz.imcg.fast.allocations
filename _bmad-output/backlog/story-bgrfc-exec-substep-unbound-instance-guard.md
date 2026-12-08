---
type: story
title: "Guard unbound lo_instance in ZFI_BGRFC_EXEC_SUBSTEP error handling"
refined: false
risk: low
hitl: false
---

# Guard unbound lo_instance in ZFI_BGRFC_EXEC_SUBSTEP error handling

## Description

A temporary DB error in load_process left lo_instance unbound; the CATCH block and the parent-step aggregation then dereferenced it (dump OBJECTS_OBJREF_NOT_ASSIGNED), hiding the real CX_SY_OPEN_SQL_DB error. Fix: IF lo_instance IS BOUND guards, direct ZFI_PROC_STEP update with the original error text when not bound. Story: story-bgrfc-exec-substep-unbound-instance-guard.md

## Notes

- v6 key: `bgrfc-exec-substep-unbound-instance-guard`
- Initiative: initiative-alloc-process
- Target repository: planner
- Original v6 record (folded, unchanged): `_bmad-output/initiative-alloc-process/archive-v6/story-bgrfc-exec-substep-unbound-instance-guard.md`
