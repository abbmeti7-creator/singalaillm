# Tasks: sprint-1-backend (AI Signals Tutor)

## Task board
| ID | Title | Agent | Owns | After | Covers | Status |
|----|-------|-------|------|-------|--------|--------|
| T1 | Scaffold NestJS 11, deps, Docker Compose, env config | implementer | `package.json, package-lock.json, tsconfig.json, tsconfig.build.json, nest-cli.json, eslint.config.mjs, .prettierrc, .gitignore, .env.example, .env, docker-compose.yml, src/config/env.validation.ts, src/config/configuration.ts` | – | R1, R15 | done |
| T2 | Database layer & initial migration | (parent: no agent) | `src/database/database.module.ts, src/database/data-source.ts, src/database/entities/session.entity.ts, src/database/entities/file.entity.ts, src/database/entities/conversation.entity.ts, src/database/entities/message.entity.ts, src/database/migrations/*-Init.ts` | T1 | R2 | done |
| T2.1 | TypeORM entities, `DatabaseModule`, and CLI `data-source.ts` | implementer | `src/database/database.module.ts, src/database/data-source.ts, src/database/entities/session.entity.ts, src/database/entities/file.entity.ts, src/database/entities/conversation.entity.ts, src/database/entities/message.entity.ts` | T1 | R2 | done |
| T2.2 | Generate and verify `Init` migration on fresh PostgreSQL | implementer | `src/database/migrations/*-Init.ts` | T2.1 | R2 | done |
| T3 | Common error envelope, exception filter, request-id middleware, decorators | implementer | `src/types/express.d.ts, src/common/errors/error-codes.enum.ts, src/common/errors/app.error.ts, src/common/filters/http-exception.filter.ts, src/common/middleware/request-id.middleware.ts, src/common/decorators/current-session.decorator.ts, src/common/dto/error-response.dto.ts` | T1 | R4 | done |
| T4 | Storage & AI Provider abstractions | (parent: no agent) | `src/storage/storage.interface.ts, src/storage/local-storage.service.ts, src/storage/storage.module.ts, src/ai/ai-provider.interface.ts, src/ai/prompts/tutor.prompt.ts, src/ai/providers/openai.provider.ts, src/ai/providers/mock-ai.provider.ts, src/ai/ai.module.ts` | T1, T3 | R7, R11, R12 | done |
| T4.1 | `StorageService` interface and `LocalStorageService` | implementer | `src/storage/storage.interface.ts, src/storage/local-storage.service.ts, src/storage/storage.module.ts` | T1 | R7 | done |
| T4.2 | `AiProvider`, `tutor-v1` prompt, `OpenAiProvider`, `MockAiProvider`, `AiModule` | implementer | `src/ai/ai-provider.interface.ts, src/ai/prompts/tutor.prompt.ts, src/ai/providers/openai.provider.ts, src/ai/providers/mock-ai.provider.ts, src/ai/ai.module.ts` | T1, T3 | R11, R12 | done |
| T5 | Anonymous `SessionsModule`, signed cookie middleware, and `SessionThrottlerGuard` | implementer | `src/sessions/sessions.module.ts, src/sessions/sessions.service.ts, src/sessions/session.middleware.ts, src/sessions/session-throttler.guard.ts` | T2.1, T3 | R3, R5 | done |
| T6 | `HealthModule` (DB + Redis health check) | implementer | `src/health/health.module.ts, src/health/health.controller.ts` | T2.1 | R1 | done |
| T7 | Core Domain Modules — Files & Conversations | (parent: no agent) | `src/files/files.module.ts, src/files/files.controller.ts, src/files/files.service.ts, src/files/pdf.validator.ts, src/files/file-processing.processor.ts, src/files/dto/upload-file-response.dto.ts, src/files/dto/file-status-response.dto.ts, src/conversations/conversations.module.ts, src/conversations/conversations.controller.ts, src/conversations/conversations.service.ts, src/conversations/dto/create-conversation.dto.ts, src/conversations/dto/conversation-response.dto.ts, src/conversations/dto/send-message.dto.ts, src/conversations/dto/send-message-response.dto.ts, src/conversations/dto/list-messages-query.dto.ts, src/conversations/dto/list-messages-response.dto.ts` | T2.2, T3, T4, T5 | R6, R7, R8, R9, R10, R11, R13, R14 | in-progress |
| T7.1 | `FilesModule` (upload, `PdfValidator`, status, retry, BullMQ worker) | implementer | `src/files/files.module.ts, src/files/files.controller.ts, src/files/files.service.ts, src/files/pdf.validator.ts, src/files/file-processing.processor.ts, src/files/dto/upload-file-response.dto.ts, src/files/dto/file-status-response.dto.ts` | T2.2, T3, T4.1, T4.2, T5 | R6, R7, R8, R9 | done |
| T7.2 | `ConversationsModule` (create/get, send message with idempotency & history, list messages) | implementer | `src/conversations/conversations.module.ts, src/conversations/conversations.controller.ts, src/conversations/conversations.service.ts, src/conversations/dto/create-conversation.dto.ts, src/conversations/dto/conversation-response.dto.ts, src/conversations/dto/send-message.dto.ts, src/conversations/dto/send-message-response.dto.ts, src/conversations/dto/list-messages-query.dto.ts, src/conversations/dto/list-messages-response.dto.ts` | T2.2, T3, T4.2, T5 | R10, R11, R13, R14 | in-progress |
| T8 | Wire `AppModule`, `main.ts` bootstrap/Swagger, and update `README_Backend.md` | implementer | `src/app.module.ts, src/main.ts, README_Backend.md` | T5, T6, T7 | R1, R3, R4, R5, R15 | in-progress |
| T9 | Automated verification — Unit & E2E suites | (parent: no agent) | `src/files/pdf.validator.spec.ts, src/common/filters/http-exception.filter.spec.ts, src/conversations/conversations.service.spec.ts, test/jest-e2e.json, test/app.e2e-spec.ts` | T8 | R1–R15 | in-progress |
| T9.1 | Unit tests (`PdfValidator`, `HttpExceptionFilter`, `ConversationsService` idempotency) | tester | `src/files/pdf.validator.spec.ts, src/common/filters/http-exception.filter.spec.ts, src/conversations/conversations.service.spec.ts` | T7.1, T7.2 | R4, R6, R13, R15 | in-progress |
| T9.2 | E2E tests (`test/app.e2e-spec.ts`) with real Postgres + Redis (`AI_PROVIDER=mock`) & smoke test | tester | `test/jest-e2e.json, test/app.e2e-spec.ts` | T8 | R1–R15 | in-progress |
| T10 | Final coverage check, security audit, and spec/deviations review | reviewer | none (read-only) | T9 | R1–R15 | todo |

