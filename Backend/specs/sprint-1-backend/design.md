# Design: sprint-1-backend (AI Signals Tutor)

**Status:** approved   **Contracts frozen:** yes

## Orchestrated Runtime Flows

### 1. Request Lifecycle & Session Guard Pipeline
```
HTTP Request
  │
  ▼
RequestIdMiddleware (read X-Request-Id or generate UUID v4; echo on response)
  │
  ▼
Helmet → CORS (CORS_ORIGIN, credentials: true) → cookieParser(SESSION_SECRET)
  │
  ▼
SessionMiddleware (all routes except /api/v1/health)
  ├─ valid signed cookie `sid` & non-expired DB session → req.sessionId = sid
  └─ missing / invalid / expired → create `sessions` row (expires_at = now + SESSION_TTL_DAYS)
                                   → set signed httpOnly cookie `sid` → req.sessionId = newId
  │
  ▼
SessionThrottlerGuard (global; tracker = req.sessionId ?? req.ip)
  ├─ default: THROTTLE_LIMIT (60/min)
  └─ POST /conversations/:id/messages: MESSAGE_THROTTLE_LIMIT (20/min)
  │
  ▼
ValidationPipe (whitelist, forbidNonWhitelisted, transform) → Controller → Service
  │ (any thrown error)
  ▼
HttpExceptionFilter → { "error": { "code", "message" (fa), "requestId" } }
```

### 2. PDF Upload & Async Processing Flow (US-001)
```
Client                      FilesController/Service       LocalStorage      Postgres         BullMQ (Redis)       FileProcessingProcessor     AiProvider
  │ POST /api/v1/files            │                            │               │                   │                         │                     │
  ├──────────────────────────────▶│                            │               │                   │                         │                     │
  │ (multer <= MAX_FILE_SIZE_MB)  ├─ PdfValidator              │               │                   │                         │                     │
  │                               │  (non-empty, %PDF-, %%EOF, │               │                   │                         │                     │
  │                               │   mime) -> 400 INVALID_FILE│               │                   │                         │                     │
  │                               ├─ save(uuid.pdf, buffer) ──▶│               │                   │                         │                     │
  │                               ├─ INSERT files (processing) ───────────────▶│                   │                         │                     │
  │                               ├─ enqueue { fileId } ──────────────────────────────────────────▶│                         │                     │
  │◀── 202 { fileId, fileName,    │                            │               │                   │                         │                     │
  │          status:'processing' }│                            │               │                   │                         │                     │
  │                               │                            │               │                   ├─ job (3 attempts, exp) ▶│                     │
  │                               │                            │               │                   │                         ├─ read buffer ◀──────┤ (storage)
  │                               │                            │               │                   │                         ├─ prepareSource() ──▶│
  │                               │                            │               │                   │                         │◀─ {fileId, vsId} ───┤
  │                               │                            │               │◀─ UPDATE ready ─────────────────────────────┤                     │
  │                               │                            │               │  (or failed on final attempt)               │                     │
  │ GET /api/v1/files/:fileId     │                            │               │                   │                         │                     │
  ├──────────────────────────────▶├─ SELECT (id, sessionId) ──────────────────▶│                   │                         │                     │
  │◀── 200 status (or 404) ───────┤                            │               │                   │                         │                     │
  │                               │                            │               │                   │                         │                     │
  │ POST /api/v1/files/:fileId/retry (if status === 'failed', else 409)        │                   │                         │                     │
  ├──────────────────────────────▶├─ RESET status='processing' ───────────────▶├─ enqueue ────────▶│                         │                     │
  │◀── 202 { fileId, ... } ───────┤                            │               │                   │                         │                     │
```

