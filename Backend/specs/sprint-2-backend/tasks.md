# Tasks: sprint-2-backend (AI Signals Tutor — Alpha Release)

Organized **User Story by User Story** (`US-012` → `US-011` → `US-006/007/009` → `US-008` → `US-010` → `S2-BE-15`).

## Task board
| ID | Title | Agent | Owns | After | Covers | Status |
|----|-------|-------|------|-------|--------|--------|
| S2-T1 | **Story US-012:** Authentication, Sessions & `AuthGuard` (`S2-BE-01`..`05`) | (parent: no agent) | `package.json, package-lock.json, src/types/express.d.ts, src/common/errors/error-codes.enum.ts, src/database/entities/user.entity.ts, src/database/entities/session.entity.ts, src/database/database.module.ts, src/database/data-source.ts, src/database/migrations/*-Sprint2Auth.ts, src/sessions/sessions.service.ts, src/sessions/session-throttler.guard.ts, src/auth/password.service.ts, src/auth/auth.service.ts, src/auth/auth.controller.ts, src/auth/auth.module.ts, src/auth/guards/auth.guard.ts, src/auth/decorators/public.decorator.ts, src/auth/decorators/current-user.decorator.ts, src/auth/dto/register.dto.ts, src/auth/dto/login.dto.ts, src/auth/dto/auth-response.dto.ts, src/app.module.ts` | – | R1, R2, R3, R4, R5, R11 | in-progress |
| S2-T1.1 | Install `bcryptjs`, add `UserEntity`, update `SessionEntity` & generate `Sprint2Auth` migration (`S2-BE-01`) | implementer | `package.json, package-lock.json, src/types/express.d.ts, src/common/errors/error-codes.enum.ts, src/database/entities/user.entity.ts, src/database/entities/session.entity.ts, src/database/database.module.ts, src/database/data-source.ts, src/database/migrations/*-Sprint2Auth.ts` | – | R1, R11 | done |
| S2-T1.2 | Implement `AuthModule` (`register`, `login`, `logout`, `me`), `AuthGuard` & wire `AppModule` (`S2-BE-02`..`05`) | implementer | `src/sessions/sessions.service.ts, src/sessions/session-throttler.guard.ts, src/auth/password.service.ts, src/auth/auth.service.ts, src/auth/auth.controller.ts, src/auth/auth.module.ts, src/auth/guards/auth.guard.ts, src/auth/decorators/public.decorator.ts, src/auth/decorators/current-user.decorator.ts, src/auth/dto/register.dto.ts, src/auth/dto/login.dto.ts, src/auth/dto/auth-response.dto.ts, src/app.module.ts` | S2-T1.1 | R2, R3, R4, R5, R11 | in-progress |
| S2-T2 | **Story US-011:** Ownership Migration, Personal Library & Conversation History (`S2-BE-06`..`08`) | (parent: no agent) | `src/database/entities/file.entity.ts, src/database/entities/conversation.entity.ts, src/database/migrations/*-Sprint2Ownership.ts, src/files/dto/list-files-query.dto.ts, src/files/dto/list-files-response.dto.ts, src/files/files.service.ts, src/files/files.controller.ts, src/conversations/dto/list-conversations-query.dto.ts, src/conversations/dto/list-conversations-response.dto.ts, src/conversations/dto/conversation-response.dto.ts, src/conversations/conversations.service.ts, src/conversations/conversations.controller.ts` | S2-T1 | R5, R6, R7, R8 | todo |
| S2-T2.1 | Add `owner_user_id` & `title` to `FileEntity`/`ConversationEntity` + `Sprint2Ownership` migration (`S2-BE-06`) | implementer | `src/database/entities/file.entity.ts, src/database/entities/conversation.entity.ts, src/database/migrations/*-Sprint2Ownership.ts` | S2-T1 | R6 | todo |
| S2-T2.2 | Scope `FilesModule` by `ownerUserId` & add `GET /files` paginated library (`S2-BE-07`) | implementer | `src/files/dto/list-files-query.dto.ts, src/files/dto/list-files-response.dto.ts, src/files/files.service.ts, src/files/files.controller.ts` | S2-T2.1 | R5, R6, R7 | todo |
| S2-T2.3 | Scope `ConversationsModule` by `ownerUserId`, auto-title & add `GET /conversations` (`S2-BE-08`) | implementer | `src/conversations/dto/list-conversations-query.dto.ts, src/conversations/dto/list-conversations-response.dto.ts, src/conversations/dto/conversation-response.dto.ts, src/conversations/conversations.service.ts, src/conversations/conversations.controller.ts` | S2-T2.1 | R5, R6, R8 | todo |
| S2-T3 | **Stories US-006, US-007 & US-009:** Signal Plot Validation, Parameter Continuity & Error Resilience (`S2-BE-09`..`12`) | implementer | `src/conversations/signal-plot.validator.ts, src/conversations/conversations.module.ts, src/conversations/conversations.service.ts, src/common/filters/http-exception.filter.ts` | S2-T2 | R9, R10, R11 | todo |
| S2-T4 | **Story US-008:** Secure Owner-Scoped PDF Content Streaming (`S2-BE-13`) | implementer | `src/files/files.service.ts, src/files/files.controller.ts` | S2-T2.2 | R12 | todo |
| S2-T5 | **Story US-010:** Per-Message Answer Feedback (`S2-BE-14`) | implementer | `src/database/entities/message-feedback.entity.ts, src/database/database.module.ts, src/database/data-source.ts, src/database/migrations/*-Sprint2Feedback.ts, src/feedback/dto/create-feedback.dto.ts, src/feedback/dto/feedback-response.dto.ts, src/feedback/feedback.service.ts, src/feedback/feedback.controller.ts, src/feedback/feedback.module.ts, src/app.module.ts` | S2-T2 | R13 | todo |
| S2-T6 | **Verification (`S2-BE-15`):** Unit Tests, User A↔B E2E Suite & Docs | (parent: no agent) | `src/auth/auth.service.spec.ts, src/conversations/signal-plot.validator.spec.ts, src/feedback/feedback.service.spec.ts, src/conversations/conversations.service.spec.ts, test/app.e2e-spec.ts, README_Backend.md` | S2-T3, S2-T4, S2-T5 | R1–R14 | todo |
| S2-T6.1 | Unit tests (`AuthService`, `SignalPlotValidator`, `FeedbackService`, updated `ConversationsService`) | tester | `src/auth/auth.service.spec.ts, src/conversations/signal-plot.validator.spec.ts, src/feedback/feedback.service.spec.ts, src/conversations/conversations.service.spec.ts` | S2-T3, S2-T5 | R2, R3, R4, R9, R13, R14 | todo |
| S2-T6.2 | E2E suite (User A↔B isolation, auth lifecycle, library, PDF content, parameter follow-up, feedback) & `README_Backend.md` | tester | `test/app.e2e-spec.ts, README_Backend.md` | S2-T3, S2-T4, S2-T5 | R1–R14 | todo |
| S2-T7 | Final Sprint 2 Coverage Check & Security Audit | reviewer | none (read-only) | S2-T6 | R1–R14 | todo |