Status values: `todo` | `in-progress` | `blocked` | `review` | `done`

### Subtask rules
- **IDs:** `T<n>.<m>` for subtasks, `T<n>.<m>.<k>` for sub-subtasks (avoid going deeper).
- **Parent row** is a summary: it has no agent, and its `Owns` is the union of its subtasks' files.
- **Parent status is derived:** `todo` if all subtasks are todo, `in-progress` if any is started, `done` only when every subtask is `done` and the parent's own acceptance check passes.
- **Subtask `Owns` must be a subset of the parent's scope,** and no two subtasks that run in parallel may own the same file.
- **`After` can point at sibling subtasks** (`T2.2` after `T2.1`) or at another task's subtasks.
- **Each subtask has its own `Covers`,** and the parent's `Covers` is the union of its subtasks'.
- **Split a task into subtasks when** it touches more than ~5 files, mixes layers (backend + frontend), or has parts that can run in parallel. Do not split just to make the plan look detailed.

## Execution waves
- Wave 1: `T1`
- Wave 2: `T2.1` | `T3` | `T4.1` (parallel, disjoint `Owns`)
- Wave 3: `T2.2` | `T4.2` | `T5` | `T6` (parallel, disjoint `Owns`)
- Wave 4: `T7.1` | `T7.2` (parallel, disjoint `Owns`)
- Wave 5: `T8`
- Wave 6: `T9.1` | `T9.2` (parallel, disjoint `Owns`)
- Wave 7: `T10`

