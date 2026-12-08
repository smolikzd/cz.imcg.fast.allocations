# AGENTS.md — AI Agent Instructions for Planning Repository

## Purpose
This is the **unified planning repository** for the IMCG Fast Allocations project. This repository coordinates development across two code repositories: `cz.imcg.fast.planner` (framework) and `cz.imcg.fast.ovysledovka` (implementation).

---

## 1. Repository Role

**This Repository**: `cz.imcg.fast.allocations`
- **Type**: Planning & Coordination Hub
- **Contains**: BMAD artifacts, constitution, sprint tracking, documentation
- **Does NOT Contain**: ABAP code, DDIC objects, or implementation files

**Code Repositories** (separate):
- `cz.imcg.fast.planner` - Framework code (ZFI_PROCESS orchestration)
- `cz.imcg.fast.ovysledovka` - Implementation code (allocation steps)

---

## 2. General Principles

1. **Follow BMAD Methodology**
   - BMAD v7 is installed. Structured processes are provided as skills (for example `bmad-agent-po`,
     `bmad-agent-dev`, `bmad-build`, `bmad-review`). Use `bmad` for help. Settings are in `_bmad/config.toml`;
     put local overrides in `_bmad/custom/`
   - If requirements are ambiguous, request clarification *instead of guessing*

2. **This Repository is for Planning Only**
   - Generate planning artifacts (epics, sprints, stories)
   - Track implementation status across code repositories
   - Maintain constitution as source of truth
   - Do NOT generate ABAP code here

3. **Constitution is Sacred**
   - Constitution at `_bmad/_memory/constitution.md` is the source of truth
   - Changes to constitution require governance procedure (see constitution)
   - After constitution changes, run `repos/sync-constitution.sh` to sync to code repos

4. **Be Idempotent**
   - Re-running an instruction must not break existing plans or produce duplicates

---

## 3. Constitution Compliance (MANDATORY)

Before planning any changes, consult `_bmad/_memory/constitution.md`:

- **Principle I - DDIC-First**: No local TYPE definitions (use DDIC structures/table types)
- **Principle II - SAP Standards**: SAP naming conventions, line length ≤120 chars (≤255 absolute)
- **Principle III - Consult SAP Docs**: mcp-sap-docs consulted for new patterns
- **Principle IV - Factory Pattern**: Factory methods used, no direct NEW() instantiation
- **Principle V - Error Handling**: ZCX_FI_PROCESS_ERROR raised with proper context

When creating story artifacts, always include a "Constitution Compliance" section listing which principles apply.

---

## 4. Multi-Repository Coordination

### When Planning Stories

Each story (a ticket entry in a `tickets.toml` file, or a leaf file in `_bmad-output/backlog/`) MUST specify:
- **Target Repository**: `planner` (framework), `ovysledovka` (implementation) or `both`
- **Dependencies**: Other stories this depends on, written as `after` (may be in a different repo)
- **Constitution Principles**: Which principles apply to the implementation

Example entry in `_bmad-output/initiative-alloc-process/tickets/epic-<slug>/tickets/tickets.toml`:
```toml
[[entry]]
id = 4
type = "story"
title = "Document cleanup_old_instances behavior"
description = "..."
verify = "..."
target_repository = "planner"          # REQUIRED; unknown keys are kept by the ticket tools
constitution_principles = ["Principle V - Error Handling", "Code Documentation Standards"]
after = []
risk = "low"
```

### Cross-Repository Dependencies

If a story spans both repositories:
1. Create a single story artifact
2. Set `target_repository: "both"`
3. In the story description, clearly separate:
   - **Framework changes** (what goes in `planner`)
   - **Implementation changes** (what goes in `ovysledovka`)
4. Story is only "done" when BOTH parts are complete

---

## 5. Ticket Tree and Status Tracking

**Where**: `_bmad-output/` holds a BMad v7 ticket tree. The active initiative is set in
`_bmad/custom/config.user.toml` (`active_initiative`, currently `initiative-alloc-process`).

- `initiative-alloc-process/` for the allocation framework and its dashboard (repos `planner`, `ovysledovka`)
- `initiative-zen-orch/` for ZEN_ORCH (repo `cz.en.orch`)
- `backlog/` for stories and bugs that belong to no epic
- `archive-v6/` inside each initiative keeps the old `sprint-status.yaml` and `epics*.md`, unchanged

The ticket tree is the **single source of truth** for project status. Each story has an entry in
its epic's `tickets/tickets.toml` and a plan file `story-<slug>-plan.md` beside it. The plan owns
the story status.