Status values: `todo` | `in-progress` | `blocked` | `review` | `done`

### Subtask rules
- **IDs:** `S2-T<n>.<m>` for subtasks.
- **Parent row** is a summary: it has no agent, and its `Owns` is the union of its subtasks' files.
- **Parent status is derived:** `todo` if all subtasks are todo, `in-progress` if any is started, `done` only when every subtask is `done` and the parent's own acceptance check passes.
- **No two parallel subtasks may own the same file.**
- **Each subtask has its own `Covers`,** and the parent's `Covers` is the union of its subtasks'.

## Execution waves (Story by Story)
- **Wave 1 (US-012):** `S2-T1.1` → `S2-T1.2`
- **Wave 2 (US-011):** `S2-T2.1` → (`S2-T2.2` | `S2-T2.3` in parallel)
- **Wave 3 (US-006/007/009 + US-008 + US-010):** `S2-T3` → `S2-T4` → `S2-T5` *(or `S2-T4` in parallel with `S2-T3` since disjoint files)*
- **Wave 4 (S2-BE-15 Verification):** `S2-T6.1` | `S2-T6.2` (parallel, disjoint files)
- **Wave 5 (Review):** `S2-T7`

---

## Work orders

### S2-T1: Story US-012 — Authentication, Sessions & `AuthGuard`
```
Goal:         Complete cookie-based authentication (register, login, logout, me) using bcryptjs, DB-backed sessions with revocation, and global AuthGuard.
Subtasks:     S2-T1.1, S2-T1.2
Parent check: Unauthenticated calls to protected routes return 401; register -> me -> logout -> me (401) -> login -> me works cleanly.
Acceptance:
  - [ ] R1–R5, R11 hold end to end.
  - [ ] all subtasks report `done`
```

