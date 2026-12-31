# Design: sprint-2-backend (AI Signals Tutor — Alpha Release)

**Status:** approved   **Contracts frozen:** yes

## Orchestrated Runtime Flows

### 1. Cookie-Based Auth & Ownership Guard Flow (`US-012`)
```
Client                      AuthController/Service        Postgres (users/sessions)
  │ POST /api/v1/auth/register { email, password }             │
  ├───────────────────────────────▶│                           │
  │                                ├─ normalize email          │
  │                                ├─ bcryptjs.hash(pw, 10)    │
  │                                ├─ INSERT users (unique) ──▶│ (23505 -> 409 EMAIL_ALREADY_EXISTS)
  │                                ├─ INSERT sessions (userId)▶│
  │◀── 201 { user } + Set-Cookie: sid (signed httpOnly) ───────┤
  │                                                            │
  │ POST /api/v1/auth/login { email, password } (10 req/min)   │
  ├───────────────────────────────▶├─ SELECT user by email ───▶│
  │                                ├─ bcryptjs.compare()       │ (mismatch -> 401 INVALID_CREDENTIALS)
  │                                ├─ INSERT sessions (userId)▶│
  │◀── 200 { user } + Set-Cookie: sid (signed httpOnly) ───────┤
  │                                                            │
  │ Protected API Request (with signed `sid` cookie)           │
  ├───────────────────────────────▶ AuthGuard                  │
  │                                ├─ verify signed cookie sid │
  │                                ├─ SELECT session WHERE     │
  │                                │  id=sid AND user_id!=NULL │
  │                                │  AND revoked_at IS NULL   │
  │                                │  AND expires_at > now() ─▶│ (miss -> 401 UNAUTHORIZED)
  │                                ├─ req.userId = session.userId
  │                                ├─ req.sessionId = session.id
  │                                ▼ Controller / Service (scoped by ownerUserId = req.userId)
  │                                                            │
  │ POST /api/v1/auth/logout                                   │
  ├───────────────────────────────▶├─ UPDATE sessions SET revoked_at = now()
  │◀── 204 + Clear-Cookie: sid ────┤
```

### 2. Personal Library, Conversation History & Secure PDF Streaming (`US-011`, `US-008`)
```
Authenticated User (req.userId)
  ├─ GET /api/v1/files?limit=20&offset=0
  │    └─ SELECT files WHERE owner_user_id = req.userId ORDER BY created_at DESC
  ├─ GET /api/v1/files/:fileId/content
  │    └─ SELECT file WHERE id=:fileId AND owner_user_id = req.userId (miss -> 404)
  │       └─ StorageService.read(storageKey) -> 200 application/pdf (inline)
  └─ GET /api/v1/conversations?limit=20&offset=0&fileId=
       └─ SELECT conversations JOIN files WHERE owner_user_id = req.userId
          ORDER BY updated_at DESC (title auto-set on first user message)
```

### 3. Signal Plot Validation & Parameter Follow-Up (`US-006`, `US-007`, `US-009`)
```
AiProvider.generateReply()
  │ returns Markdown + LaTeX + optional ```signal-plot {...}``` blocks
  ▼
SignalPlotValidator.sanitizeMarkdownPlots(content)
  ├─ Valid JSON (`kind`: continuous|discrete, `title`, >=2 finite {x,y}, integer x if discrete)
  │    └─ Normalize & keep ```signal-plot ...``` block intact
  └─ Invalid JSON or schema violation
       └─ Strip broken fence and append transparent Persian notice so UI never crashes
```

### 4. Per-Message Feedback (`US-010`)
```
POST /api/v1/messages/:id/feedback { rating, errorCategory?, comment? }
  ├─ Load message JOIN conversation WHERE message.id = :id AND conversation.owner_user_id = req.userId
  │    ├─ not found -> 404 MESSAGE_NOT_FOUND
  │    └─ role !== 'assistant' -> 400 VALIDATION_ERROR
  └─ Upsert message_feedback (unique on user_id, message_id) -> 201 { feedbackId, ... }
```