### Wave Orchestration Flow
```
Wave 1:  [ T1: Scaffold, Compose & Env Config ]
            │
            ├───────────────────┬───────────────────┐
            ▼                   ▼                   ▼
Wave 2:  [ T2.1: Entities ]  [ T3: Common ]      [ T4.1: Storage ]
            │                   │                   │
            ├──────────┬────────┼──────────┐        │
            ▼          ▼        ▼          ▼        │
Wave 3:  [ T2.2 ]   [ T5 ]   [ T6 ]     [ T4.2: AI Providers ]
            │          │        │          │
            ├──────────┴────────┼──────────┤
            ▼                   │          ▼
Wave 4:  [ T7.1: FilesModule ]  │  [ T7.2: ConversationsModule ]
            │                   │          │
            └───────────────────┼──────────┘
                                ▼
Wave 5:              [ T8: AppModule, main.ts & Docs ]
                                │
                      ┌─────────┴─────────┐
                      ▼                   ▼
Wave 6:        [ T9.1: Unit ]      [ T9.2: E2E & Smoke ]
                      │                   │
                      └─────────┬─────────┘
                                ▼
Wave 7:              [ T10: Final Reviewer Audit ]
```

---

## Work orders

### T1: Scaffold NestJS 11, deps, Docker Compose, env config
```
Goal:         NestJS 11 TypeScript project initialized in Backend/, runtime/dev dependencies installed, Joi env validation + configuration module created, .env.example & .env (AI_PROVIDER=mock) ready, and docker-compose.yml configured for Postgres 16 and Redis 7.
Read:         requirements.md (R1, R15), design.md (§Contracts/Environment Variables, §Decisions)
Write:        package.json, package-lock.json, tsconfig.json, tsconfig.build.json, nest-cli.json, eslint.config.mjs, .prettierrc, .gitignore, .env.example, .env, docker-compose.yml, src/config/env.validation.ts, src/config/configuration.ts
After:        –
Constraints:  Do NOT run git init, commit, or push. Do NOT alter existing README_Backend.md, spec-driven-agent-playbook-template.md, .kilo/, or the PDF. Package name must be `signals-backend`. Add migration scripts (`migration:generate`, `migration:run`, `migration:revert`) to package.json. If host ports 5432 or 6379 are busy, adjust both docker-compose.yml and .env consistently.
Acceptance:
  - [ ] R1: Invalid env vars fail fast via Joi on startup; `OPENAI_API_KEY` and `OPENAI_MODEL` required iff `AI_PROVIDER=openai`.
  - [ ] R15: `docker compose up -d` starts Postgres 16 and Redis 7 cleanly; `npx tsc --noEmit` succeeds.
Report back:  use the report format below
```

### T2: Database layer & initial migration
```
Goal:         Complete TypeORM 0.3 database integration (`synchronize: false`) with all 4 Sprint 1 entities and verified `Init` migration on PostgreSQL.
Subtasks:     T2.1, T2.2
Parent check: `npm run migration:run` executes `Init` cleanly against a fresh Postgres DB and creates all tables, FKs, `seq` increment sequence, and indexes.
Acceptance:
  - [ ] R2 holds end to end (`synchronize: false`, exact schema + partial unique index + `(conversation_id, seq)` index).
  - [ ] all subtasks report `done`
```

#### T2.1: TypeORM entities, `DatabaseModule`, and CLI `data-source.ts`
```
Parent:       T2
Goal:         TypeORM `DatabaseModule`, CLI `data-source.ts`, and entities (`sessions`, `files`, `conversations`, `messages`) matching design.md §Data model.
Read:         requirements.md (R2), design.md (§Data model)
Write:        src/database/database.module.ts, src/database/data-source.ts, src/database/entities/session.entity.ts, src/database/entities/file.entity.ts, src/database/entities/conversation.entity.ts, src/database/entities/message.entity.ts
After:        T1
Constraints:  Never set `synchronize: true`. Use snake_case column names and `timestamptz`. Include `@Generated('increment')` on `messages.seq`, partial unique index on `(conversation_id, client_message_id) WHERE client_message_id IS NOT NULL AND role = 'user'`, and composite index on `(conversation_id, seq)`.
Acceptance:
  - [ ] R2: Entities and `data-source.ts` compile cleanly with `npx tsc --noEmit`.
Report back:  use the report format below
```

