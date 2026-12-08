---
type: migration
title: BMad v6 to v7 migration plan for cz.imcg.fast.allocations
status: done
created: 2026-12-08
---

# Migration plan: v6 to v7

Status: **done** (2026-12-08). Approved by the project lead in chat.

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

## Answers (approved 2026-12-08)

1. Grouping: two initiatives (`initiative-alloc-process`, `initiative-zen-orch`).
2. Unstarted stories: folded into backlog leaf files; their v6 files are in `archive-v6/`.
3. `zen-epic-7` stays `in-progress` (project lead).
4. `AGENTS.md` sections 4, 5, 6, 8 and 11 were rewritten for the ticket tree.
5. Store stays in this repository. Also removed: the v6 skill copies in `.opencode/skills` (they shadowed the v7 skills) and the `_bmad/bmad-quick-dev` config.

## Open decisions (original list)

1. Grouping: two initiatives as above (recommended), or one.
2. Fold unstarted stories into their entries (recommended), or keep their files as plans.
3. `zen-epic-7` is `in-progress` in tracking but all its stories look done: confirm the real status.
4. Rewrite `AGENTS.md` sections 5, 6, 11 for the ticket tree (recommended).

## Verification

Each item of the migration checklist will be run and recorded here after the migration.

## Result

- Tree: `initiative-alloc-process` (24 epics, 52 stories, all done), `initiative-zen-orch` (9 epics, 37 stories, all done; epic 7 kept in-progress), `backlog/` (61 items: 59 done, 2 ready-for-dev).
- All 123 v6 files are accounted for (checked against the backup by moved path). Records became plans with the original text kept; `sprint-status.yaml` and `epics*.md` are in `archive-v6/` unchanged.
- Left in place: `_bmad-output/implementation-artifacts/spec-wip.md` (draft spec, no ticket), `_bmad-output/brainstorming/`, `_bmad-output/project-context.md`.
- `active_initiative = "initiative-alloc-process"` in `_bmad/custom/config.user.toml`.
- Missing baselines: no plan has `baseline_revision`; v6 did not record one.
- Orphans (spec files with no sprint-status entry) became done backlog items: EST-120, 126, 159, 167, 192, 205, 208, keboola bukrs filter, enhance TEST_BS_FLOW.
- `zen-6-1` had no own key in sprint-status; it was added as done from the epic comment.

## References outside the store (not edited, user to update)

- `README.md` lines 17, 18, 60, 78, 79, 128, 129
- `repos/registry.md` lines 110, 114, 121-123, 141, 142
- `docs/CROSS-REPO-WORKFLOW.md` (many lines about `sprint-status.yaml` and `planning-artifacts`)
- `docs/PROJECT-STATUS.md` lines 32, 223, 373-378
- `_bmad-output/project-context.md` line 618

## Checklist results

1. All files accounted for: pass.
2. Document folders and `initiative-*`, `backlog/`, `archive/` exist: pass (`archive/` has `.gitkeep`).
3. Dated versions: n/a (no dated document folders).
4. `tickets.py status` exit 0 for both initiatives and backlog; counts 52 / 37 / 61 match the v6 tracking: pass.
5. One entry per story, one plan per record, no epic story files: pass.
6. Plans have a type and mapped status, no baselines invented: pass (baselines reported missing).
7. Covers/requirements: not applicable; v6 had no requirement ids (`covers = []`). Reported as a gap.
8. Pre-release spec folders: none present.
9. Live paths: moved plans keep the original text; references inside archived text are unchanged by design.
10. `active_initiative` set: pass.
11. Module config keys: v6 keys removed by `migrate_v6.py --clean`.
12. Git: store tracked once, in this repository: pass.
13. Backup `.v6-v7-migration-backup-*` is gitignored: pass.
14. Plan records answers: pass.
