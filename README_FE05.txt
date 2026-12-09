Signal AI — FE-05 (active conversation restore)

Files in this package:
- features/chat/components/ChatContainer.tsx
- features/chat/components/MessageList.tsx
- features/chat/components/UserMessage.tsx
- features/chat/hooks/useChat.ts
- features/chat/services/conversation.storage.ts (new)
- features/chat/types/chat.types.ts

What this change does:
1. Saves the active conversation ID, message order/status, selected file names,
   and retryable pending request in sessionStorage.
2. Restores that active conversation after a page refresh in the same browser tab.
3. Keeps follow-up messages on the same conversation ID.
4. Starts a fresh conversation when the user clicks New Chat or selects new PDF files.
5. Replaces the fake static Sidebar conversation titles with the active conversation title.
6. Shows a small status label for user messages: sending, sent, or failed.

Important limitations:
- This is a frontend-only session cache because BE-08 (GET conversation history)
  is not available yet.
- activeFileId is kept as a nullable field for the later FE-02 upload integration;
  currently file selection only stores file names, not real uploaded file IDs.
- It does not implement the P2 account-wide previous-conversations archive (US-011).
- Real AI context continuity and server-side history require BE-08 and AI-08.
- The current mock answer is still a fixed demo response, not a contextual answer.

Install:
1. Stop Next.js dev server with Ctrl+C.
2. From the project root, run:
   unzip -o ~/Downloads/signal-ai-fe05-session-restore.zip -d .
3. Run:
   npm run build
4. If build passes:
   npm run dev

Acceptance test:
1. Send a message and wait until the mock answer finishes.
2. Refresh the same browser tab. The messages and active conversation should return.
3. Send a follow-up. It should append to the restored conversation.
4. Select a new PDF through "جزوه‌ها". The current messages should clear and a new
   conversation should start; selected file names should remain visible after refresh.
5. Click "گفت‌وگوی جدید". The active conversation should reset.
6. Optional: send [test-error], refresh after the error appears, then press Retry.
   The failed request should remain retryable without duplicating the user message.