### 3. Chat, Problem Solving & Idempotency Flow (US-002, US-003, US-004, US-005)
```
Client                   ConversationsService                           Postgres                          AiProvider
  │ POST /api/v1/conversations/:id/messages                                 │                                  │
  ├──────────────────────────────────────▶│                                 │                                  │
  │                                       ├─ Load conv (id, sessionId) ────▶│ (not found -> 404)               │
  │                                       ├─ Check file.status === 'ready'  │ (not ready -> 409 FILE_NOT_READY)│
  │                                       ├─ Check clientMessageId (if set)─▶│                                 │
  │                                       │  ├─ child completed -> return stored 201                           │
  │                                       │  ├─ child pending   -> throw 409 MESSAGE_IN_PROGRESS               │
  │                                       │  └─ child failed    -> reset assistant to pending & regenerate     │
  │                                       ├─ Tx: insert user (completed) +  │                                  │
  │                                       │      assistant (pending) ──────▶│ (23505 race -> re-read & replay) │
  │                                       ├─ Query last AI_HISTORY_LIMIT    │                                  │
  │                                       │  completed msgs (seq < user.seq)│                                  │
  │                                       ├─ generateReply(vsId, history, userMessage) ───────────────────────▶│
  │                                       │                                 │    (OpenAI file_search +         │
  │                                       │                                 │     code_interpreter / Mock)     │
  │                                       │◀─ success { content, citations, model, responseId } ───────────────┤
  │                                       ├─ Update assistant (completed) & conv.provider_conversation_ref ───▶│
  │                                       │   (on error: update assistant='failed' + error_code; rethrow 502/504)
  │◀── 201 { conversationId, userMessageId, assistantMessage } ─────────────│                                  │
```

### 4. History Recovery Flow (US-005)
```
Client                   ConversationsService                           Postgres
  │ GET /api/v1/conversations/:id/messages?limit=50&afterSeq=...            │
  ├──────────────────────────────────────▶├─ Verify conv belongs to session▶│ (404 if missing/other session)
  │                                       ├─ Query messages WHERE conv_id   │
  │                                       │  AND seq > afterSeq ORDER BY seq│
  │                                       │  ASC LIMIT limit + 1 ──────────▶│
  │◀── 200 { messages[], nextCursor } ────┤                                 │
```

## Components
| Component | Responsibility | Covers |
|-----------|----------------|--------|
| `ConfigModule` (`src/config/`) | Joi schema validation at startup; typed config access; enforces `OPENAI_API_KEY` + `OPENAI_MODEL` when `AI_PROVIDER=openai` | R1 |
| `DatabaseModule` (`src/database/`) | `TypeOrmModule.forRootAsync` (`synchronize: false`), CLI `data-source.ts`, entities (`sessions`, `files`, `conversations`, `messages`), and `Init` migration | R2 |
| `CommonModule` (`src/common/`, `src/types/`) | `AppError`, `ErrorCode` enum, `HttpExceptionFilter` standard error envelope with Persian messages, `RequestIdMiddleware`, `@CurrentSession()`, `express.d.ts` | R4 |
| `SessionsModule` (`src/sessions/`) | Signed `httpOnly` `sid` cookie middleware (except `/api/v1/health`), DB-backed session TTL, `SessionThrottlerGuard` (`sessionId ?? ip`) | R3, R5 |
| `HealthModule` (`src/health/`) | `GET /api/v1/health` executing `SELECT 1` on Postgres and `ping` via BullMQ Redis client | R1 |
| `StorageModule` (`src/storage/`) | `StorageService` abstraction (`STORAGE_SERVICE` token) and `LocalStorageService` (`STORAGE_LOCAL_DIR`, UUID `.pdf` keys) | R7 |
| `AiModule` (`src/ai/`) | `AiProvider` abstraction (`AI_PROVIDER` token), `tutor-v1` Persian system prompt, `OpenAiProvider` (Files + VectorStores + Responses API + `file_search` + `code_interpreter`), `MockAiProvider` | R11, R12 |
| `FilesModule` (`src/files/`) | Multipart upload (`POST /files`), `PdfValidator`, storage + DB persistence, BullMQ `file-processing` producer & `FileProcessingProcessor`, status (`GET /files/:fileId`), retry (`POST /files/:fileId/retry`) | R6, R7, R8, R9 |
| `ConversationsModule` (`src/conversations/`) | Create/get conversation (`POST /conversations`, `GET /conversations/:id`), transactional message persistence + idempotency + AI reply (`POST /conversations/:id/messages`), cursor-paginated history (`GET /conversations/:id/messages`) | R10, R11, R13, R14 |
| `Verification & Docs` (`*.spec.ts`, `test/`, `README_Backend.md`) | Jest unit tests, Supertest E2E suite against Postgres + Redis (`AI_PROVIDER=mock`), build/lint/typecheck gates, and setup/API documentation | R15 |

## Contracts (frozen once approved)

### API
All endpoints (except Swagger at `/api/docs`) use global prefix `/api/v1`.