#### T2.2: Generate and verify `Init` migration on fresh PostgreSQL
```
Parent:       T2
Goal:         Generated TypeORM `Init` migration verified against a fresh PostgreSQL container.
Read:         requirements.md (R2), design.md (§Data model), src/database/data-source.ts, src/database/entities/*.ts
Write:        src/database/migrations/*-Init.ts
After:        T2.1
Constraints:  Inspect the generated SQL to guarantee `seq` creates a sequence/serial and the partial unique index predicate is preserved. Do not alter entities directly; log in deviations.md if an entity tweak is needed.
Acceptance:
  - [ ] R2: `npm run migration:run` and `npm run migration:revert` then `npm run migration:run` succeed against an empty database.
Report back:  use the report format below
```

### T3: Common error envelope, exception filter, request-id middleware, decorators
```
Goal:         Unified error handling (`AppError`, `ErrorCode`, `HttpExceptionFilter`), `RequestIdMiddleware`, Express `Request` type augmentation, and `@CurrentSession()` decorator.
Read:         requirements.md (R4), design.md (§Components, §Contracts/API/Error Envelope & Registry)
Write:        src/types/express.d.ts, src/common/errors/error-codes.enum.ts, src/common/errors/app.error.ts, src/common/filters/http-exception.filter.ts, src/common/middleware/request-id.middleware.ts, src/common/decorators/current-session.decorator.ts, src/common/dto/error-response.dto.ts
After:        T1
Constraints:  Always emit `{ "error": { "code", "message", "requestId" } }` with Persian user-facing messages. Map multer `LIMIT_FILE_SIZE` / `PayloadTooLargeException` -> `FILE_TOO_LARGE` (message includes configured `MAX_FILE_SIZE_MB`), `ThrottlerException` -> `RATE_LIMITED`, and validation errors -> `VALIDATION_ERROR`. Never log secrets or file buffers.
Acceptance:
  - [ ] R4: `RequestIdMiddleware` echoes `X-Request-Id` and `HttpExceptionFilter` maps all error codes accurately.
  - [ ] `npx tsc --noEmit` passes.
Report back:  use the report format below
```

### T4: Storage & AI Provider abstractions
```
Goal:         Pluggable `StorageService` (local disk) and `AiProvider` (`OpenAiProvider` + `MockAiProvider` + `tutor-v1` prompt) ready for domain modules.
Subtasks:     T4.1, T4.2
Parent check: Both `STORAGE_SERVICE` and `AI_PROVIDER` DI tokens resolve cleanly; `AI_PROVIDER=mock` and `AI_PROVIDER=openai` selection works via env config without hardcoding API key or model.
Acceptance:
  - [ ] R7, R11, R12 contracts satisfied.
  - [ ] all subtasks report `done`
```

#### T4.1: `StorageService` interface and `LocalStorageService`
```
Parent:       T4
Goal:         `StorageService` interface + DI token and `LocalStorageService` reading `STORAGE_LOCAL_DIR` from config.
Read:         requirements.md (R7), design.md (§Interfaces)
Write:        src/storage/storage.interface.ts, src/storage/local-storage.service.ts, src/storage/storage.module.ts
After:        T1
Constraints:  Ensure storage directory is created if missing and keys cannot traverse outside `STORAGE_LOCAL_DIR`.
Acceptance:
  - [ ] R7: `save`, `read`, `delete` work cleanly for UUID `.pdf` keys; `npx tsc --noEmit` passes.
Report back:  use the report format below
```

#### T4.2: `AiProvider`, `tutor-v1` prompt, `OpenAiProvider`, `MockAiProvider`, `AiModule`
```
Parent:       T4
Goal:         `AiProvider` abstraction, `tutor-v1` Persian system prompt, `OpenAiProvider` (Files + VectorStores + Responses API), `MockAiProvider`, and `AiModule`.
Read:         requirements.md (R11, R12), design.md (§Interfaces, §Decisions), src/common/errors/*
Write:        src/ai/ai-provider.interface.ts, src/ai/prompts/tutor.prompt.ts, src/ai/providers/openai.provider.ts, src/ai/providers/mock-ai.provider.ts, src/ai/ai.module.ts
After:        T1, T3
Constraints:  Model MUST come strictly from env `OPENAI_MODEL`. Never hardcode keys. `Citation.page` must always be `null`. Truncate quotes to <= 300 chars and deduplicate by `file_id`. Map SDK timeout/connection errors -> `AI_TIMEOUT` (504), other API errors -> `AI_PROVIDER_ERROR` (502). `MockAiProvider` must echo question and history count in Persian. `tutor-v1` prompt must cover all 10 behavioral rules from R11. Do NOT call real OpenAI API in tests.
Acceptance:
  - [ ] R11, R12: Both providers implement `AiProvider`; `npx tsc --noEmit` passes.
Report back:  use the report format below
```

