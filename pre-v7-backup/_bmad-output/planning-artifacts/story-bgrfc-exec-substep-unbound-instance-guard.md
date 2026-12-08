---
story_id: "bgrfc-exec-substep-unbound-instance-guard"
epic_id: "bgrfc-hardening"
title: "Guard unbound lo_instance in ZFI_BGRFC_EXEC_SUBSTEP error handling"
target_repository: "planner"
depends_on: []
constitution_principles:
  - "Principle II - SAP Standards"
  - "Principle V - Error Handling"
status: "ready-for-dev"
---

# Story: Guard unbound `lo_instance` in `ZFI_BGRFC_EXEC_SUBSTEP`

**Target Repository:** `cz.imcg.fast.planner` (function group `ZFI_BGRFC`, FM `ZFI_BGRFC_EXEC_SUBSTEP`)
**Origin:** Analysis of allocation run `1000/2025/012/1` (instance `566F8669000B1FD1BABC46A89381E000`), session of 2026-12-04.

## 1. Problem

In allocation run `1000/2025/012/1`, one substep of step 4 (substep `000000280024`, queue `ZFI_00000695_000400041`) failed on 2026-12-02 at about 06:04 UTC. The error text that was stored on the substep is `CX_SY_REF_IS_INITIAL`. This is **not** the real cause.

What really happened (ST22 dump `OBJECTS_OBJREF_NOT_ASSIGNED`, program `SAPLZFI_BGRFC`, line 186):

1. `zcl_fi_process_manager=>get_instance( )->load_process( instance_id )` raised `CX_SY_OPEN_SQL_DB`. This was a temporary database problem; many other `DBSQL_SQL_ERROR` dumps were on the system in the same minutes.
2. The `CATCH cx_root INTO DATA(lx_any)` block was entered. `lo_instance` was still **not bound**, because the assignment never finished.
3. The block uses `lo_instance` without a check, in three places:
   - `lo_instance->get_bal_object( )` and `->get_bal_subobject( )` (inside a `TRY ... CATCH cx_root`, so these are safe)
   - `lo_instance->set_substep_status( ... )` (**not protected**, this caused the dump)
4. The unit ended with a dump instead of a clean FAILED status. The real database error was hidden behind a second, misleading error.

The same unprotected use of `lo_instance` also exists **after** the `ENDTRY`, in the block "Aggregate parent step status when all substeps finished" (`lo_instance->set_substep_status` for the header step). If `load_process` fails, this code also fails.

## 2. Goal

When `load_process` (or any step before `lo_instance` is bound) fails, the function module must:

- not dump,
- record the **real** exception text on the substep as FAILED,
- not touch `lo_instance` when it is not bound,
- still allow the framework to fail the header step cleanly.

## 3. Proposed Changes (framework, `planner` only)

All changes are inside `ZFI_BGRFC_EXEC_SUBSTEP`. No DDIC changes.

### 3.1 Guard `lo_instance` in the CATCH block

- Wrap the call `lo_instance->set_substep_status( ... failed ... )` in `IF lo_instance IS BOUND.`
- In the `ELSE` branch (instance not loaded), write the FAILED status **directly** to table `ZFI_PROC_STEP` for this `instance_id`, `step_number`, `substep_number`:
  - `STATUS = 'FAILED'`
  - `ERROR_MESSAGE` = the text of `lx_any` (truncated to the field length)
  - Use the existing database access style of the function module (the FM must not call `COMMIT WORK`; follow the same rule as the existing code, see the bgRFC comments at the end of the FM).
- The logger creation uses `lo_instance->get_bal_object( )`. When `lo_instance` is not bound, use the process-type default BAL object `ZFI_PROCESS` and sub-object `CORE` (or the constants already used by the framework) so that the error still reaches SLG1.

### 3.2 Guard the "aggregate parent step" block

- Run the block "Aggregate parent step status when all substeps finished" only `IF lo_instance IS BOUND`.
- If `lo_instance` is not bound, update the header row of the step in `ZFI_PROC_STEP` directly with the same rules (FAILED when any substep is FAILED), or skip it and let the polling loop in `process_substeps_queued` detect the FAILED substep (it already counts FAILED substeps after the loop). The developer must choose one and document the choice in the code.

### 3.3 Keep the original exception visible

- The message stored on the substep must be the text of the **first** exception (`lx_any`), not an exception raised in the handler.
- Add a unit test or a manual test (see section 5) that proves this.

## 4. Out of Scope

- Retry logic for temporary database errors (possible follow-up story).
- Restart behaviour for FAILED substeps. This is a separate topic: the newer framework code in git (EST-216, resets FAILED substeps to PENDING on restart) is not yet transported to F4P. Transport it after the current closing period.
- Any change to the allocation step classes (`ovysledovka`).

## 5. Acceptance Criteria

1. If `load_process` raises an exception, `ZFI_BGRFC_EXEC_SUBSTEP` does **not** produce a short dump.
2. The substep is set to FAILED and its `ERROR_MESSAGE` contains the text of the original exception (for example the database error), not `CX_SY_REF_IS_INITIAL`.
3. The code after `ENDTRY` does not use `lo_instance` when it is not bound.
4. When `lo_instance` is bound, the behaviour is the same as before (no regression); existing ABAP Unit tests of the framework still pass.
5. Syntax check and ATC are clean for the function group; line length is at most 120 characters.
6. Test evidence: a test (unit test with a test double or a manual run with a deliberately failing instance id) that shows the substep ends FAILED with the original error text.

## 6. Constitution Compliance

| Principle | Applies | How |
|---|---|---|
| I - DDIC-First | No | No new types. |
| II - SAP Standards | Yes | Line length at most 120; naming as in the existing FM. |
| III - Consult SAP Docs | Optional | Check behaviour of `COMMIT WORK` inside bgRFC units. |
| IV - Factory Pattern | No | Existing factory use stays. |
| V - Error Handling | Yes | Errors in the handler must never hide the first error; a defensive path when `lo_instance` is not bound. |

## 7. Implementation Notes for the Developer

- Edit path: ARC-1 on the development system (`SAPWrite` / `SAPActivate`), then the user pushes with abapGit (SAP-first push rule, AGENTS.md section 16).
- Git source and F4P/F4D source of this FM may differ slightly (git is ahead in some places); run `abapGit pull` and compare with `SAPRead` first.
- `SAPWrite` on `FUNC` may need `lintBeforeWrite=false` (inline declarations); the activation check is the real check.

## 8. Related One-Time Operation (not part of this story)

For the run `1000/2025/012/1` on F4P, the failed substep `000000280024` must be reset to PENDING in `ZFI_PROC_STEP` before pressing Restart (the F4P framework version does not do this itself). Check SBGRFCMON for an erroneous unit in queue `ZFI_00000695_000400041` first. This is an operations task, tracked in the project notes, and is not delivered by this story.