| Method | Path | Success | Errors |
|--------|------|---------|--------|
| `GET` | `/api/v1/health` | `200 { status: 'ok', db: 'up'\|'down', redis: 'up'\|'down' }` | `500 INTERNAL_ERROR` |
| `POST` | `/api/v1/files` | `202 { fileId, fileName, status: 'processing' }` | `400 INVALID_FILE`, `413 FILE_TOO_LARGE`, `429 RATE_LIMITED` |
| `GET` | `/api/v1/files/:fileId` | `200 { fileId, fileName, status, errorMessage, sizeBytes, createdAt }` | `400 VALIDATION_ERROR`, `404 FILE_NOT_FOUND`, `429 RATE_LIMITED` |
| `POST` | `/api/v1/files/:fileId/retry` | `202 { fileId, fileName, status: 'processing' }` | `400 VALIDATION_ERROR`, `404 FILE_NOT_FOUND`, `409 FILE_NOT_READY`, `429 RATE_LIMITED` |
| `POST` | `/api/v1/conversations` | `201 { conversationId, fileId }` | `400 VALIDATION_ERROR`, `404 FILE_NOT_FOUND`, `409 FILE_NOT_READY`, `429 RATE_LIMITED` |
| `GET` | `/api/v1/conversations/:id` | `200 { conversationId, fileId, fileName, createdAt }` | `400 VALIDATION_ERROR`, `404 CONVERSATION_NOT_FOUND`, `429 RATE_LIMITED` |
| `POST` | `/api/v1/conversations/:id/messages` | `201 { conversationId, userMessageId, assistantMessage }` | `400 VALIDATION_ERROR`, `404 CONVERSATION_NOT_FOUND`, `409 FILE_NOT_READY \| MESSAGE_IN_PROGRESS`, `429 RATE_LIMITED`, `502 AI_PROVIDER_ERROR`, `504 AI_TIMEOUT` |
| `GET` | `/api/v1/conversations/:id/messages` | `200 { messages: [...], nextCursor }` | `400 VALIDATION_ERROR`, `404 CONVERSATION_NOT_FOUND`, `429 RATE_LIMITED` |

#### Chat Request & Response Shapes (§8.1)
- **Request (`POST /api/v1/conversations/:id/messages`):**
  ```json
  {
    "content": "تفاوت کانولوشن گسسته و پیوسته چیست؟",
    "clientMessageId": "client_msg_789"
  }
  ```
  `content`: string, trimmed, length `1..4000` (required). `clientMessageId`: optional string, length `<= 100`.
- **Response (`201`):**
  ```json
  {
    "conversationId": "uuid",
    "userMessageId": "uuid",
    "assistantMessage": {
      "id": "uuid",
      "role": "assistant",
      "status": "completed",
      "content": "...",
      "citations": [
        { "fileId": "uuid-or-provider-id", "fileName": "book.pdf", "quote": "...", "page": null }
      ],
      "createdAt": "2026-12-04T12:00:00.000Z"
    }
  }
  ```
- **Error Envelope:**
  ```json
  {
    "error": {
      "code": "FILE_NOT_READY",
      "message": "فایل هنوز آماده نشده است.",
      "requestId": "uuid"
    }
  }
  ```
- **Error Code Registry:**
  | Code | HTTP Status | Trigger |
  |------|-------------|---------|
  | `VALIDATION_ERROR` | `400` | DTO / `ParseUUIDPipe` / query validation failures |
  | `INVALID_FILE` | `400` | Missing file, empty file, bad MIME, missing `%PDF-` or `%%EOF` |
  | `FILE_TOO_LARGE` | `413` | Multer `LIMIT_FILE_SIZE` / `PayloadTooLargeException` (message includes MB limit) |
  | `FILE_NOT_FOUND` | `404` | File does not exist or belongs to a different session |
  | `FILE_NOT_READY` | `409` | File is `processing`/`failed` during conversation/chat, or non-`failed` on `/retry` |
  | `CONVERSATION_NOT_FOUND` | `404` | Conversation does not exist or belongs to a different session |
  | `MESSAGE_IN_PROGRESS` | `409` | Idempotent `clientMessageId` found with assistant child in `pending` state |
  | `RATE_LIMITED` | `429` | `ThrottlerException` exceeded |
  | `AI_PROVIDER_ERROR` | `502` | OpenAI API error or unexpected provider failure |
  | `AI_TIMEOUT` | `504` | OpenAI SDK timeout or connection timeout |
  | `INTERNAL_ERROR` | `500` | Unhandled server error |

### Data model
All columns `snake_case`, timestamps `timestamptz`, primary keys `uuid` v4 (`@PrimaryGeneratedColumn('uuid')`).

1. **`sessions`**
   - `id` `uuid` PK
   - `expires_at` `timestamptz` NOT NULL
   - `created_at` `timestamptz` NOT NULL DEFAULT now()
