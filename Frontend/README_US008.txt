Signal AI — FE-08 / US-008: Open a cited PDF page

What this frontend patch adds
-----------------------------
- A citation with a valid positive integer page number becomes an actionable
  "Open in PDF" control.
- Clicking it opens a modal PDF viewer at the cited page.
- Previous / next page controls and direct page-number entry are available.
- The browser's native PDF viewer renders the selected PDF; no extra PDF
  rendering dependency is added.
- The currently selected File is previewed from a temporary browser object URL.
  The object URL is revoked when replaced or when the upload hook unmounts.
- If a conversation is restored after refresh, the original File bytes are no
  longer in memory. The viewer asks the user to reselect the PDF for preview.
  The frontend checks that the reselected file has the same name and size as
  the saved source metadata. This is a convenience check, not a cryptographic
  identity guarantee.
- Reselecting a PDF only for preview does not upload it again or create a new
  conversation.

Mock-mode QA
------------
1. Run the app in its normal mock mode and select a valid PDF.
2. Wait until the PDF status becomes ready.
3. Send: [test-citation]
4. In the assistant response, click "Open in PDF".
5. Confirm that the viewer opens at page 3.
6. Use Previous / Next and the page-number input.
7. Close the viewer with the close button or Escape.
8. Refresh the browser, open the restored conversation, and click the citation.
   The viewer should ask you to reselect the PDF. Select the same file and
   confirm that the page opens without uploading or creating a new conversation.
9. Try selecting a different file name or file size; it should be rejected for
   this preview-only action.
10. Send an ordinary chat message and verify that the chat, citations, KaTeX,
    and signal plots remain usable.

Important backend dependency
----------------------------
The current backlog describes GET /api/v1/files/:fileId as a file-status
endpoint (API-02). It does not define a protected endpoint or response contract
for retrieving the PDF bytes. Therefore this patch does not invent a download
route and does not claim that a restored API-mode conversation can fetch its
PDF from the server.

For persistent server-backed viewing, Backend must define and implement an
authenticated content/stream endpoint tied to the active session and file
permissions. After that contract is agreed, the frontend can use it when the
local File object is unavailable. Until then, API-mode viewing works while the
original File object remains in the current browser session; after refresh,
the user must reselect the source PDF for local preview.

Citation safety
---------------
Only positive safe-integer page values are actionable. Missing, null, decimal,
zero, negative, or otherwise invalid page values remain non-clickable. The
frontend never infers a page number from assistant text.

Validation
----------
Run:
  npm run lint
  npm run build

Manual verification is required in a browser because PDF rendering is provided
by the browser's built-in PDF viewer.