Read status with the ticket tool, do not read `tickets.toml` by hand:
```bash
uv run _bmad/method/scripts/tickets.py --project-root . status _bmad-output/initiative-alloc-process
uv run _bmad/method/scripts/tickets.py --project-root . next
```
Use the Product Owner skill (`bmad-agent-po`, Sofia) to create, slice and refine tickets.

### Updating Status

When a story is completed in a code repository:

1. Set `status: done` in the story's plan file and add a `## Delivery` section with
   `completion date`, `commit hash`, `commit repository` and short notes.
2. Check the result with `tickets.py status`.
3. Commit and push to the planning repo:
   ```bash
   git add _bmad-output
   git commit -m "Story <id>: Mark as done (planner commit 29436ab)"
   git push origin master
   ```

---

## 6. Common Agent Tasks

### Task A: Create Sprint Plan

**Input**: User provides sprint goal and story list

**Steps**:
1. Review constitution (`_bmad/_memory/constitution.md`)
2. Review the active initiative and its epics (`tickets.py status`)
3. Create or refine the epic and story tickets with `bmad-agent-po`
   - **REQUIRED**: each entry has `target_repository` and `constitution_principles`
4. Check the tree with `tickets.py status`; stories start as `ready-for-dev` when refined
5. Commit and push all artifacts

**Output**: Epic and stories ready for development

### Task B: Update Story Status

**Input**: User says "Story X.Y is done, commit abc1234 in planner repo"

**Steps**:
1. Find the story entry and its plan file with `tickets.py find` or `tickets.py status`
2. Update the plan: `status: done`, and the `## Delivery` section (date, `commit_hash`, `commit_repository`)
3. Run `tickets.py status` to confirm
4. Commit and push

**Output**: Status tracking updated, story marked complete

### Task C: Generate Cross-Repository Status Report

**Input**: User asks "What's the current status?"

**Steps**:
1. Run `tickets.py status` for each initiative and for `_bmad-output/backlog`, and `tickets.py next`
2. Group stories by epic, status and `target_repository`
3. Calculate completed stories per epic and overall completion
4. Present summary

**Output**: Status report showing progress across all repos

### Task D: Sync Constitution to Code Repos

**Input**: User modified constitution and asks to sync

**Steps**:
1. Verify constitution version bumped (major.minor.patch)
2. Run sync script:
   ```bash
   cd /Users/smolik/DEV/cz.imcg.fast.allocations
   ./repos/sync-constitution.sh
   ```
3. Verify sync output shows success for both repos
4. Remind user to commit in code repos:
   ```bash
   cd ~/DEV/cz.imcg.fast.planner
   git add src/.constitution.md
   git commit -m "Sync constitution v<version>"
   git push
   
   cd ~/DEV/cz.imcg.fast.ovysledovka
   git add src/.constitution.md
   git commit -m "Sync constitution v<version>"
   git push
   ```

**Output**: Constitution synced to both code repositories

---

## 7. DO NOT Generate Code

**IMPORTANT**: This planning repository does NOT contain ABAP code.

If the user asks you to:
- Generate ABAP classes
- Create DDIC objects
- Write method implementations
- Modify ABAP code

**STOP and clarify**:
```
This is the planning repository. To implement ABAP code, we need to work in:
- cz.imcg.fast.planner (for framework changes)
- cz.imcg.fast.ovysledovka (for business logic)

Would you like me to:
A) Create a story artifact planning this change?
B) Switch to a code repository to implement it?
C) Generate implementation guidance for developers?
```

---

## 8. Directory Structure Reference

```
cz.imcg.fast.allocations/              # THIS REPOSITORY
├── _bmad/
│   ├── config.toml                    # BMAD v7 settings (installer-managed)
│   ├── custom/                        # Local overrides (never touched by installer)
│   └── _memory/
│       ├── constitution.md            # SOURCE OF TRUTH (v1.0.0)
│       └── config.yaml                # BMAD configuration
├── _bmad-output/
│   ├── initiative-alloc-process/      # Allocation framework and dashboard
│   │   ├── initiative-alloc-process.md
│   │   ├── tickets/                   # tickets.toml + epic-*/ (story plans inside)
│   │   └── archive-v6/                # Old sprint-status.yaml and epics (unchanged)
│   ├── initiative-zen-orch/           # ZEN_ORCH (cz.en.orch)
│   ├── backlog/                       # Stories and bugs outside any epic
│   └── migration-v6-v7/               # Migration plan and verification record
├── docs/
│   ├── architecture/                  # Architecture decisions
│   ├── migration-reviews/             # Migration analysis
│   ├── PROJECT-STATUS.md              # Consolidated status from all repos
│   └── CROSS-REPO-WORKFLOW.md         # Developer workflow guide
├── repos/
│   ├── registry.md                    # Code repository metadata
│   └── sync-constitution.sh           # Constitution sync script
├── README.md                          # Repository overview
└── AGENTS.md                          # THIS FILE
```