## Components
| Component | Responsibility | Covers |
|-----------|----------------|--------|
| `DatabaseModule` Sprint 2 Migrations & Entities (`src/database/`) | `UserEntity`, `MessageFeedbackEntity`, `SessionEntity` (`userId`, `revokedAt`), `FileEntity` & `ConversationEntity` (`ownerUserId`, `title`), incremental TypeORM migrations (`synchronize: false`) | R1, R6, R13 |
| `AuthModule` (`src/auth/`) | `PasswordService` (`bcryptjs`), `AuthService` (register, login, logout, me), `AuthController`, global `AuthGuard`, `@Public()` and `@CurrentUser()` decorators | R2, R3, R4, R5, R11 |
| `SessionsModule` (`src/sessions/`) | Updated `SessionsService` (authenticated session creation, validation with `revoked_at IS NULL`, revocation) and `SessionThrottlerGuard` (`userId ?? sessionId ?? ip`) | R1, R3, R4, R5, R11 |
| `FilesModule` (`src/files/`) | Owner-scoped `POST /files`, `GET /files` (paginated library), `GET /files/:fileId`, `GET /files/:fileId/content` (secure inline PDF), `POST /files/:fileId/retry` | R5, R6, R7, R12 |
| `ConversationsModule` (`src/conversations/`) | Owner-scoped `POST /conversations`, `GET /conversations` (paginated history with `title`), `GET /conversations/:id`, `POST/GET /conversations/:id/messages`, auto-title derivation, `SignalPlotValidator` post-processing | R5, R6, R8, R9, R10, R11 |
| `FeedbackModule` (`src/feedback/`) | `POST /api/v1/messages/:id/feedback` with strict assistant-message ownership validation and upsert | R13 |
| `Verification & Docs` (`*.spec.ts`, `test/`, `README_Backend.md`) | Unit tests (`AuthService`, `SignalPlotValidator`, `FeedbackService`), E2E A↔B isolation & auth suite, updated API docs | R14 |

## Contracts (frozen once approved)

### API
All endpoints use global prefix `/api/v1`. Routes marked **Auth** require a valid signed `sid` cookie backed by a non-revoked, non-expired authenticated session (`401 UNAUTHORIZED` otherwise).

| Method | Path | Access | Success | Errors |
|--------|------|--------|---------|--------|
| `POST` | `/api/v1/auth/register` | Public | `201 { user: { id, email, createdAt } }` + `sid` cookie | `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_EXISTS`, `429 RATE_LIMITED` |
| `POST` | `/api/v1/auth/login` | Public | `200 { user: { id, email, createdAt } }` + `sid` cookie | `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `429 RATE_LIMITED` |
| `POST` | `/api/v1/auth/logout` | Auth | `204 No Content` (clears `sid` cookie) | `401 UNAUTHORIZED` |
| `GET` | `/api/v1/auth/me` | Auth | `200 { user: { id, email, createdAt } }` | `401 UNAUTHORIZED` |
| `GET` | `/api/v1/files` | Auth | `200 { items[], total, limit, offset }` | `400 VALIDATION_ERROR`, `401 UNAUTHORIZED` |
| `POST` | `/api/v1/files` | Auth | `202 { fileId, fileName, status }` | `400 INVALID_FILE`, `401`, `413 FILE_TOO_LARGE`, `429` |
| `GET` | `/api/v1/files/:fileId` | Auth (Owner) | `200 { fileId, fileName, status, errorMessage, sizeBytes, createdAt }` | `400`, `401`, `404 FILE_NOT_FOUND` |
| `GET` | `/api/v1/files/:fileId/content` | Auth (Owner) | `200` (`application/pdf`, `inline`) | `400`, `401`, `404 FILE_NOT_FOUND` |
| `POST` | `/api/v1/files/:fileId/retry` | Auth (Owner) | `202 { fileId, fileName, status: 'processing' }` | `400`, `401`, `404`, `409 FILE_NOT_READY` |
| `GET` | `/api/v1/conversations` | Auth | `200 { items[], total, limit, offset }` | `400`, `401` |
| `POST` | `/api/v1/conversations` | Auth (Owner) | `201 { conversationId, fileId, title }` | `400`, `401`, `404 FILE_NOT_FOUND`, `409 FILE_NOT_READY \| FILE_PROVIDER_MISMATCH` |
| `GET` | `/api/v1/conversations/:id` | Auth (Owner) | `200 { conversationId, fileId, fileName, title, createdAt, updatedAt }` | `400`, `401`, `404 CONVERSATION_NOT_FOUND` |
| `POST` | `/api/v1/conversations/:id/messages` | Auth (Owner) | `201 { conversationId, userMessageId, assistantMessage }` | `400`, `401`, `404`, `409`, `429`, `502`, `504` |
| `GET` | `/api/v1/conversations/:id/messages` | Auth (Owner) | `200 { messages[], nextCursor }` | `400`, `401`, `404` |
| `POST` | `/api/v1/messages/:id/feedback` | Auth (Owner) | `201 { id, messageId, rating, errorCategory, comment, createdAt }` | `400 VALIDATION_ERROR`, `401`, `404 MESSAGE_NOT_FOUND` |

#### New Error Codes Added in Sprint 2
| Code | HTTP Status | Trigger |
|------|-------------|---------|
| `UNAUTHORIZED` | `401` | Missing, tampered, expired, revoked, or unauthenticated `sid` cookie |
| `INVALID_CREDENTIALS` | `401` | Wrong email or password on login |
| `EMAIL_ALREADY_EXISTS` | `409` | Email already registered on `POST /auth/register` |
| `MESSAGE_NOT_FOUND` | `404` | Message does not exist or belongs to another user's conversation |

### Data model (Incremental Migrations on Sprint 1 Schema)
1. **New table `users`**
   - `id` `uuid` PK
   - `email_normalized` `varchar(255)` NOT NULL UNIQUE
   - `password_hash` `varchar(255)` NOT NULL
   - `created_at` `timestamptz` NOT NULL DEFAULT now()
   - `updated_at` `timestamptz` NOT NULL DEFAULT now()
2. **Alter `sessions`**
   - `user_id` `uuid` NULL FK → `users(id)` ON DELETE CASCADE (indexed)
   - `revoked_at` `timestamptz` NULL
3. **Alter `files`**
   - `owner_user_id` `uuid` NULL FK → `users(id)` ON DELETE CASCADE (indexed)
4. **Alter `conversations`**
   - `owner_user_id` `uuid` NULL FK → `users(id)` ON DELETE CASCADE (indexed)
   - `title` `varchar(255)` NULL
5. **New table `message_feedback`**
   - `id` `uuid` PK
   - `user_id` `uuid` NOT NULL FK → `users(id)` ON DELETE CASCADE
   - `message_id` `uuid` NOT NULL FK → `messages(id)` ON DELETE CASCADE
   - `rating` `enum('helpful', 'unhelpful')` NOT NULL
   - `error_category` `enum('math_error', 'source_error', 'method_error', 'format_error', 'plot_error', 'other')` NULL
   - `comment` `text` NULL
   - `created_at` `timestamptz` NOT NULL DEFAULT now()
   - Unique index on `(user_id, message_id)`

### Interfaces
```ts
// src/types/express.d.ts (extended)
declare module 'express-serve-static-core' {
  interface Request {
    sessionId?: string;
    userId?: string;
    requestId?: string;
  }
}

