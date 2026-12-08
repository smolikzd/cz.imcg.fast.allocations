# Repository Overview — IMCG Fast Allocations

**Project**: IMCG Fast Allocations | **Organization**: IMCG s.r.o. | **Version**: 2026-05

---

## 1. Process Execution Framework — `cz.imcg.fast.planner` (ZFI_PROCESS)

### Purpose

`cz.imcg.fast.planner` is a generic platform for running **multi-step business processes** in SAP ABAP. Each process consists of a configured sequence of steps that the framework starts, monitors, logs, and recovers after failure. The framework is entirely decoupled from business logic — business logic is delivered as implementations of the `ZIF_FI_PROCESS_STEP` interface.

### Key Components

| Class / Object | Role |
|---|---|
| `ZCL_FI_PROCESS_MANAGER` | Singleton orchestrator — creates and starts process instances |
| `ZCL_FI_PROCESS_INSTANCE` | Lifecycle management for one instance (states, restart, SUPERSEDED) |
| `ZCL_FI_PROCESS_DEFINITION` | Loads process type configuration and step sequence |
| `ZCL_FI_PROCESS_STEP_BASE` | Base class for step implementors |
| `ZCL_FI_PROCESS_JOB_BASE` | Base class for APJ (Application Jobs) — Mode 3 |
| `ZCL_FI_PROCESS_LOGGER` | Writes to BAL (Business Application Log) via a second DB connection |
| `ZCL_FI_BGRFC_*` | bgRFC queue management for parallel substep processing |

**Database tables** (client-dependent, with audit fields):
- `ZFI_PROC_TYPE` — process type configuration (BAL object, bgRFC destination, max parallelism, duplicate check)
- `ZFI_PROC_DEF` — step definitions and execution sequence
- `ZFI_PROC_INST` — runtime instances with parameters, status, and business columns
- `ZFI_PROC_STEP` — execution records for every step and substep

### Features and Advantages

- **State machine**: Processes move through PENDING → RUNNING → COMPLETED / FAILED / CANCELLED / SUPERSEDED. Invalid transitions are rejected.
- **Substeps and parallelism**: A step can split work into N substeps dispatched via bgRFC queues. A configurable parallel limit prevents system overload.
- **Restart after failure**: After fixing an error the process can be restarted from the failed step without losing results of preceding steps.
- **SUPERSEDED status**: If a newer instance of the same process type with identical parameters is started, the older instance is automatically marked as superseded. A SHA-256 hash of input parameters drives duplicate detection.
- **APJ integration (Mode 3)**: Processes run as SAP Application Jobs, visible in the Job Monitor and schedulable via standard SAP interfaces.
- **BAL logging**: Every step and substep writes messages (T100 classes ZFI_PROCESS with 50+ messages, ZFI_ALLOC with 21+ messages) to the Application Log accessible via transaction SLG1. Log is written via a second DB connection so it remains visible even after ROLLBACK.
- **Breakpoint API**: A developer can set a breakpoint on a specific step — the process pauses before that step for manual inspection, then resumes on demand.
- **bgRFC Suspend / Resume**: Utility for temporarily suspending processing on a bgRFC destination without cancelling already-enqueued units — useful for controlled maintenance windows.
- **94+ DDIC objects**: All types are defined in the Data Dictionary — no local types, full transportability, centralized documentation.

---

## 2. Allocation Implementation — `cz.imcg.fast.ovysledovka` (ZFI_ALLOC_PROCESS)

### Purpose

`cz.imcg.fast.ovysledovka` is the **business layer** of the project. It implements the concrete logic of cost allocation calculations and uses the ZFI_PROCESS framework as its execution platform. The allocation pipeline consists of six steps, each as a separate class implementing `ZIF_FI_PROCESS_STEP`.

### Allocation Pipeline

| Step | Class | Description |
|---|---|---|
| 1 — INIT | `ZCL_FI_ALLOC_STEP_INIT` | Process initialization, creates state records |
| 2 — PHASE1 | `ZCL_FI_ALLOC_STEP_PHASE1` | Creates headers for the base table (BCHE) |
| 3 — BHC | `ZCL_FI_ALLOC_STEP_CORR_BCHE` | Corrects base table headers (serial) |
| 4 — PHASE2 | `ZCL_FI_ALLOC_STEP_PHASE2` | Creates base table item cache (parallel via bgRFC) |
| 5 — PHASE3 | `ZCL_FI_ALLOC_STEP_PHASE3` | Calculates allocation items |
| 6 — EXPORT | `ZCL_FI_ALLOC_STEP_EXTRACT` | Exports allocations (e.g. to Keboola) |

**PHASE2** is the performance-critical step — it dispatches each BCHE key as an independent bgRFC substep, achieving full parallelism across all keys. The framework automatically waits for all substeps to finish before advancing to PHASE3.

### APJ Integration

Allocations are triggered as Application Jobs:
- `ZCL_FI_ALLOC_JOB_ALLOC` — APJ job for process type ALLOCATIONS
- `ZCL_FI_ALLOC_JOB_EXPORT` — APJ job for process type ALLOC_EXPORT
- Two job catalogs and templates (SAJC / SAJT) for scheduling via standard SAP interfaces

### Fiori Elements Dashboard

