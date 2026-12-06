# Spec-Driven Development + Agent Playbook: Blank Template

Combines spec-driven development (requirements, design, tasks) with an agent playbook (task board, work orders, report format, deviations log).
Replace everything in `<angle brackets>`.

## File layout

```
CLAUDE.md                      project rules (stable)
specs/<feature>/
  requirements.md              R1..Rn in EARS form
  design.md                    components, contracts, interfaces (frozen)
  tasks.md                     task board + work orders + report format
  deviations.md                append-only log
```

## Flow

```
Requirements → Design (contracts frozen) → Task board → Work orders
      ↑                                                      ↓
      └──── spec updated ←── Deviation log ←── Agent report ←┘
                                   ↓
                     Verify against requirements
```

## Rules that hold it together

1. **Spec before tasks.** No work orders until requirements and design are approved.
2. **Contracts frozen.** Agents propose changes in `deviations.md`; they do not edit `design.md`.
3. **No task without a requirement.** Extra work is either scope creep or a missing requirement.
4. **A task is done only when its requirements are verified**, not when code exists.
5. **`CLAUDE.md` enforces the process.**
6. **Tasks may have subtasks.** Use IDs like `T2` → `T2.1`, `T2.2` (max 2 levels, e.g. `T2.1.1` only if truly needed). A subtask is a leaf work order that one agent can finish in one session. A parent task is `done` only when all its subtasks are `done` and verified.

For a small feature, drop `design.md` and `deviations.md`. Keep `CLAUDE.md`, `requirements.md`, and `tasks.md`.

---

## 1. `CLAUDE.md`

````markdown
# Project rules

## Stack
<language, framework, DB, test tools>

## Commands
- Test: `<cmd>`
- Lint: `<cmd>`
- Typecheck: `<cmd>`

## Workflow (mandatory)
1. Read your work order in specs/<feature>/tasks.md
2. Edit only the files listed in `Owns`
3. Do not edit design.md. Propose changes in deviations.md
4. Finish with the report format from tasks.md
5. Update your row's Status on the task board
6. If your task has subtasks, work only the subtask you were assigned (e.g. T2.1). Never mark the parent (T2) done yourself; the orchestrator does after all subtasks pass

## Never
- Touch files you don't own
- Add dependencies without logging a deviation
- Disable or skip failing tests
````

---

## 2. `specs/<feature>/requirements.md`

````markdown
# Requirements: <feature>

## Goal
<one to three sentences>

## Non-goals
- <out of scope>

## Requirements
| ID | Requirement (EARS) | Priority |
|----|--------------------|----------|
| R1 | WHEN <trigger> THE SYSTEM SHALL <response> | Must |
| R2 | IF <condition> THEN THE SYSTEM SHALL <response> | Must |
| R3 | WHILE <state> THE SYSTEM SHALL <behavior> | Should |

## Open questions
- [ ] <question>
````

---

## 3. `specs/<feature>/design.md`

````markdown
# Design: <feature>

**Status:** draft | approved   **Contracts frozen:** yes | no

## Components
| Component | Responsibility | Covers |
|-----------|----------------|--------|
| <name> | <what it does> | R1, R2 |

## Contracts (frozen once approved)
### API
| Method | Path | Success | Errors |
|--------|------|---------|--------|
| <POST> | <path> | <200> | <401, 429> |

### Data model
<schema or types>

### Interfaces
<function signatures>

## Decisions
- <decision and reason>

## Risks
- <risk and mitigation>
````

---

## 4. `specs/<feature>/tasks.md`