### T5: Anonymous `SessionsModule`, signed cookie middleware, and `SessionThrottlerGuard`
```
Goal:         Session lifecycle (`sid` signed httpOnly cookie backed by `sessions` table) and session-scoped `ThrottlerGuard`.
Read:         requirements.md (R3, R5), design.md (§Orchestrated Runtime Flows #1), src/database/entities/session.entity.ts, src/types/express.d.ts
Write:        src/sessions/sessions.module.ts, src/sessions/sessions.service.ts, src/sessions/session.middleware.ts, src/sessions/session-throttler.guard.ts
After:        T2.1, T3
Constraints:  Middleware skips `/api/v1/health`. Cookie must be `httpOnly: true`, `signed: true`, `sameSite: 'lax'`, `secure` from `COOKIE_SECURE`, `maxAge` from `SESSION_TTL_DAYS`. `SessionThrottlerGuard.getTracker` returns `req.sessionId ?? req.ip`.
Acceptance:
  - [ ] R3, R5: Valid/expired/missing cookie handling and per-session tracking compile cleanly.
Report back:  use the report format below
```

### T6: `HealthModule` (DB + Redis health check)
```
Goal:         `GET /api/v1/health` returning `{ status: 'ok', db: 'up'|'down', redis: 'up'|'down' }`.
Read:         requirements.md (R1), design.md (§Contracts/API), src/database/database.module.ts
Write:        src/health/health.module.ts, src/health/health.controller.ts
After:        T2.1
Constraints:  Use DataSource `SELECT 1` for DB check and BullMQ queue Redis client `ping` for Redis check.
Acceptance:
  - [ ] R1: Health endpoint compiles and handles up/down states cleanly.
Report back:  use the report format below
```

### T7: Core Domain Modules — Files & Conversations
```
Goal:         Full domain implementation for PDF upload/processing/retry (`FilesModule`) and grounded chat/idempotency/history (`ConversationsModule`).
Subtasks:     T7.1, T7.2
Parent check: `FilesModule` and `ConversationsModule` integrate cleanly via `files` + `conversations` + `messages` entities and `AI_PROVIDER` without circular dependencies.
Acceptance:
  - [ ] R6–R11, R13, R14 contracts satisfied end to end.
  - [ ] all subtasks report `done`
```

#### T7.1: `FilesModule` (upload, `PdfValidator`, status, retry, BullMQ worker)
```
Parent:       T7
Goal:         `POST /files` (202), `GET /files/:fileId` (200/404), `POST /files/:fileId/retry` (202/409/404), `PdfValidator`, and `FileProcessingProcessor` (BullMQ 3 attempts + exponential backoff).
Read:         requirements.md (R6, R7, R8, R9), design.md (§Flows #2, §Contracts/API), src/storage/storage.interface.ts, src/ai/ai-provider.interface.ts, src/common/*
Write:        src/files/files.module.ts, src/files/files.controller.ts, src/files/files.service.ts, src/files/pdf.validator.ts, src/files/file-processing.processor.ts, src/files/dto/upload-file-response.dto.ts, src/files/dto/file-status-response.dto.ts
After:        T2.2, T3, T4.1, T4.2, T5
Constraints:  Use `MulterModule.registerAsync` memoryStorage with limit from `MAX_FILE_SIZE_MB`. Validate real content (`%PDF-`, `%%EOF` in last 1024 bytes, non-empty, MIME `application/pdf` or `application/octet-stream`). Scope all lookups by `sessionId` (return 404 on mismatch). On final BullMQ failure set `status='failed'` with Persian `error_message`. Include Swagger decorators on DTOs/controller.
Acceptance:
  - [ ] R6–R9: Upload, status, retry, and worker logic compile with `npx tsc --noEmit`.
Report back:  use the report format below
```