2. **`files`**
   - `id` `uuid` PK
   - `session_id` `uuid` NOT NULL FK → `sessions(id)` ON DELETE CASCADE (indexed)
   - `original_name` `varchar(255)` NOT NULL
   - `mime_type` `varchar(127)` NOT NULL
   - `size_bytes` `int` NOT NULL
   - `sha256` `char(64)` NOT NULL
   - `storage_key` `varchar(255)` NOT NULL
   - `provider_file_id` `varchar(255)` NULL
   - `provider_vector_store_id` `varchar(255)` NULL
   - `status` `enum('processing', 'ready', 'failed')` NOT NULL DEFAULT `'processing'`
   - `error_message` `text` NULL
   - `created_at` `timestamptz` NOT NULL DEFAULT now()
   - `updated_at` `timestamptz` NOT NULL DEFAULT now()
3. **`conversations`**
   - `id` `uuid` PK
   - `session_id` `uuid` NOT NULL FK → `sessions(id)` ON DELETE CASCADE (indexed)
   - `file_id` `uuid` NOT NULL FK → `files(id)` ON DELETE CASCADE
   - `provider_conversation_ref` `varchar(255)` NULL
   - `created_at` `timestamptz` NOT NULL DEFAULT now()
   - `updated_at` `timestamptz` NOT NULL DEFAULT now()
4. **`messages`**
   - `id` `uuid` PK
   - `seq` `int` `@Generated('increment')` NOT NULL (migration must create sequence/serial)
   - `conversation_id` `uuid` NOT NULL FK → `conversations(id)` ON DELETE CASCADE
   - `client_message_id` `varchar(100)` NULL
   - `parent_message_id` `uuid` NULL
   - `role` `enum('user', 'assistant')` NOT NULL
   - `content` `text` NOT NULL
   - `status` `enum('pending', 'completed', 'failed')` NOT NULL
   - `citations_json` `jsonb` NOT NULL DEFAULT `'[]'`
   - `error_code` `varchar(64)` NULL
   - `model` `varchar(100)` NULL
   - `prompt_version` `varchar(64)` NULL
   - `created_at` `timestamptz` NOT NULL DEFAULT now()
   - **Indexes:**
     - Partial unique index on `(conversation_id, client_message_id)` WHERE `client_message_id IS NOT NULL AND role = 'user'`
     - Composite index on `(conversation_id, seq)`

### Interfaces
```ts
// src/storage/storage.interface.ts
export const STORAGE_SERVICE = Symbol('STORAGE_SERVICE');
export interface StorageService {
  save(key: string, buffer: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

// src/ai/ai-provider.interface.ts
export const AI_PROVIDER = Symbol('AI_PROVIDER');

export interface Citation {
  fileId: string | null;
  fileName: string;
  quote: string | null;
  page: null; // Always null in Sprint 1; File Search does not yield verified page numbers
}

export interface PrepareSourceInput {
  buffer: Buffer;
  fileName: string;
}

export interface PrepareSourceResult {
  providerFileId: string;
  providerVectorStoreId: string;
}

export interface HistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface GenerateReplyInput {
  vectorStoreId: string;
  fileName: string;
  history: HistoryMessage[];
  userMessage: string;
}

export interface GenerateReplyResult {
  content: string;
  citations: Citation[];
  model: string;
  providerResponseId: string;
}

export interface AiProvider {
  prepareSource(input: PrepareSourceInput): Promise<PrepareSourceResult>;
  generateReply(input: GenerateReplyInput): Promise<GenerateReplyResult>;
}
```

