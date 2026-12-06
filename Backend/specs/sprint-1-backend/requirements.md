# Requirements: sprint-1-backend (AI Signals Tutor)

## Goal
Build the Sprint 1 Modular Monolith NestJS backend for AI Signals Tutor covering US-001 through US-005 and tasks SET-01..06 / BE-01..10: anonymous session-isolated PDF upload and async processing, source-grounded Persian Q&A / summarization / step-by-step Signals & Systems problem solving via OpenAI File Search (or deterministic mock provider), and persistent multi-turn conversation history.

## Non-goals
- Personal user accounts / authentication (US-012)
- Multi-PDF conversations or cross-source prioritization
- Full handwritten OCR
- Interactive plots (US-006)
- Parameter re-solving (US-007)
- PDF page viewer / deep-linking (US-008)
- Unreadable section reporting (US-009)
- Answer error reporting (US-010)
- SSE streaming responses
- Custom Python math execution server
- CI workflow files outside `Backend/`

## Requirements
| ID | Requirement (EARS) | Priority |
|----|--------------------|----------|
| R1 | WHEN the application starts THE SYSTEM SHALL validate environment variables with Joi (requiring `OPENAI_API_KEY` and `OPENAI_MODEL` when `AI_PROVIDER=openai`), expose `GET /api/v1/health` checking PostgreSQL (`SELECT 1`) and Redis (`ping`), and serve Swagger documentation at `/api/docs`. *(SET-01, SET-02, SET-05)* | Must |
| R2 | WHEN TypeORM migrations run against an empty PostgreSQL database THE SYSTEM SHALL create `sessions`, `files`, `conversations`, and `messages` tables with UUID v4 PKs, foreign keys, an incrementing `seq` column on `messages`, a partial unique index on `(conversation_id, client_message_id) WHERE client_message_id IS NOT NULL AND role='user'`, and an index on `(conversation_id, seq)`, while keeping `synchronize: false`. *(SET-03, §8.2)* | Must |
| R3 | WHEN any route other than `/api/v1/health` is requested THE SYSTEM SHALL resolve or issue a signed `httpOnly` cookie `sid` backed by a non-expired `sessions` row and return `404` for files or conversations owned by another session. *(US-001/AC-001-07, §2.4, §7.5, BE-04, BE-09)* | Must |
| R4 | WHEN an HTTP request enters or fails in the backend THE SYSTEM SHALL propagate `X-Request-Id` on request/response headers and format all errors via a global exception filter as `{ "error": { "code", "message", "requestId" } }` with Persian user-facing messages and secret-free logs. *(§8.1, §7.5, BE-09)* | Must |
| R5 | WHILE serving API traffic THE SYSTEM SHALL enforce Helmet headers, CORS (`credentials: true`), strict DTO validation (`whitelist`, `forbidNonWhitelisted`, `transform`), and per-session rate limits (60 req/min global, 20 req/min on `POST /conversations/:id/messages`) returning `429 RATE_LIMITED` when exceeded. *(§7.5, BE-09)* | Must |
| R6 | WHEN `POST /api/v1/files` receives multipart field `file` THE SYSTEM SHALL validate a non-empty buffer, `%PDF-` header, `%%EOF` within the last 1024 bytes, MIME type (`application/pdf`, or `application/octet-stream` when magic bytes match), and size `<= MAX_FILE_SIZE_MB` (default 50 MB), returning `400 INVALID_FILE` or `413 FILE_TOO_LARGE` (including the MB limit in the message) on failure. *(US-001/AC-001-01,03,04, BE-01)* | Must |
| R7 | WHEN an uploaded PDF passes validation THE SYSTEM SHALL store it privately via `StorageService` under a UUID `.pdf` key, insert a `files` record with `status='processing'`, `sha256`, and `size_bytes`, enqueue a BullMQ `file-processing` job (3 attempts, exponential backoff), and return `202 { fileId, fileName, status: 'processing' }`. *(US-001/AC-001-01,02, BE-02, BE-03)* | Must |
| R8 | WHEN `FileProcessingProcessor` processes a job THE SYSTEM SHALL call `AiProvider.prepareSource` and transition the file to `ready` (storing `provider_file_id` and `provider_vector_store_id`) or `failed` (storing a Persian `error_message` on final attempt failure), while `GET /api/v1/files/:fileId` returns `{ fileId, fileName, status, errorMessage, sizeBytes, createdAt }`. *(US-001/AC-001-02,05,06, BE-03, BE-04)* | Must |
| R9 | IF `POST /api/v1/files/:fileId/retry` is called for a session-owned file THEN THE SYSTEM SHALL reset a `failed` file to `processing`, clear `error_message`, re-enqueue the processing job, and return `202` (or return `409` if the file is not `failed`). *(US-001/AC-001-05)* | Must |
| R10 | WHEN `POST /api/v1/conversations` receives `{ fileId }` THE SYSTEM SHALL verify session ownership (`404 FILE_NOT_FOUND`) and `ready` status (`409 FILE_NOT_READY`), create an immutable file-bound conversation returning `201 { conversationId, fileId }`, and expose `GET /api/v1/conversations/:id` returning `{ conversationId, fileId, fileName, createdAt }`. *(US-001/AC-001-07, US-005/AC-005-04, BE-05)* | Must |
| R11 | WHEN `POST /api/v1/conversations/:id/messages` receives trimmed `content` (`1..4000` chars) and optional `clientMessageId` (`<= 100` chars) THE SYSTEM SHALL invoke `AiProvider.generateReply` using the active vector store and `tutor-v1` Persian Signals & Systems prompt (LaTeX math, discrete `n`/Σ vs continuous `t`/∫ separation, source grounding, clarifying questions, untrusted-data guard, no invented pages) and return `201 { conversationId, userMessageId, assistantMessage }`. *(US-002, US-003, US-004, BE-06)* | Must |
| R12 | WHILE `AI_PROVIDER` is configured as `openai` or `mock` THE SYSTEM SHALL route AI calls behind `AiProvider` (`OpenAiProvider` using Responses API with `model = OPENAI_MODEL` from env, `file_search`, optional `code_interpreter`, deduplicated `file_citation` with `page: null` and snippet `<= 300` chars, mapping timeouts to `504 AI_TIMEOUT` and provider errors to `502 AI_PROVIDER_ERROR`; `MockAiProvider` returning deterministic Persian replies echoing question and history count). *(AI-02, AI-07, §7.3, §8.1)* | Must |
| R13 | WHEN storing and deduplicating chat turns THE SYSTEM SHALL insert the user message (`completed`) and assistant placeholder (`pending`, `parent_message_id`) atomically in a transaction, handle `clientMessageId` idempotency including PG `23505` races (`completed` returns stored reply, `pending` returns `409 MESSAGE_IN_PROGRESS`, `failed` regenerates), and mark failed AI calls as `failed` with `error_code`. *(US-005, §8.1, §9.2, BE-07)* | Must |
| R14 | WHEN loading context or chat history THE SYSTEM SHALL supply the last `AI_HISTORY_LIMIT` completed messages with `seq < userMessage.seq` in ascending order to `AiProvider` and expose `GET /api/v1/conversations/:id/messages?limit=50&afterSeq=` returning `seq`-ordered messages (`limit` `1..100`) and `nextCursor`. *(US-005/AC-005-01..06, BE-08)* | Must |
| R15 | WHEN Sprint 1 verification runs THE SYSTEM SHALL pass unit tests (`PdfValidator`, exception filter, `ConversationsService` idempotency), pass E2E tests against real PostgreSQL and Redis (`AI_PROVIDER=mock`), pass build/lint/typecheck, and include updated setup/API documentation in `README_Backend.md`. *(SET-06, BE-10, QA-01..02)* | Must |

## Open questions
- [x] Confirm approval of `requirements.md` and `design.md` to freeze contracts before Wave 1 begins.
- [x] Confirm `npm` fallback (since `corepack pnpm` failed locally on Node v22.19.0) or indicate whether `pnpm` will be installed externally first.
- [ ] CI workflow file (`.github/workflows/`) lives in the parent repository root outside `Backend/` — confirm whether the user will add it at the repo root later.
