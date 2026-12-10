---
id: 6
type: spike
title: "Compare options to run PHASE3 (step 5) in parallel instead of serial"
parent: epic-framework-performance
after: [3]
refined: true
hitl: true
risk: medium
---

# Compare options to run PHASE3 (step 5) in parallel instead of serial

## Description

PHASE3 (step 0005, class `ZCL_FI_ALLOC_STEP_PHASE3`) is registered with `substep_mode = 'SERIAL'`. It runs as one block and takes 7 to 9 hours, while PHASE2 uses QUEUE mode with many parallel substeps. The user wants to know if PHASE3 can run in parallel, and what each way costs and risks.
This spike compares the ways and recommends one. It does not change code. Spike 3 (`26.3`) measures where the PHASE3 time goes; this spike uses that result to estimate the gain of each option.

## Approach

1. Read the PHASE3 class and the data it reads and writes (`ZFI_ALLOC_PHASE3_CONTEXT`, allocation items, state table) with ARC-1 in F4P.
2. Find the natural split keys of the PHASE3 work, for example company code, brand, hierarchy or document range.
3. Check whether the work of one part depends on the result of another part (sums, ordering, shared locks).
4. Describe at least three options: QUEUE mode with substeps, a fixed number of parallel parts, and SERIAL with faster code.
5. Compare the options against the criteria in the table of Acceptance Criterion 1, using the time split from spike `26.3`.
6. Estimate the PHASE3 time of each option with the PHASE2 measurements (about 0.76 seconds per substep, 6.7 substeps in parallel).
7. Write the recommendation and ask the owner (Zdenek Smolik) to accept it. Time box: 2 working days.

## Acceptance Criteria

1. **Option comparison:** WHEN the spike is finished, the record shall list at least three options. Each option shall show pros, cons, risks, effort and expected PHASE3 time.
   Verify: Comparison table in `_bmad-output/initiative-alloc-process/research/phase3-parallel-options.md`.
2. **Risks covered:** WHEN an option is described, the record shall state its effect on locking, on data conflicts between parts, on the same allocation items as before (epic INV-1), and on restart and rollback.
   Verify: Each option in the table has these four entries filled in.
3. **Evidence:** WHEN a claim about the code or the data is made, the record shall name its source (object name, method, or ARC-1 result).
   Verify: Source column in the comparison table has no empty cell.
4. **Recommendation:** WHEN the comparison is done, the record shall recommend one option, or the decision to keep PHASE3 serial, and name the follow-up story.
   Verify: Section "Recommendation" in the same file, linked in the Notes of this ticket.
5. **Owner sign-off:** WHEN the recommendation is written, the owner shall accept or reject it.
   Verify: Dated `Decision:` line from Zdenek Smolik in the Notes of this ticket.

## References

- parent — _bmad-output/initiative-alloc-process/tickets/epic-framework-performance/epic-framework-performance.md
- prerequisite — spike 26.3, time split of the serial PHASE3 run
- evidence — F4P analysis of 2026-12-10: PHASE3 running 3 h 59 min at report time (`_bmad-output/alloc-run-reports/F4P_1000-2025-012-1_20261210-0624/report.md`)
- code — `ZCL_FI_ALLOC_STEP_PHASE3` in repository `ovysledovka`
- constitution — Principle IV (factory methods), Principle V (error handling with `ZCX_FI_PROCESS_ERROR`) apply to any later implementation

## Notes

- Decision: 2026-12-10, "step 5" is step 0005, implemented in `ZCL_FI_ALLOC_STEP_PHASE3` (confirmed by the user).
- Assumption: the spike is read-only. A prototype run in F4D is allowed only after the owner agrees.
- Open question: may PHASE3 write allocation items from several sessions at the same time without changing the result? Part of Acceptance Criterion 2.