#### S2-T1.1: Install `bcryptjs`, add `UserEntity`, update `SessionEntity` & `Sprint2Auth` migration
```
Parent:       S2-T1
Goal:         Install bcryptjs + @types/bcryptjs, add UserEntity, add userId/revokedAt to SessionEntity, add Sprint 2 auth ErrorCodes, augment express Request with userId, and generate/run Sprint2Auth migration.
Read:         requirements.md (R1, R11), design.md (§Data model, §Error Codes)
Write:        package.json, package-lock.json, src/types/express.d.ts, src/common/errors/error-codes.enum.ts, src/database/entities/user.entity.ts, src/database/entities/session.entity.ts, src/database/database.module.ts, src/database/data-source.ts, src/database/migrations/*-Sprint2Auth.ts
After:        –
Constraints:  synchronize: false always. Test migration run -> revert -> run.
Acceptance:
  - [ ] R1: Sprint2Auth migration applies and reverts cleanly against Postgres.
  - [ ] npx tsc --noEmit passes.
Report back:  use the report format below
```

#### S2-T1.2: Implement `AuthModule`, `AuthGuard` & wire `AppModule`
```
Parent:       S2-T1
Goal:         PasswordService (bcryptjs cost 10), AuthService/Controller (register, login with 10 req/min throttle, logout revoking session, me), global AuthGuard with @Public() and @CurrentUser(), updated SessionsService & SessionThrottlerGuard.
Read:         requirements.md (R2–R5, R11), design.md (§Flows #1, §API)
Write:        src/sessions/sessions.service.ts, src/sessions/session-throttler.guard.ts, src/auth/password.service.ts, src/auth/auth.service.ts, src/auth/auth.controller.ts, src/auth/auth.module.ts, src/auth/guards/auth.guard.ts, src/auth/decorators/public.decorator.ts, src/auth/decorators/current-user.decorator.ts, src/auth/dto/register.dto.ts, src/auth/dto/login.dto.ts, src/auth/dto/auth-response.dto.ts, src/app.module.ts
After:        S2-T1.1
Constraints:  Never log passwords or return passwordHash. Normalize email (`trim().toLowerCase()`). Uniform 401 INVALID_CREDENTIALS on login failure. Mark /health, /auth/register, /auth/login as @Public(). Remove anonymous auto-session creation middleware on protected routes (AuthGuard validates signed sid cookie directly).
Acceptance:
  - [ ] R2–R5: Build, lint, and auth flow checks pass.
Report back:  use the report format below
```

