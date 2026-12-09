Signal AI — FE-02 PDF upload preparation

This update implements the frontend upload flow while NestJS is not yet available.

What is included:
- One PDF per conversation (multiple selection removed).
- Client-side extension, non-empty file and PDF-signature validation.
- Optional max-size validation configured by NEXT_PUBLIC_MAX_PDF_SIZE_MB.
- Explicit empty, uploading, processing, ready and failed UI states.
- Upload retry and reselect behavior.
- File status metadata saved with the active conversation in sessionStorage.
- A service adapter with mock mode (default) and API mode.
- API mode targets the proposed backlog endpoints:
  POST /api/v1/files
  GET  /api/v1/files/:fileId
- Chat input is enabled only after the active PDF reaches ready state.

Important: Backend is not implemented yet. In default mock mode, the file is NOT
uploaded, stored, indexed, sent to OpenAI, or read for its contents. The mock only
simulates the uploading/processing/ready states so the UI can be tested.

The maximum PDF size has intentionally NOT been hard-coded because the backlog
says the limit must be agreed and announced before execution. Configure
NEXT_PUBLIC_MAX_PDF_SIZE_MB only after the Product Owner / Backend team confirms it.

When the backend contract is implemented and confirmed:
1. Set NEXT_PUBLIC_FILE_UPLOAD_MODE=api in the local environment.
2. Set NEXT_PUBLIC_API_BASE_URL to the backend base URL (or leave empty for same-origin).
3. Confirm the API-01 response fields: fileId, fileName, status.
4. Confirm API-02 returns status: processing | ready | failed.
5. Confirm cookie/session credentials and maximum PDF size with Backend.

Install the changed files from the ZIP at the project root. Then run npm run build.

FE-02 local acceptance test hints:
- AC-001-01/02: choose a valid PDF and verify uploading -> processing -> ready.
- AC-001-03: try a .txt file renamed as .pdf; its PDF signature check must reject it.
- AC-001-04: set NEXT_PUBLIC_MAX_PDF_SIZE_MB to the confirmed project limit before testing.
- AC-001-05: rename a valid test PDF to include `test-processing-error` in its name.
  In mock mode its first processing attempt fails; press Retry and the next attempt reaches ready.
- AC-001-06: after ready, send multiple questions; the same active file remains selected.
- AC-001-07: select a second PDF; a new conversation starts and the first conversation remains in history.
