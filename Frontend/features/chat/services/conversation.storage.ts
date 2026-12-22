import type { Message, PendingChatRequest } from "../types/chat.types";
import type { ActivePdfFile } from "../types/file.types";

const ACTIVE_CONVERSATION_KEY = "signal-ai-active-conversation-v1";
const HISTORY_KEY = "signal-ai-conversation-history-v1";

export interface ActiveConversationSnapshot {
  version: 1;
  conversationId: string;
  remoteConversationId?: string | null;
  activeFileNames: string[];
  activeFileId: string | null;
  activeFile?: ActivePdfFile | null;
  messages: Message[];
  pendingRequest: PendingChatRequest | null;
  errorMessage: string | null;
  createdAt: number;
  updatedAt: number;
}

function isMessage(value: unknown): value is Message {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<Message>;
  return (
    typeof candidate.id === "string" &&
    (candidate.role === "user" || candidate.role === "assistant") &&
    typeof candidate.content === "string"
  );
}

function isPendingRequest(value: unknown): value is PendingChatRequest {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<PendingChatRequest>;
  return (
    typeof candidate.conversationId === "string" &&
    typeof candidate.attempt === "number" &&
    !!candidate.request &&
    typeof candidate.request.content === "string" &&
    typeof candidate.request.clientMessageId === "string"
  );
}

function isActivePdfFile(value: unknown): value is ActivePdfFile {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ActivePdfFile>;
  return (
    typeof candidate.name === "string" &&
    typeof candidate.size === "number" &&
    typeof candidate.mimeType === "string" &&
    (candidate.status === "uploading" || candidate.status === "processing" || candidate.status === "ready" || candidate.status === "failed") &&
    (candidate.mode === "mock" || candidate.mode === "api") &&
    typeof candidate.updatedAt === "number" &&
    (candidate.id === null || typeof candidate.id === "string")
  );
}

function parseSnapshot(value: unknown): ActiveConversationSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const snapshot = value as Partial<ActiveConversationSnapshot>;
  if (
    snapshot.version !== 1 ||
    typeof snapshot.conversationId !== "string" ||
    !Array.isArray(snapshot.messages) ||
    !snapshot.messages.every(isMessage)
  ) return null;

  // Older snapshots can retain a pending request after its reply was saved.
  const pending = snapshot.pendingRequest;
  const lastMessage = snapshot.messages.at(-1);
  const lastQuestion = lastMessage?.status === "streaming"
    ? snapshot.messages.at(-2)
    : lastMessage;
  const pendingRequest = isPendingRequest(pending)
    && pending.conversationId === snapshot.conversationId
    && lastQuestion?.role === "user"
    && lastQuestion.id === pending.request.clientMessageId
    && lastQuestion.content === pending.request.content
    ? pending : null;

  const activeFileNames = Array.isArray(snapshot.activeFileNames)
    ? snapshot.activeFileNames.filter((name): name is string => typeof name === "string")
    : [];
  const activeFileId = typeof snapshot.activeFileId === "string" ? snapshot.activeFileId : null;
  const activeFile = isActivePdfFile(snapshot.activeFile)
    ? snapshot.activeFile
    : activeFileNames[0]
      ? {
          id: activeFileId,
          name: activeFileNames[0],
          size: 0,
          mimeType: "application/pdf",
          status: "failed" as const,
          mode: "mock" as const,
          errorMessage: "این فایل در نسخه قبلی فقط با نام ذخیره شده بود. برای استفاده از آن، PDF را دوباره انتخاب کنید.",
          updatedAt: Date.now(),
        }
      : null;

  return {
    version: 1,
    conversationId: snapshot.conversationId,
    remoteConversationId: typeof snapshot.remoteConversationId === "string" ? snapshot.remoteConversationId : null,
    activeFileNames,
    activeFileId,
    activeFile,
    messages: snapshot.messages,
    pendingRequest,
    errorMessage: typeof snapshot.errorMessage === "string" ? snapshot.errorMessage : null,
    createdAt: typeof snapshot.createdAt === "number" ? snapshot.createdAt : Date.now(),
    updatedAt: typeof snapshot.updatedAt === "number" ? snapshot.updatedAt : Date.now(),
  };
}

export function loadActiveConversation(): ActiveConversationSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_CONVERSATION_KEY);
    return raw ? parseSnapshot(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

// Keep one snapshot per conversation. Empty new chats are not history entries.
export function upsertConversation(
  history: ActiveConversationSnapshot[],
  snapshot: ActiveConversationSnapshot,
): ActiveConversationSnapshot[] {
  if (!snapshot.messages.some((message) => message.role === "user")) return history;
  return [snapshot, ...history.filter((item) => item.conversationId !== snapshot.conversationId)]
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function loadConversationHistory(): ActiveConversationSnapshot[] {
  if (typeof window === "undefined") return [];
  let history: ActiveConversationSnapshot[] = [];
  try {
    const raw = window.sessionStorage.getItem(HISTORY_KEY);
    const value: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(value)) {
      for (const item of value) {
        const snapshot = parseSnapshot(item);
        if (snapshot) history = upsertConversation(history, snapshot);
      }
    }
  } catch {
    // The active snapshot can still be recovered if the history is unreadable.
  }
  const active = loadActiveConversation();
  if (active) history = upsertConversation(history, active);
  return history;
}

export function saveActiveConversation(snapshot: ActiveConversationSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    // Archive the previous active snapshot before replacing its storage slot.
    const history = upsertConversation(loadConversationHistory(), snapshot);
    window.sessionStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    window.sessionStorage.setItem(ACTIVE_CONVERSATION_KEY, JSON.stringify(snapshot));
  } catch {
    // Chat remains usable in memory if browser storage is unavailable or full.
  }
}

export function clearActiveConversation(): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.removeItem(ACTIVE_CONVERSATION_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