### S2-T2: Story US-011 — Ownership Migration, Personal Library & Conversation History
```
Goal:         Files and conversations owned by userId with incremental migration, legacy anonymous isolation, paginated GET /files, and paginated GET /conversations with auto-title.
Subtasks:     S2-T2.1, S2-T2.2, S2-T2.3
Parent check: User A's files and conversations persist across logout/relogin and are invisible (404 / omitted from lists) to User B.
Acceptance:
  - [ ] R5, R6, R7, R8 hold end to end.
  - [ ] all subtasks report `done`
```

#### S2-T2.1: Add `owner_user_id` & `title` + `Sprint2Ownership` migration
```
Parent:       S2-T2
Goal:         Add indexed nullable ownerUserId to FileEntity and ConversationEntity, add title (varchar 255) to ConversationEntity, and generate/verify Sprint2Ownership migration.
Read:         requirements.md (R6), design.md (§Data model)
Write:        src/database/entities/file.entity.ts, src/database/entities/conversation.entity.ts, src/database/migrations/*-Sprint2Ownership.ts
After:        S2-T1
Constraints:  Keep owner_user_id nullable so legacy Sprint 1 rows migrate safely without deletion.
Acceptance:
  - [ ] R6: migration:run -> revert -> run succeeds cleanly.
Report back:  use the report format below
```

#### S2-T2.2: Scope `FilesModule` by `ownerUserId` & add `GET /files`
```
Parent:       S2-T2
Goal:         Update FilesController/Service to scope all queries by @CurrentUser() ownerUserId and expose GET /api/v1/files?limit=20&offset=0.
Read:         requirements.md (R5, R6, R7), design.md (§API, §Flows #2)
Write:        src/files/dto/list-files-query.dto.ts, src/files/dto/list-files-response.dto.ts, src/files/files.service.ts, src/files/files.controller.ts
After:        S2-T2.1
Constraints:  Files with ownerUserId IS NULL must never appear in any user's list or status lookup.
Acceptance:
  - [ ] R5, R6, R7: Typecheck, build, and lint pass.
Report back:  use the report format below
```

#### S2-T2.3: Scope `ConversationsModule` by `ownerUserId`, auto-title & add `GET /conversations`
```
Parent:       S2-T2
Goal:         Update ConversationsController/Service to scope by @CurrentUser() ownerUserId, auto-populate title from first user message (<= 120 chars), and expose GET /api/v1/conversations?limit=20&offset=0&fileId=.
Read:         requirements.md (R5, R6, R8), design.md (§API, §Flows #2)
Write:        src/conversations/dto/list-conversations-query.dto.ts, src/conversations/dto/list-conversations-response.dto.ts, src/conversations/dto/conversation-response.dto.ts, src/conversations/conversations.service.ts, src/conversations/conversations.controller.ts
After:        S2-T2.1
Constraints:  Cross-user conversation lookups return 404 CONVERSATION_NOT_FOUND.
Acceptance:
  - [ ] R5, R6, R8: Typecheck, build, and lint pass.
Report back:  use the report format below
```

