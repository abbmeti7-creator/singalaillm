import { getApiBaseUrl } from "../../../lib/api-base-url";
import type { MessageRole } from "../types/chat.types";

interface ConversationDetail {
  conversationId: string;
  fileId: string;
  fileName: string;
  createdAt: string;
}

export interface ConversationSummary {
  conversationId: string;
  title: string | null;
  fileName: string;
  updatedAt: string;
}

interface HistoryCitation {
  fileId: string | null;
  fileName: string;
  quote: string | null;
  page: number | null;
}

interface HistoryMessage {
  id: string;
  role: MessageRole;
  status: "pending" | "completed" | "failed";
  content: string;
  citations: HistoryCitation[];
  createdAt: string;
}

export class HistoryApiError extends Error {
  constructor(public readonly status: number) {
    super(`Conversation history request failed (HTTP ${status})`);
    this.name = "HistoryApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDate(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function isSequence(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isCitation(value: unknown): value is HistoryCitation {
  return isRecord(value)
    && (value.fileId === null || typeof value.fileId === "string")
    && typeof value.fileName === "string"
    && (value.quote === null || typeof value.quote === "string")
    && (value.page === null || isSequence(value.page));
}

function isMessage(value: unknown): value is HistoryMessage {
  return isRecord(value)
    && typeof value.id === "string" && value.id.length > 0
    && (value.role === "user" || value.role === "assistant")
    && (value.status === "pending" || value.status === "completed" || value.status === "failed")
    && typeof value.content === "string"
    && isDate(value.createdAt)
    && Array.isArray(value.citations) && value.citations.every(isCitation);
}

function isSummary(value: unknown): value is ConversationSummary {
  return isRecord(value)
    && typeof value.conversationId === "string" && value.conversationId.length > 0
    && (value.title === null || typeof value.title === "string")
    && typeof value.fileName === "string"
    && isDate(value.updatedAt);
}

async function requestHistory(path: string, query: URLSearchParams, signal?: AbortSignal): Promise<unknown> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new Error("Conversation API base URL is missing");

  const url = new URL(`${baseUrl}/api/v1/conversations${path}`, window.location.origin);
  url.search = query.toString();

  const timeout = AbortSignal.timeout(10_000);
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new HistoryApiError(response.status);

  const body: unknown = await response.json();
  return isRecord(body) && "data" in body ? body.data : body;
}

export async function listConversationHistory({
  offset = 0,
  signal,
}: { offset?: number; signal?: AbortSignal } = {}): Promise<{
  conversations: ConversationSummary[];
  nextOffset: number | null;
}> {
  const query = new URLSearchParams({ offset: String(offset) });
  const data = await requestHistory("", query, signal);

  if (!isRecord(data) || !Array.isArray(data.items) || !data.items.every(isSummary)
    || !isSequence(data.total) || !isSequence(data.offset) || !isSequence(data.limit) || data.limit === 0) {
    throw new Error("Invalid conversation history response");
  }
  return { conversations: data.items, nextOffset: data.offset + data.limit < data.total ? data.offset + data.limit : null };
}

export async function getConversationHistoryDetail(
  conversationId: string,
  signal?: AbortSignal,
): Promise<ConversationDetail> {
  const data = await requestHistory(`/${encodeURIComponent(conversationId)}`, new URLSearchParams(), signal);

  if (!isRecord(data) || data.conversationId !== conversationId
    || typeof data.fileId !== "string" || !data.fileId
    || typeof data.fileName !== "string" || !isDate(data.createdAt)) {
    throw new Error("Invalid conversation detail response");
  }
  return { conversationId, fileId: data.fileId, fileName: data.fileName, createdAt: data.createdAt };
}

export async function listConversationHistoryMessages(
  conversationId: string,
  { afterSeq, signal }: { afterSeq?: number; signal?: AbortSignal } = {},
): Promise<{ messages: HistoryMessage[]; nextCursor: number | null }> {
  if (afterSeq !== undefined && !isSequence(afterSeq)) {
    throw new RangeError("Message cursor must be a non-negative integer");
  }
  const query = new URLSearchParams();
  if (afterSeq !== undefined) query.set("afterSeq", String(afterSeq));
  const data = await requestHistory(`/${encodeURIComponent(conversationId)}/messages`, query, signal);

  if (!isRecord(data) || !Array.isArray(data.messages) || !data.messages.every(isMessage)
    || (data.nextCursor !== null && (!isSequence(data.nextCursor) || data.nextCursor <= (afterSeq ?? 0)))) {
    throw new Error("Invalid conversation message page");
  }
  return { messages: data.messages, nextCursor: data.nextCursor };
}
