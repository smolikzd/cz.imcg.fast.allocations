---
title: 'Fix CreateAndExecute false error for new allocations with no prior state row'
type: 'bugfix'
created: '2026-04-30'
status: 'draft'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** When a user opens the Allocation Run object page for a brand-new allocation (no prior `zfi_alloc_state` row) and clicks "Start" (CreateAndExecute), the system shows "No process instance found for allocation 1000/2025/005/9". The `createandexecute` handler in `zbp_fi_alloc_dashboard_ce` SELECTs from `ZFI_I_ALLOC_DASHBOARD` using the exact `AllocationId` from the key, but the CDS base view `ZFI_I_ALLOC_DASH_1` stores a placeholder row with `AllocationId = 0` (via `COALESCE`) when no state row exists, so the exact-key SELECT returns `sy-subrc <> 0` and the handler erroneously fires the "no instance" error.

**Approach:** Add the same AllocationId-0 placeholder fallback to the `createandexecute` handler that already exists in `get_instance_features`. If the exact-key SELECT fails, retry with `AllocationId = 0`. A successful fallback hit means the allocation is new (no prior instance) — proceed to buffer the CREATEEXEC action normally.

## Boundaries & Constraints

**Always:**
- Constitution Principle I: No local TYPE definitions; use DDIC types.
- Constitution Principle II: SAP naming conventions, line length ≤ 120 chars.
- Constitution Principle V: Raise `ZCX_FI_PROCESS_ERROR` for unexpected errors; do not silence them.
- The fix is local to the `createandexecute` handler only — do not touch other handlers.
- `sy-subrc <> 0` on the fallback SELECT (neither exact nor placeholder row found) must still fire the error, as it indicates a genuine data integrity issue.

**Ask First:** None.

**Never:**
- Do not modify the CDS view or the COALESCE logic.
- Do not change `get_instance_features` or any other method.
- Do not add a new DB table or structure.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| New allocation, no state row | AllocationId=9 in key; no row in `zfi_alloc_state` for period → CDS placeholder row has AllocationId=0 | Handler finds row via AllocationId=0 fallback, buffers CREATEEXEC, no error shown | — |
| Existing allocation, state row present (AllocationId=9) | AllocationId=9 in `zfi_alloc_state` → CDS returns exact row | Existing path: exact SELECT succeeds, buffers CREATEEXEC | — |
| Neither exact nor placeholder row found | Completely missing fiscal period row | Error message 036 fired (existing behaviour preserved) | Report failed + message 036 |

</frozen-after-approval>

## Code Map

- `cz.imcg.fast.ovysledovka/src/zfi_alloc_process/zbp_fi_alloc_dashboard_ce.clas.locals_imp.abap:314` -- `createandexecute` handler; the guard at line 326 needs the placeholder fallback

## Tasks & Acceptance

**Execution:**
- [ ] `cz.imcg.fast.ovysledovka/src/zfi_alloc_process/zbp_fi_alloc_dashboard_ce.clas.locals_imp.abap` -- In `createandexecute`, after `sy-subrc <> 0` on the exact-AllocationId SELECT, add a second SELECT with `AllocationId = 0`; only fire the error if that fallback SELECT also fails (`sy-subrc <> 0`)

**Acceptance Criteria:**
- Given an allocation row exists in `ZFI_I_ALLOC_DASHBOARD` only as AllocationId=0 (new allocation), when the user invokes CreateAndExecute, then no error message is shown and the action is buffered with `action = 'CREATEEXEC'`
- Given no row exists in `ZFI_I_ALLOC_DASHBOARD` for the period at all (neither exact nor AllocationId=0), when CreateAndExecute is invoked, then message 036 is reported as before
- Given an existing allocation with a real AllocationId row, when CreateAndExecute is invoked, then the existing behaviour is unchanged

## Spec Change Log

## Verification

**Manual checks (if no CLI):**
- Navigate to a brand-new allocation (never started) on the dashboard object page — no error banner should appear when clicking Start/CreateAndExecute
- Check that existing allocations with a prior process instance still work correctly after the change