// src/conversations/signal-plot.validator.ts
export interface SignalPlotSample {
  x: number;
  y: number;
}
export interface SignalPlotSpec {
  kind: 'continuous' | 'discrete';
  title: string;
  samples: SignalPlotSample[];
}
export interface SanitizePlotResult {
  content: string;
  validPlotCount: number;
  invalidPlotCount: number;
}
```

## Decisions
- **Cookie-Based Stateful Sessions (`sid`) Upgraded for Auth (`US-012`):** Reuses the existing signed `httpOnly` cookie and `sessions` table instead of JWT + Refresh Token rotation; enables instant server-side logout (`revoked_at`) and seamless migration from Sprint 1.
- **`bcryptjs` for Password Hashing:** Pure-JS bcrypt implementation (cost 10) avoiding native C++ build fragility on macOS/Docker while meeting OWASP password storage standards.
- **Legacy Sprint 1 Anonymous Data Policy (`S2-BE-06`):** `owner_user_id` is added as nullable so existing Sprint 1 rows migrate without data loss, while every authenticated query filters strictly by `owner_user_id = req.userId` so unowned legacy records are never exposed to any user.
- **`signal-plot` JSON with Server Validation over Image `Assets` (`US-006`):** Because GapGPT does not support OpenAI `code_interpreter` image outputs and the frontend already renders ` ```signal-plot ` JSON blocks natively, Sprint 2 validates and normalizes `signal-plot` blocks server-side; `Assets` (`GET /api/v1/assets/:id`) is deferred until needed.
- **User Story by User Story Delivery:** Implemented and committed sequentially by User Story (`US-012` → `US-011` → `US-006/007/009` → `US-008` → `US-010` + `S2-BE-15`) on local branch `backend-sprint2`.

## Risks
- **Breaking Sprint 1 E2E Tests After Enabling `AuthGuard`:** Mitigated by updating `test/app.e2e-spec.ts` in Story 1 (`US-012`) to register/login users first and verifying unauthenticated calls return `401`.
- **Login Brute-Force Attacks:** Mitigated with strict per-IP/session `@Throttle` (10 req/min) on `POST /auth/login` and uniform `401 INVALID_CREDENTIALS` responses.
- **Malformed `signal-plot` JSON from LLM:** Mitigated by `SignalPlotValidator` parsing every ` ```signal-plot ` fence before persistence and replacing malformed blocks with a safe Persian warning note.
- **PDF Streaming Path Traversal or Cross-User Leak (`US-008`):** Mitigated by `LocalStorageService` path confinement and mandatory `{ id: fileId, ownerUserId: userId }` lookup before reading bytes.