---

## 9. Repository Metadata

**Code Repositories**:

| Repository | Remote | Purpose | Constitution |
|------------|--------|---------|--------------|
| `cz.imcg.fast.planner` | https://github.com/smolikzd/cz.imcg.fast.planner.git | Framework (ZFI_PROCESS) | Synced to `src/.constitution.md` |
| `cz.imcg.fast.ovysledovka` | https://github.com/smolikzd/cz.imcg.fast.ovysledovka.git | Implementation (allocation steps) | Synced to `src/.constitution.md` |

**Local Paths** (expected):
- Planning: `/Users/smolik/DEV/cz.imcg.fast.allocations`
- Framework: `/Users/smolik/DEV/cz.imcg.fast.planner`
- Implementation: `/Users/smolik/DEV/cz.imcg.fast.ovysledovka`

---

## 10. Constitution Amendment Procedure

If constitution needs changes (see Constitution § Governance):

1. **Document Justification**:
   - Why is the change necessary?
   - What impact on existing code?
   - What templates need updates?

2. **Update Version**:
   - MAJOR (X.0.0): Principle removed/redefined (breaking)
   - MINOR (0.X.0): New principle added
   - PATCH (0.0.X): Clarifications only

3. **Edit Constitution**:
   ```bash
   # Edit _bmad/_memory/constitution.md
   # Update version at bottom of file
   ```

4. **Sync to Code Repos**:
   ```bash
   ./repos/sync-constitution.sh
   ```

5. **Commit Everywhere**:
   - Planning repo: Constitution change
   - Code repos: Synced constitution

6. **Communicate to Team**:
   - Document in `docs/architecture/ADR-constitution-vX.Y.Z.md`

---

## 11. Best Practices for Agents

### ✅ DO

- Always specify `target_repository` in every story entry
- Update the story plan (`status: done` plus `## Delivery`) immediately after story completion
- Include constitution principles in every story
- Cross-reference commit hashes from code repos
- Verify constitution version matches across all repos
- **Push immediately after every complete commit** and report the pushed repo with HEAD hash immediately (see § Push Rule below)

### ❌ DON'T

- Don't generate ABAP code in this repository
- Don't modify constitution without following amendment procedure
- Don't mark stories "done" without commit hashes from code repos
- Don't create stories without specifying target repository
- Don't forget to sync constitution after changes
- **Don't leave complete commits un-pushed** — local-only commits are invisible to SAP (abapgit pulls from GitHub)

---

## 11a. Push Rule (Non-Negotiable)

The push rule is defined in the constitution (`_bmad/_memory/constitution.md`, Code Review Gates checklist — "Pushed to GitHub after every complete commit"). That section is the single source of truth; follow it exactly.

If a push fails, report the error and DO NOT claim the work is complete.

---

## 12. Active Technologies

This planning repository tracks development for:

**Framework Repository**:
- ABAP 7.58 (SAP S/4HANA compatible)
- ZFI_PROCESS framework (orchestration engine)
- bgRFC for background processing
- SAP DDIC (94 objects)
- SAP HANA database

**Implementation Repository**:
- ZFI_ALLOC_PROCESS package (5 step classes)
- Business logic for cost allocation (3 phases + correction)
- Integration with ZFI_PROCESS framework

---

## 13. Support & Escalation

**Project Lead**: Zdenek Smolik (smolik@imcg.cz)  
**Organization**: IMCG s.r.o.  
**Methodology**: BMAD (Business Methodology for Agile Development)

**Key Documents**:
- Constitution: `_bmad/_memory/constitution.md`
- Project Status: `docs/PROJECT-STATUS.md`
- Workflow Guide: `docs/CROSS-REPO-WORKFLOW.md`
- Repository Registry: `repos/registry.md`

---

## 14. Communication Style (user preference)

- The user is not a native English speaker, but speaks and understands English well. Write so
  that the text is easy to understand, even if it becomes a little longer.
- Prefer clear, complete sentences over compact or sophisticated ones. Avoid idioms, slang,
  rare words, and long chains of clauses in one sentence.
- Keep the sentences balanced: not too short and choppy, not too long and dense. One main
  idea per sentence.
- Use technical terms where they are needed, but explain an unusual term briefly the first
  time it appears.
- Applies to chat replies, specs, stories, and any other document written for the user.
- The user wants to practice English. When the user's message contains odd wording or a
  grammar mistake, add a short correction at the end of the reply: the corrected sentence,
  plus one brief reason. Do not correct clear typos. Do not let corrections delay or replace
  the answer to the actual request. If the message has no real mistakes, add nothing.