### S2-T3: Stories US-006, US-007 & US-009 — Signal Plot Validation, Parameter Continuity & Error Resilience
```
Goal:         Server-side SignalPlotValidator sanitizing ```signal-plot JSON blocks in assistant replies, verifying continuous/discrete sample schemas, preserving parameter-change history, and ensuring 401/error envelope mappings.
Read:         requirements.md (R9, R10, R11), design.md (§Flows #3, §Interfaces)
Write:        src/conversations/signal-plot.validator.ts, src/conversations/conversations.module.ts, src/conversations/conversations.service.ts, src/common/filters/http-exception.filter.ts
After:        S2-T2
Constraints:  Discrete plots must have integer x values; all x and y must be finite numbers; >= 2 samples. Invalid plot blocks are replaced with a clear Persian notice so the frontend never crashes.
Acceptance:
  - [ ] R9, R10, R11: Build and lint pass.
Report back:  use the report format below
```

### S2-T4: Story US-008 — Secure Owner-Scoped PDF Content Streaming
```
Goal:         Expose GET /api/v1/files/:fileId/content returning the private PDF inline for authenticated owners only (404 for foreign users).
Read:         requirements.md (R12), design.md (§API, §Flows #2)
Write:        src/files/files.service.ts, src/files/files.controller.ts
After:        S2-T2.2
Constraints:  Set Content-Type: application/pdf, Content-Disposition: inline, X-Content-Type-Options: nosniff, Cache-Control: private, no-store. Never expose a public unauthenticated file URL.
Acceptance:
  - [ ] R12: Build and lint pass.
Report back:  use the report format below
```

### S2-T5: Story US-010 — Per-Message Answer Feedback
```
Goal:         Create message_feedback table via incremental migration and expose POST /api/v1/messages/:id/feedback with strict owner & assistant-role validation and upsert per (user_id, message_id).
Read:         requirements.md (R13), design.md (§API, §Flows #4, §Data model)
Write:        src/database/entities/message-feedback.entity.ts, src/database/database.module.ts, src/database/data-source.ts, src/database/migrations/*-Sprint2Feedback.ts, src/feedback/dto/create-feedback.dto.ts, src/feedback/dto/feedback-response.dto.ts, src/feedback/feedback.service.ts, src/feedback/feedback.controller.ts, src/feedback/feedback.module.ts, src/app.module.ts
After:        S2-T2
Constraints:  User B cannot submit feedback on User A's messages (404 MESSAGE_NOT_FOUND). Feedback on role='user' messages returns 400 VALIDATION_ERROR.
Acceptance:
  - [ ] R13: Migration run -> revert -> run, build, and lint pass.
Report back:  use the report format below
```

### S2-T6: Verification (`S2-BE-15`) — Unit Tests, User A↔B E2E Suite & Docs
```
Goal:         Full automated verification of all Sprint 2 stories (US-012, US-011, US-006/007/009, US-008, US-010) and updated README_Backend.md.
Subtasks:     S2-T6.1, S2-T6.2
Parent check: `npm test`, `npm run test:e2e`, `npm run build`, and `npm run lint` all pass with 0 errors.
Acceptance:
  - [ ] R1–R14 verified with passing test evidence.
  - [ ] all subtasks report `done`
```

#### S2-T6.1: Unit tests (`AuthService`, `SignalPlotValidator`, `FeedbackService`, `ConversationsService`)
```
Parent:       S2-T6
Goal:         Unit tests covering password hashing & auth flows, signal-plot valid/invalid continuous/discrete sanitization, feedback ownership/role checks, and updated ConversationsService ownerUserId scoping.
Read:         requirements.md (R2, R3, R4, R9, R13, R14)
Write:        src/auth/auth.service.spec.ts, src/conversations/signal-plot.validator.spec.ts, src/feedback/feedback.service.spec.ts, src/conversations/conversations.service.spec.ts
After:        S2-T3, S2-T5
Constraints:  Zero real DB or OpenAI calls in unit tests.
Acceptance:
  - [ ] `npm test` passes all unit suites.
Report back:  use the report format below
```

#### S2-T6.2: E2E suite (User A↔B isolation, auth, library, PDF streaming, feedback) & `README_Backend.md`
```
Parent:       S2-T6
Goal:         End-to-end tests against real Postgres + Redis (AI_PROVIDER=mock) covering unauthenticated 401, register/login/logout/relogin, User A↔B isolation (404 on files, PDF content, conversations, messages, feedback), paginated library & history, parameter-change follow-up, and updated README_Backend.md.
Read:         requirements.md (R1–R14), design.md (§API)
Write:        test/app.e2e-spec.ts, README_Backend.md
After:        S2-T3, S2-T4, S2-T5
Constraints:  Preserve existing README_Backend.md structure while adding Sprint 2 auth, library, PDF content, and feedback documentation.
Acceptance:
  - [ ] `npm run test:e2e` passes all cases.
Report back:  use the report format below
```

### S2-T7: Final Sprint 2 Coverage Check & Security Audit
```
Goal:         Read-only verification of R1–R14 coverage, secret/password hygiene, migration integrity, and deviations reconciliation.
Read:         specs/sprint-2-backend/*, src/**, test/**, README_Backend.md
Write:        none (read-only)
After:        S2-T6
Constraints:  Do not edit source files; report any gaps directly.
Acceptance:
  - [ ] All R1–R14 rows checked off in Coverage check table below.
Report back:  use the report format below + completed Coverage check table
```

---

## Agent report format
```
Task:               <ID>
Parent:             <parent ID, or "none">
Status:             done | partial | blocked
Changed:            <files>
Verified:           R1 ✅ (<test name>) · R2 ✅
Not verified:       <or "none">
Deviations:         <or "none"; if any, also append to deviations.md>
Needs from others:  <contract changes, questions>
```

---

## Final coverage check (S2-T7, reviewer)
| Requirement | Tasks | Test | Passing |
|-------------|-------|------|---------|
| R1 | S2-T1 (S2-T1.1) | `Sprint2Auth` migration run/revert/run | ☐ |
| R2 | S2-T1 (S2-T1.2), S2-T6.1 | `auth.service.spec.ts` + `app.e2e-spec.ts` (`POST /auth/register`, 409 duplicate) | ☐ |
| R3 | S2-T1 (S2-T1.2), S2-T6.1 | `auth.service.spec.ts` + `app.e2e-spec.ts` (`POST /auth/login`, 401 invalid) | ☐ |
| R4 | S2-T1 (S2-T1.2), S2-T6.1 | `auth.service.spec.ts` + `app.e2e-spec.ts` (`POST /auth/logout`, `GET /auth/me` 401) | ☐ |
| R5 | S2-T1, S2-T2, S2-T6.2 | `app.e2e-spec.ts` (unauthenticated 401 & User A↔B 404 across all resources) | ☐ |
| R6 | S2-T2 (S2-T2.1) | `Sprint2Ownership` migration + legacy unowned row isolation test | ☐ |
| R7 | S2-T2 (S2-T2.2), S2-T6.2 | `app.e2e-spec.ts` (`GET /files` owner-scoped pagination) | ☐ |
| R8 | S2-T2 (S2-T2.3), S2-T6.2 | `app.e2e-spec.ts` (`GET /conversations`, auto-title, relogin recovery) | ☐ |
| R9 | S2-T3, S2-T6.1 | `signal-plot.validator.spec.ts` (valid/invalid continuous & discrete plots) | ☐ |
| R10 | S2-T3, S2-T6.2 | `app.e2e-spec.ts` (2-turn parameter-change continuity) | ☐ |
| R11 | S2-T1, S2-T3, S2-T6.2 | `http-exception.filter.spec.ts` + `app.e2e-spec.ts` (`401/404/409/429`) | ☐ |
| R12 | S2-T4, S2-T6.2 | `app.e2e-spec.ts` (`GET /files/:id/content` 200 PDF for owner, 404 for User B) | ☐ |
| R13 | S2-T5, S2-T6.1, S2-T6.2 | `feedback.service.spec.ts` + `app.e2e-spec.ts` (`POST /messages/:id/feedback`) | ☐ |
| R14 | S2-T6 (S2-T6.1, S2-T6.2) | `npm test`, `npm run test:e2e`, `npm run build`, `npm run lint` | ☐ |

- [ ] Every requirement has at least one passing test
- [ ] No task or subtask has an empty `Covers` column
- [ ] Every parent task has all subtasks `done` and a passing parent check
- [ ] No two parallel subtasks own the same file
- [ ] No file edited outside its task's `Owns`
- [ ] Deviations log reviewed; `design.md` updated where needed