`````markdown
# Tasks: <feature>

## Task board
| ID | Title | Agent | Owns | After | Covers | Status |
|----|-------|-------|------|-------|--------|--------|
| T1 | <title> | implementer | <file paths> | – | R1 | todo |
| T2 | <parent title> | (parent: no agent) | (union of subtasks) | T1 | R1, R2 | todo |
| T2.1 | <subtask title> | implementer | <file subset> | T1 | R1 | todo |
| T2.2 | <subtask title> | implementer | <file subset> | T1 | R2 | todo |
| T2.3 | <subtask title> | implementer | <file subset> | T2.1, T2.2 | R1, R2 | todo |
| T3 | <title> | tester | <test paths> | T2 | R1–R3 | todo |
| T4 | <title> | reviewer | none (read-only) | T3 | all | todo |

Status values: `todo` | `in-progress` | `blocked` | `review` | `done`

### Subtask rules
- **IDs:** `T<n>.<m>` for subtasks, `T<n>.<m>.<k>` for sub-subtasks (avoid going deeper).
- **Parent row** is a summary: it has no agent, and its `Owns` is the union of its subtasks' files.
- **Parent status is derived:** `todo` if all subtasks are todo, `in-progress` if any is started, `done` only when every subtask is `done` and the parent's own acceptance check passes.
- **Subtask `Owns` must be a subset of the parent's scope,** and no two subtasks that run in parallel may own the same file.
- **`After` can point at sibling subtasks** (`T2.3` after `T2.1, T2.2`) or at another task's subtasks.
- **Each subtask has its own `Covers`,** and the parent's `Covers` is the union of its subtasks'.
- **Split a task into subtasks when** it touches more than ~5 files, mixes layers (backend + frontend), or has parts that can run in parallel. Do not split just to make the plan look detailed.

## Execution waves
- Wave 1: T1
- Wave 2: T2.1 | T2.2 | T3-prep (parallel subtasks)
- Wave 3: T2.3
- Wave 4: T3
- Wave 5: T4

## Work orders

### T1: <title>
```
Goal:         <what exists when done>
Read:         requirements.md (<R ids>), design.md, <other files>
Write:        <files it owns>
Constraints:  <do-nots, patterns to follow>
Acceptance:   (copied from requirements)
  - [ ] R1: <testable condition>
  - [ ] <command> passes: test, lint, typecheck
Report back:  use the report format below
```

### T2: <parent title>
```
Goal:         <what exists when ALL subtasks are done>
Subtasks:     T2.1, T2.2, T2.3
Parent check: <integration condition checked after all subtasks, e.g. "T2.1 output is consumed correctly by T2.3">
Acceptance:   (parent-level, from requirements)
  - [ ] R1 and R2 hold end to end
  - [ ] all subtasks report `done`
```

#### T2.1: <subtask title>
```
Parent:       T2
Goal:         <what exists when this subtask is done>
Read:         requirements.md (<R ids>), design.md, <other files>
Write:        <files it owns, subset of T2 scope>
After:        T1
Constraints:  <do-nots, patterns to follow>
Acceptance:   (copied from requirements)
  - [ ] R1: <testable condition>
  - [ ] <command> passes: test, lint, typecheck
Report back:  use the report format below
```

#### T2.2: <subtask title>
```
(same fields as T2.1)
```

#### T2.3: <subtask title>
```
(same fields as T2.1; After: T2.1, T2.2)
```

## Agent report format
```
Task:               <ID>   (subtask example: T2.1)
Parent:             <parent ID, or "none">
Status:             done | partial | blocked
Changed:            <files>
Verified:           R1 ✅ (<test name>) · R2 ✅ · R3 ❌ (<reason>)
Not verified:       <or "none">
Deviations:         <or "none"; if any, also append to deviations.md>
Needs from others:  <contract changes, questions>
```

### Parent roll-up (written by the orchestrator, not the subtask agent)
```
Task:               <parent ID, e.g. T2>
Subtasks:           T2.1 ✅ · T2.2 ✅ · T2.3 ❌ (<reason>)
Parent check:       pass | fail (<what failed>)
Verified:           R1 ✅ · R2 ✅
Status:             done only if all subtasks ✅ and parent check passes
```
`````

---

## 5. `specs/<feature>/deviations.md`

````markdown
# Deviations log (append only)

| Date | Task | What changed and why | Spec impact | Action |
|------|------|----------------------|-------------|--------|
| <date> | <ID> | <description> | none / design.md §<x> / R<n> | <who updates what> |
````

---

## 6. Final coverage check (T4, reviewer)

````markdown
# Coverage check
| Requirement | Tasks | Test | Passing |
|-------------|-------|------|---------|
| R1 | T1, T2 | <test name> | ☐ |
| R2 | T2 | <test name> | ☐ |

- [ ] Every requirement has at least one passing test
- [ ] No task or subtask has an empty `Covers` column
- [ ] Every parent task has all subtasks `done` and a passing parent check
- [ ] No two parallel subtasks own the same file
- [ ] No file edited outside its task's `Owns`
- [ ] Deviations log reviewed; design.md updated where needed
````
