---
type: story
title: "Provide a CDS view with per-queue substep aggregates for allocation run statistics"
refined: true
risk: low
hitl: true
target_repository: planner
constitution_principles: ["Principle I - DDIC-First", "Principle II - SAP Standards", "Principle III - Consult SAP Docs"]
after: []
---

# Provide a CDS view with per-queue substep aggregates for allocation run statistics

## Description

Statistics tools such as the `fast-alloc-run-analysis` skill and the dashboard need totals per step and queue, but a large run has more than 300,000 substep rows and ARC-1 reads at most 10,000 rows per call. A read-only CDS view with the aggregation on the SAP side gives these tools a few dozen rows in one read. The existing statistics classes have no per-queue data, so the view also fills that gap.

## Requirements

<!-- Local IDs: this is a standalone backlog story. -->

- **REQ-01 — Grain:** WHEN the view is read, it shall return one row per instance, step number and queue ID of the substeps in `ZFI_PROC_STEP`.
- **REQ-02 — Status counts:** The view shall return, per row, the number of substeps in each of the statuses PENDING, RUNNING, COMPLETED and FAILED.
- **REQ-03 — Other statuses:** The view shall return, per row, one count for all substeps in any other status.
- **REQ-04 — First start:** The view shall return, per row, the earliest substep start.
- **REQ-05 — Last end:** The view shall return, per row, the latest substep end.
- **REQ-06 — Busy time:** The view shall return, per row, the sum of end minus start over substeps that have both.
- **REQ-07 — Retries:** The view shall return, per row, the number of substeps with `RETRY_COUNT` above 1.
- **REQ-08 — Substeps only:** The view shall exclude the step header rows, whose substep number is `000000000000`.
- **REQ-09 — Empty result:** IF an instance has no substeps, THEN the view shall return no rows for that instance.
- **REQ-10 — Filtered read:** WHEN a consumer filters by instance ID, the view shall return at most one row per queue of that instance.
- **REQ-11 — Read-only:** The view shall not change any data.
- **REQ-12 — Not extensible:** The view shall not be extensible by customers.
- **REQ-13 — Readable by ARC-1:** WHEN ARC-1 `TABLE_QUERY` reads the view, it shall return the rows without error and without the 2 MiB response limit.

## Invariants & Boundaries

- Must not change: the tables `ZFI_PROC_INST` and `ZFI_PROC_STEP`, and the existing statistics classes `ZCL_FI_PROCESS_STATISTICS` and `ZCL_FI_PROCESS_STATISTICS2`.
- Out of scope: changing the skill to use the view (a separate edit of `fast-alloc-run-analysis`, done after this story), and a header-level view.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01, REQ-08 | Instance `566F8669000B1FD1BABC46A89381E000` | 5 rows, all substeps, no header rows | `TABLE_QUERY` on the view |
| REQ-02, REQ-03 | Same instance | Sum of all status counts over all rows is 324,390 | `TABLE_QUERY`, sum in the check |
| REQ-04, REQ-05, REQ-06 | Same instance | Start, end and busy seconds per queue match `scripts/aggregate.js` (busy about 47,000 s each) | Compare with aggregate.js output |
| REQ-07 | Same instance | Retried count is 0 for every row | `TABLE_QUERY` |
| REQ-09 | Instance `566F15D400081FD1BCF932F76244A000` has 324,390 PENDING substeps; an instance without substeps | Rows exist for the first; none for the second | `TABLE_QUERY` |
| REQ-10, REQ-13 | Filter on the first instance above | Result returned in under 5 seconds, 5 rows | `TABLE_QUERY`, time measured |
| REQ-11, REQ-12 | Source of the view | Read-only select; extensibility is switched off in the annotations | Code review |

Verify: read the view with ARC-1 for instance `566F8669000B1FD1BABC46A89381E000` and compare the five rows with the output of `fast-alloc-run-analysis/scripts/aggregate.js` for the same instance; counts and busy seconds agree.

## References

- analysis — `_bmad-output/eval-reports/fast-alloc-run-analysis-build/plan.md`, section Changes (edit 2)
- data model — `.agents/skills/fast-alloc-run-analysis/references/data-model.md`
- existing API — `cz.imcg.fast.planner/src/zcl_fi_process_statistics.clas.abap` (no per-queue statistics; queue name is a placeholder)
- constitution — `_bmad/_memory/constitution.md`, Principles I to III

## Notes

- Target repository: `planner`. After the ARC-1 edit and activation, the user stages and pushes with abapGit (AGENTS.md section 16).
- Assumption: the view name follows the CDS naming of the planner repo (proposed `ZI_FI_PROC_QUEUE_STAT`); to be checked against existing CDS names.
- Assumption: the view needs no access control (DCL), like the process tables; to be confirmed.
- Open question: should the view also return the queue number and generation parsed from the queue ID, or do consumers parse them? The skill parses them today.
- Risk is low because the view is read-only; a wrong number would only mislead a report.
- Constitution compliance: Principle I (no local types; the view uses DDIC fields), Principle II (SAP naming, lines up to 120 characters), Principle III (consult SAP docs for CDS aggregation syntax before writing). Principles IV and V do not apply: there is no ABAP class or exception.