---

## 15. Session Naming and Rename Tool

- When a session's work is tied to a specific story key (e.g. `7.4`), rename the session title
  to `{epic}.{story}: short summary` proactively, not only when asked. Sessions not tied to a
  specific story (general questions, cross-cutting work) keep an ordinary descriptive title.
- A session rename tool exists: `tools.opencode.session.rename({ title })`, called inside the
  `execute` (Code Mode) tool. It is not a direct tool, so it may not appear in the normal tool
  list. Omit `sessionID` to rename the current session.
- Never say "I have no rename tool" without first running
  `search({ query: "session rename title", namespace: "opencode" })` inside `execute`.

---

## 16. ARC-1 and abapGit

ARC-1 is the MCP server that connects to the SAP system (tools `SAPRead`, `SAPContext`,
`SAPWrite`, `SAPActivate`, `SAPTransport`, ...). abapGit is the link between SAP and GitHub.
This planning repo contains no ABAP, so here ARC-1 is used mainly to **read and verify**.

### Rules

- **ARC-1 is the primary edit path** in the ABAP code repositories (live `SAPWrite` /
  `SAPActivate`, much faster than local edit → abapGit push). Local `src/*` edits plus an
  abapGit push are the **fallback only**, for object types ARC-1 cannot write.
- In this planning repo use ARC-1 for evidence (source, DDIC, where-used, unit test results)
  when writing stories and status reports. Do not write ABAP from here (see section 7).
- **Never release a transport request or change its state** (`SAPTransport` `release`,
  `release_recursive`, `delete`, `reassign`, `create`) unless the user explicitly asks for that
  exact action in that message. Listing and reading is fine. Never choose a transport on your
  own; ask which one to use.
- **Sync rule**: the agent does not ask for an `abapGit pull` before an ARC-1 edit session.
  Instead, before editing an object, the agent reads it from SAP (`SAPRead`, and the transport
  or version info when available) to check that nobody changed it unexpectedly, and reports any
  surprise. Then the agent edits in SAP. After a logical unit of work (a story, a fix) the agent
  asks the user to stage and push the changes from SAP with abapGit. Git is an intentionally
  lagging mirror of SAP, not edited in parallel with ARC-1.
- **SAP-first push for ABAP repos**: after ARC-1 edits the agent does **not** commit or push
  ABAP files itself. The user stages and pushes from SAP with abapGit, then says "pushed". The
  agent then runs `git pull`, compares the result with SAP (`SAPRead`) and with the story
  intent, and reports any difference. This overrides the general push rule only for ABAP code
  repos; non-ABAP repos and this planning repo keep the normal commit-and-push flow.
- **Unit tests**: run ABAP Unit through ARC-1 instead of manually in SE38/SA38. Human tester
  sign-off remains required only for ACs that need real system execution ARC-1 cannot assert
  (UI, SM37 jobs, SE16 data inspection).
- **Activation errors**: read the output of `SAPActivate` directly instead of asking the user
  to copy SAP error text.
- **DDIC drift check**: before trusting git as a baseline, compare git `.tabl.xml`/`.dtel.xml`
  content with `SAPRead(type="TABL"|"DTEL")` (field names, order, data elements, key flags).

### Known pitfalls

- ARC-1 may be unable to write `TABL`, `DOMA`, `TTYP` or text elements (ADT 404), and
  `SAPRead` of `DOMA`/`TTYP`/`ENQU` may 404 when the ICF service is not active. Change those
  in git and pull with abapGit; verify them with `abapGit pull` + `git diff`.
- ARC-1 `SAPWrite` on `PROG`/`CLAS` lints at v702 and rejects inline `DATA(...)`; pass
  `lintBeforeWrite=false`, because the SAP syntax check at activation is the real check.
- A literal `--` inside an XML comment breaks the abapGit import. Use `;` instead.
- A UTF-8 BOM in a plain `.abap` file breaks the import (check with `xxd -l 3 <file>`), while
  SAP itself adds the BOM to XML files on push. Never add it manually.
- abapGit format: flat structures are `.tabl.xml` (not `.stru.xml`); data elements are
  `.dtel.xml`; table types are `.ttyp.xml`; classes and interfaces are two files each (`.abap`
  plus `.xml`); use lowercase file and folder names.
- `abaplint` clean does not guarantee valid ABAP. Final syntax check is the SAP activation.
- `mcp-sap-docs` `fetch(id=...)` accepts only an `id` returned by a previous `search` call.
  Always run `search` first.

---

**Version**: 1.2.0  
**Last Updated**: 2026-12-03  
**Maintained By**: Zdenek Smolik