A dedicated UI for monitoring and managing allocation process instances:
- **List report** — overview of all instances with filters, duration, status, and color-coded criticality
- **Object page** — instance detail with per-step and per-substep records including timestamps and messages
- **5 actions** available directly from the UI: Execute, Cancel, Supersede, Restart, CreateAndExecute
- Built on RAP (unmanaged BDEF) with OData V4 and Fiori Elements

### ZEN_ORCH Planner Adapter

`ZCL_FI_ALLOC_ORCH_ADAPTER` (in this repository) bridges ZEN_ORCH to the ZFI_PROCESS framework:
- **Handle format**: `ZFI_PROCESS:<instance_id>` — engine works with a reproducible identifier
- **Dispatch**: `request_execute_process` launches APJ in non-blocking fashion
- **Status mapping**: N/Q/R → RUNNING, S → COMPLETED, E → FAILED, A → CANCELLED
- **Health check Phase 14** (`check_alloc_adapter`): GREY when not configured, GREEN after a successful engine sweep

---

## 3. Orchestration Engine — `cz.en.orch` (ZEN_ORCH)

### Purpose and Architecture

`cz.en.orch` is a **framework-agnostic orchestration engine** sitting above ZFI_PROCESS. While ZFI_PROCESS governs execution of steps within a single process, ZEN_ORCH coordinates **composite scenarios** (called *performances*) that involve sequences, parallel groups, conditional gates, and loops — across different frameworks and systems through a pluggable adapter interface.

```
ZEN_ORCH Engine
    └── Score (scenario definition)
          ├── STEP        — adapter call
          ├── GATE        — AND/OR completion condition on sibling steps
          ├── LOOP/END    — iteration over a collection
          └── PREREQ_GATE — wait for a step in another performance to complete
    └── Performance (runtime instance of a score)
          └── P_STEP      (runtime snapshot of each step with current status)
```

### Key Concepts

- **Score**: A declarative scenario definition stored in DDIC tables (`ZEN_ORCH_SCORE` + `ZEN_ORCH_SCORE_STEP`). Scenarios are edited as data, not code — no deployment required for new orchestration patterns.
- **Performance**: A runtime instance of a score with its own UUID, a copy-on-start snapshot of steps, and mutable step statuses. Editing a score never affects a running performance.
- **Sweep (APJ)**: The periodic APJ job `ZCL_EN_ORCH_SWEEP_JOB` iterates over all active performances. Each sweep advances each performance as far as possible (run-until-blocked). The engine is stateless — a crash and restart produce no data loss.
- **Adapter**: Any system or framework can be integrated by implementing `ZIF_EN_ORCH_ADAPTER` (6 methods: start, get_status, cancel, restart, get_result, get_detail_link). Registration is a single row in `ZEN_ORCH_ADAPTER_REG` — zero engine code changes required.
- **BSR (Business State Registry)**: A registry of business keys held by running performances. It detects parameter-hash collisions (SHA-256), prevents duplicate dispatches, and blocks step dispatch when the same business key is already being processed by another performance (PREREQ_GATE).
- **Parameter inheritance**: Three-level JSON merge (score → loop → step) with loop-variable substitution, allowing scores to drive dynamic parameterization of individual steps.
- **Observability**: 14-phase health check (`ZCL_EN_ORCH_HEALTH_CHK_QUERY`) verifies the engine, adapters, and all registered integrations — including Phase 14 which validates the allocation adapter end-to-end.

### ZEN_ORCH Fiori Elements Dashboard

A standalone UI for monitoring orchestrated scenarios:
- CDS views `ZEN_ORCH_I_PERF` / `ZEN_ORCH_C_PERF` — performance overview with durations and criticality
- CDS views `ZEN_ORCH_I_P_STEP` / `ZEN_ORCH_C_P_STEP` — step-level detail
- RAP behavior pool `ZCL_EN_ORCH_BP_PERF` — Cancel, Restart, Resume actions
- OData V4 service binding `ZEN_ORCH_UI_PERF_O4` — Fiori Elements preview

---

## How Everything Works Together

```
ZEN_ORCH Engine  (cz.en.orch)
    │  orchestrates composite scenarios via adapters
    ▼
ZCL_FI_ALLOC_ORCH_ADAPTER  (cz.imcg.fast.ovysledovka)
    │  translates ZEN_ORCH calls into ZFI_PROCESS API
    ▼
ZFI_PROCESS Framework  (cz.imcg.fast.planner)
    │  executes steps, manages bgRFC queues, writes BAL logs
    ▼
ZCL_FI_ALLOC_STEP_*  — allocation business logic
    │  PHASE2 dispatches substeps in parallel via bgRFC
    ▼
SAP HANA  /  tables ZFI_PROC_*, ZFI_ALLOC_*
```

**Architectural advantages**:
- ZFI_PROCESS is fully reusable for any process type — allocations are just one consumer
- ZEN_ORCH knows nothing about allocations — integration is purely configuration (adapter row + score definition)
- Each layer has its own observability: BAL in SLG1, allocation Fiori dashboard, ZEN_ORCH performance dashboard
- All layers share a single constitution (v1.1.3) as the source of truth for coding standards and governance
- 94+ DDIC objects in the framework ensure full transportability and centralized type documentation

---

*Generated from planning repository `cz.imcg.fast.allocations` — 2026-05-12*