#### T7.2: `ConversationsModule` (create/get, send message with idempotency & history, list messages)
```
Parent:       T7
Goal:         `POST /conversations`, `GET /conversations/:id`, `POST /conversations/:id/messages`, `GET /conversations/:id/messages` with transactional inserts, `clientMessageId` idempotency, PG `23505` race recovery, and `AI_HISTORY_LIMIT` context window.
Read:         requirements.md (R10, R11, R13, R14), design.md (§Flows #3 & #4, §Contracts/API), src/ai/ai-provider.interface.ts, src/common/*
Write:        src/conversations/conversations.module.ts, src/conversations/conversations.controller.ts, src/conversations/conversations.service.ts, src/conversations/dto/create-conversation.dto.ts, src/conversations/dto/conversation-response.dto.ts, src/conversations/dto/send-message.dto.ts, src/conversations/dto/send-message-response.dto.ts, src/conversations/dto/list-messages-query.dto.ts, src/conversations/dto/list-messages-response.dto.ts
After:        T2.2, T3, T4.2, T5
Constraints:  Use `@Throttle` with `MESSAGE_THROTTLE_LIMIT` on `POST /conversations/:id/messages`. Enforce session ownership (`404`) and ready file (`409 FILE_NOT_READY`). Include Swagger decorators on all DTOs/endpoints. Follow exact JSON shape of §8.1.
Acceptance:
  - [ ] R10, R11, R13, R14: All endpoints, idempotency branches, and DTO validations compile cleanly.
Report back:  use the report format below
```

### T8: Wire `AppModule`, `main.ts` bootstrap/Swagger, and update `README_Backend.md`
```
Goal:         Root `AppModule` wiring (Config, Database, BullMQ, Throttler, Sessions, Health, Files, Conversations, Middleware), `main.ts` setup (`/api/v1`, helmet, cookieParser, CORS, ValidationPipe, Swagger `/api/docs`, shutdown hooks), and extended `README_Backend.md`.
Read:         requirements.md (R1, R3, R4, R5, R15), design.md (§Flows #1, §Decisions), README_Backend.md
Write:        src/app.module.ts, src/main.ts, README_Backend.md
After:        T5, T6, T7
Constraints:  Preserve existing content of `README_Backend.md` and extend it with setup, env table, scripts, endpoint list, `AI_PROVIDER=mock|openai` toggle, and the note that `Citation.page` is `null` by design. Do NOT create `.github/workflows/` CI files.
Acceptance:
  - [ ] R1, R3, R4, R5, R15: `npm run build` and `npm run lint` pass with zero errors.
  - [ ] `grep -r OPENAI_API_KEY src` shows it is only read via ConfigService/env validation.
Report back:  use the report format below
```

### T9: Automated verification — Unit & E2E suites
```
Goal:         Full automated test coverage (unit + real-DB/Redis E2E + manual smoke check) verifying Sprint 1 requirements R1–R15.
Subtasks:     T9.1, T9.2
Parent check: `npm test`, `npm run test:e2e`, `npm run build`, `npm run lint`, and live `/api/docs` + curl smoke test all pass.
Acceptance:
  - [ ] R15 and all requirements R1–R14 verified with passing test evidence.
  - [ ] all subtasks report `done`
```

#### T9.1: Unit tests (`PdfValidator`, `HttpExceptionFilter`, `ConversationsService` idempotency)
```
Parent:       T9
Goal:         Unit tests covering `PdfValidator` (valid, bad magic bytes, empty), `HttpExceptionFilter` envelope/mappings, and `ConversationsService` idempotency branches (`completed`, `pending`, `failed`, `23505` race).
Read:         requirements.md (R4, R6, R13, R15), src/files/pdf.validator.ts, src/common/filters/http-exception.filter.ts, src/conversations/conversations.service.ts
Write:        src/files/pdf.validator.spec.ts, src/common/filters/http-exception.filter.spec.ts, src/conversations/conversations.service.spec.ts
After:        T7.1, T7.2
Constraints:  Mock repositories and `AiProvider` in service tests; never disable or skip failing assertions.
Acceptance:
  - [ ] R4, R6, R13, R15: `npm test` passes all unit tests.
Report back:  use the report format below
```

