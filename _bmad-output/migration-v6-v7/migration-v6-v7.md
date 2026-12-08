---
type: migration
title: BMad v6 to v7 migration plan for cz.imcg.fast.allocations
status: draft
created: 2026-12-08
---

# Migration plan: v6 to v7

Status: **draft, waiting for approval.** Nothing has been moved yet.

## Backup (done)

`.v6-v7-migration-backup-20261208-1349/` holds a full copy of `_bmad/` and `_bmad-output/`.
It has its own `.gitignore` (`*`), so it is never committed. The older `pre-v7-backup/` is not touched.

## Source folders

- Output folder: `_bmad-output/`
- Planning folder: `_bmad-output/planning-artifacts/` (epics*.md, architecture.md, spec-*.md, story-*.md, sprint-3-*.md, research/)
- Implementation folder: `_bmad-output/implementation-artifacts/` (101 files, `sprint-status.yaml` with 151 keys and 7 list entries)
- Other: `_bmad-output/brainstorming/` (3 sessions), `_bmad-output/project-context.md`

## Inventory summary

- 123 files under `_bmad-output/`.
- Tracking: 37 `done` and 2 `ready-for-dev` in the list format; the flat `development_status` section is `done`
  except `zen-epic-7: in-progress`.
- Nothing is `in-progress` or `in-review` as a story, so no story needs to be finished in v6 first
  (Story `zen-7-*` is the only open epic; see Open decision 3).
- Three epic numbering systems overlap: alloc remediation (epics 1-7), ZEN_ORCH (epics 1-9) and
  "EST-nnn" pseudo-epics. Several keys clash (for example `4-1`, `4-2`, `4-3`, `7-1` exist twice).
- Story files: `N-M-slug.md` (alloc), `zen-N-M-slug.md`, `est-121-N-*.md`, `spec-*.md`, `tech-spec-*.md`.

## Proposed grouping (Open decision 1)

Two initiatives, because the two product lines are separate and their epic numbers clash:

| Initiative | Source | Epics |
|---|---|---|
| `initiative-alloc-process` | `epics-alloc-remediation.md`, Sprint 4, EST-* pseudo-epics, standalone stories (keboola, 4708, bgrfc guard) | alloc-remediation epics 1-7 (as named epics), `epic-sprint-4-process-logger`, one epic per `epic-est-*`, `epic-standalone` stories under `backlog/` |
| `initiative-zen-orch` | `epics.md`, `epics-zen-phase2.md`, `epics-zen-phase3.md` | epics 1-6 (phase 1), 7 (BSR), 8 (dashboard), 9 (adapter) |

Clashing ids are avoided because each initiative has its own epic folder names (slug based).
`active_initiative` will be set to `initiative-alloc-process`.

## What moves where

- `epics*.md`, `sprint-status.yaml`, `epic-comprehensive-retro-2026-03-10.md`: moved to `archive-v6/` of their initiative after
  the ticket tree is written; epic retrospective keys become a `Retrospective:` note pointing at one combined retro file.
- `architecture.md`: into `initiative-alloc-process/architecture-<name>/` or the ZEN initiative (decided at run time from its content).
- Done stories with a build record (`N-M-*.md`, `zen-*`, `est-121-*`, `spec-*`, `tech-spec-*`): become `story-<slug>-plan.md`
  with status `done`; history, acceptance criteria and review notes are kept; baselines are not invented (listed as missing).
- The 2 `ready-for-dev` stories (`keboola-semtag-row-count-logging`, `bgrfc-exec-substep-unbound-instance-guard`):
  recommended to be folded, as v7 plans a story when work starts. Their spec/story files go to `archive-v6/`
  and their intent goes into the entry (Open decision 2).
- `commit_hash`, `commit_repository`, `target_repository`, `completion_date`, `constitution_principles`: kept in the entry or plan text
  (Open decision 4 for `AGENTS.md` consequences).
- `deferred-work.md`: moved to the initiative folder unchanged. Data migration notes, message inventory, sprint plans and
  research: moved unchanged into the closest epic, else the initiative.

## Stays in place

- `_bmad-output/brainstorming/`, `_bmad-output/project-context.md` (offered to `bmad-project-context` later).
- `docs/` outside the store: references to old paths there are only listed, not edited.

## Configuration

- `_bmad/custom/config.user.toml`: `active_initiative = "initiative-alloc-process"`.
- `_bmad/bmm` v6 leftovers, stale config keys: removed with `migrate_v6.py --clean` (it makes its own backup).
- The store stays in this repository; no workspace change.
- Second migration (`migration-2`): applies automatically because the new tree is created in the final `tickets/` layout.

## Consequences for this repository (Open decision 4)

`AGENTS.md` sections 5, 6 (Tasks A to C) and 11 describe `sprint-status.yaml` as the single source of truth.
After migration the source of truth is the ticket tree (`tickets.toml` + plans), read with `_bmad/method/scripts/tickets.py`.
I would rewrite those sections in the same step, and keep the rules "push after commit" and "target_repository required".

## Open decisions

1. Grouping: two initiatives as above (recommended), or one.
2. Fold unstarted stories into their entries (recommended), or keep their files as plans.
3. `zen-epic-7` is `in-progress` in tracking but all its stories look done: confirm the real status.
4. Rewrite `AGENTS.md` sections 5, 6, 11 for the ticket tree (recommended).

## Verification

Each item of the migration checklist will be run and recorded here after the migration.
