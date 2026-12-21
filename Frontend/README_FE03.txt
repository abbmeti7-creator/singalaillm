FE-03 — Chat API Integration (Frontend preparation)

Current state
- The default chat mode remains `mock`.
- The existing local demo response is preserved.
- An API adapter is available for the proposed NestJS chat contract.
- The API adapter is not proof that the Backend endpoints are implemented or reachable.

Environment
- `NEXT_PUBLIC_CHAT_MODE=mock` by default.
- Set `NEXT_PUBLIC_CHAT_MODE=api` only after BE-06 confirms the contract and the endpoints are available.
- `NEXT_PUBLIC_FILE_UPLOAD_MODE=api` is also required because API chat requires a real, ready `fileId`.
- Set `NEXT_PUBLIC_API_BASE_URL` to the NestJS origin without a trailing slash. Leave it empty only if the API is served from the same origin.
- Restart `npm run dev` after changing `.env.local`.

Proposed contract used by this adapter (must be confirmed with Backend)
1. `POST /api/v1/conversations`
   Request: `{ "fileId": "<ready-file-id>" }`
   Response: `{ "conversationId": "...", "fileId": "..." }`
2. `POST /api/v1/conversations/:conversationId/messages`
   Request: `{ "content": "...", "clientMessageId": "..." }`
   Response: `{ "conversationId": "...", "userMessageId": "...", "assistantMessage": { "id": "...", "role": "assistant", "status": "completed", "content": "...", "citations": [] } }`

Behavior
- The server conversation is created lazily on the first question and reused for later questions in that local chat.
- The server conversation ID is persisted with the active conversation snapshot.
- Retry reuses the same `clientMessageId`, as required by the proposed contract, to help prevent duplicate messages.
- Requests include browser credentials (`credentials: include`) for the proposed session-based access model.
- Only citation objects with a string `section` and an optional numeric/null `page` are passed to the existing UI. The final citation schema still needs Backend agreement.
- API errors are shown in the existing chat error UI. `FILE_NOT_READY`, authorization, not-found, conflict, rate-limit and server errors receive user-facing messages.
- The local demo still runs when `NEXT_PUBLIC_CHAT_MODE=mock`.

Before enabling API mode, confirm:
- Exact request/response envelopes and whether responses are wrapped in `data`.
- Session cookie/CORS settings and whether `credentials: include` is correct.
- Citation object fields.
- Idempotency behavior for repeated `clientMessageId`.
- Whether `POST /conversations` always requires a ready file and how the session is established.
- The final API base URL and environment configuration.

Local checks
- `npm run lint`
- `npm run build`
- With mock modes: upload a PDF through the existing mock flow, send multiple questions, trigger `[test-error]`, and verify Retry.
- With a Backend test environment only: switch both modes to `api`, upload a real PDF, send a question, verify the returned answer and citations, then retry a failed request and confirm no duplicate user/assistant message is created.

Out of scope
- Backend implementation, database persistence, GET message history, true token streaming, PDF parsing/retrieval, and final citation rendering rules.