#### T9.2: E2E tests (`test/app.e2e-spec.ts`) with real Postgres + Redis (`AI_PROVIDER=mock`) & smoke test
```
Parent:       T9
Goal:         End-to-end test suite against Docker Postgres & Redis (`AI_PROVIDER=mock`) covering all 11 plan scenarios plus live `start:dev` curl + `/api/docs` smoke verification.
Read:         requirements.md (R1–R15), design.md (§Contracts/API)
Write:        test/jest-e2e.json, test/app.e2e-spec.ts
After:        T8
Constraints:  Use inline minimal valid PDF buffer. Test upload 202, poll `ready`, create conversation, 2 messages (history echoed), resend `clientMessageId` (same assistantMessage id), ordered `GET` messages, missing/foreign session cookie -> 404, `.txt` -> 400 `INVALID_FILE`, non-ready/unknown file -> 404/409, oversize -> 413 (`MAX_FILE_SIZE_MB=1` override), and `/health` ok. Never call real OpenAI API.
Acceptance:
  - [ ] R1–R15: `npm run test:e2e` passes all cases and curl smoke check + `/api/docs` return expected HTTP responses.
Report back:  use the report format below
```

### T10: Final coverage check, security audit, and spec/deviations review
```
Goal:         Read-only verification of full requirement coverage (R1–R15), file ownership discipline, secret safety, and deviations reconciliation.
Read:         requirements.md, design.md, tasks.md, deviations.md, src/**, test/**, README_Backend.md
Write:        none (read-only)
After:        T9
Constraints:  Do not edit source files; report any gaps directly to orchestrator.
Acceptance:
  - [ ] Every requirement R1–R15 has at least one passing test in the Coverage check table below.
  - [ ] All subtasks in T2, T4, T7, T9 are `done` with passing parent checks.
  - [ ] `deviations.md` reviewed and reconciled.
Report back:  use the report format below + completed Coverage check table
```

---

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
Subtasks:           T2.1 ✅ · T2.2 ✅
Parent check:       pass | fail (<what failed>)
Verified:           R2 ✅
Status:             done only if all subtasks ✅ and parent check passes
```

---

## Final coverage check (T10, reviewer)
| Requirement | Tasks | Test | Passing |
|-------------|-------|------|---------|
| R1 | T1, T6, T8 | `app.e2e-spec.ts` (`/health`, `/api/docs`, env startup) | ☐ |
| R2 | T2 (T2.1, T2.2) | `migration:run` on fresh DB + `app.e2e-spec.ts` | ☐ |
| R3 | T5, T8 | `app.e2e-spec.ts` (session cookie issuance & foreign-session 404) | ☐ |
| R4 | T3, T8, T9.1 | `http-exception.filter.spec.ts` + `app.e2e-spec.ts` (`X-Request-Id` & error envelope) | ☐ |
| R5 | T5, T8 | `app.e2e-spec.ts` (ValidationPipe & throttler) | ☐ |
| R6 | T7.1, T9.1 | `pdf.validator.spec.ts` + `app.e2e-spec.ts` (`INVALID_FILE`, `FILE_TOO_LARGE` 413) | ☐ |
| R7 | T4.1, T7.1 | `app.e2e-spec.ts` (`POST /files` 202 + BullMQ job) | ☐ |
| R8 | T7.1 | `app.e2e-spec.ts` (poll `GET /files/:id` until `ready`) | ☐ |
| R9 | T7.1 | `app.e2e-spec.ts` (`POST /files/:id/retry` 409/202) | ☐ |
| R10 | T7.2 | `app.e2e-spec.ts` (`POST /conversations` 201, 404, 409) | ☐ |
| R11 | T4.2, T7.2 | `app.e2e-spec.ts` (`POST /conversations/:id/messages` 201) | ☐ |
| R12 | T4.2 | `app.e2e-spec.ts` (`MockAiProvider` response shape & `page: null` contract) | ☐ |
| R13 | T7.2, T9.1 | `conversations.service.spec.ts` + `app.e2e-spec.ts` (`clientMessageId` idempotency) | ☐ |
| R14 | T7.2 | `app.e2e-spec.ts` (2-turn history echo + ordered `GET /messages`) | ☐ |
| R15 | T1, T8, T9 (T9.1, T9.2) | `npm test`, `npm run test:e2e`, `npm run build`, `npm run lint` | ☐ |

- [ ] Every requirement has at least one passing test
- [ ] No task or subtask has an empty `Covers` column
- [ ] Every parent task has all subtasks `done` and a passing parent check
- [ ] No two parallel subtasks own the same file
- [ ] No file edited outside its task's `Owns`
- [ ] Deviations log reviewed; `design.md` updated where needed