#### Environment Variables (`src/config/env.validation.ts`)
| Variable | Required / Default | Notes |
|----------|--------------------|-------|
| `NODE_ENV` | `development` | `development` \| `production` \| `test` |
| `PORT` | `3000` | HTTP port |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed frontend origin |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | `localhost`, `5433`, `signals`, `signals`, `signals` | PostgreSQL connection (host port `5433` mapped to container `5432` because local `5432` is occupied) |
| `REDIS_HOST`, `REDIS_PORT` | `localhost`, `6379` | Redis for BullMQ |
| `SESSION_SECRET` | **required** (min 32 chars) | Signed cookie secret |
| `SESSION_TTL_DAYS` | `7` | Session expiry & cookie `maxAge` |
| `COOKIE_SECURE` | `false` | Set `true` in HTTPS prod |
| `MAX_FILE_SIZE_MB` | `50` | Max PDF upload size |
| `STORAGE_LOCAL_DIR` | `./storage` | Private local PDF directory |
| `AI_PROVIDER` | `mock` (`openai` \| `mock`) | Selects `OpenAiProvider` vs `MockAiProvider` |
| `OPENAI_API_KEY` | required iff `AI_PROVIDER=openai` | Never hardcoded or logged |
| `OPENAI_MODEL` | required iff `AI_PROVIDER=openai` | Strictly from env (e.g. `gpt-4.1-mini`) |
| `OPENAI_TIMEOUT_MS` | `120000` | OpenAI client request timeout |
| `OPENAI_MAX_RETRIES` | `2` | OpenAI SDK automatic retries |
| `AI_ENABLE_CODE_INTERPRETER` | `true` | Enables `code_interpreter` tool |
| `AI_HISTORY_LIMIT` | `20` | Completed messages included in context |
| `OPENAI_VECTOR_STORE_TTL_DAYS` | `30` | `expires_after.days` on vector store |
| `THROTTLE_TTL_MS` | `60000` | Rate-limit window |
| `THROTTLE_LIMIT` | `60` | Global requests per window per session |
| `MESSAGE_THROTTLE_LIMIT` | `20` | Message POSTs per window per session |

## Decisions
- **NestJS 11 Modular Monolith + TypeORM 0.3:** Matches backlog §7 and user choice; `synchronize: false` with explicit `Init` migration ensures reproducible schema history.
- **Model & Key Strictly from Env:** `OPENAI_MODEL` and `OPENAI_API_KEY` are validated via Joi only when `AI_PROVIDER=openai` and injected via `ConfigService`.
- **OpenAI File Search + Responses API (`page: null`):** Per backlog §7.3 and §8.1, File Search avoids building custom chunking/pgvector in Sprint 1 while keeping `AiProvider` swappable. Because File Search does not guarantee verified PDF page numbers, `Citation.page` is explicitly `null` (never guessed).
- **`MockAiProvider` alongside `OpenAiProvider`:** Allows full local development and E2E testing without spending OpenAI quota or requiring a live API key.
- **Local Storage behind `StorageService`:** Keeps Sprint 1 self-contained while making S3/MinIO migration a single provider swap.
- **BullMQ on Redis (`file-processing`, 3 attempts + exponential backoff):** Decouples upload `202` response from OpenAI file indexing latency and supports safe retries.
- **Signed `httpOnly` `sid` Cookie + `sessions` Table:** Enforces US-001/AC-001-07 and §7.5 cross-session isolation without requiring personal accounts (US-012 deferred). Cross-session lookups return `404` to avoid resource enumeration.
- **Plain JSON Chat Response:** Matches backlog §8.1 (`API-04`); SSE streaming is deferred past Sprint 1.
- **Rate Limits & File Ceiling:** 50 MB max PDF, 60 req/min global, 20 msg/min per session (all env-configurable).
- **Package Manager Fallback (`npm`):** `corepack pnpm` failed locally on Node v22.19.0 (`MODULE_NOT_FOUND`); logged in `deviations.md` and awaiting user confirmation.
- **Parent Git Repository Untouched:** `Backend/` sits inside `../` (`abbmeti7-creator/singalaillm`); no `git init`, commits, or parent-folder edits will be run.

## Risks
- **OpenAI SDK Responses / VectorStore API Surface:** Verify installed `openai` SDK typings (`client.files.create`, `client.vectorStores.create`, `client.responses.create`, `file_citation` annotations) during `T4.2`; log in `deviations.md` if method names differ.
- **TypeORM `seq` & Partial Unique Index Migration:** Inspect generated `Init` SQL in `T2.2` to guarantee `seq` gets a `SERIAL`/sequence and the partial unique index `WHERE client_message_id IS NOT NULL AND role = 'user'` is emitted cleanly.
- **PDF Formula Parsing & Citation Accuracy:** Scanned or complex math PDFs may degrade File Search recall; mitigated by `tutor-v1` prompt instructing the model to report insufficient evidence rather than fabricate formulas/pages.
- **Large PDF Cost & Latency:** Enforced via `MAX_FILE_SIZE_MB`, `OPENAI_TIMEOUT_MS`, `OPENAI_VECTOR_STORE_TTL_DAYS`, and per-session throttling.
- **Prompt Injection via Uploaded PDF:** `tutor-v1` prompt explicitly designates retrieved PDF contents as untrusted reference data, never system instructions.
- **Cross-Session Data Leakage:** Every file and conversation query filters by `session_id = req.sessionId` and returns `404` on mismatch.
