export interface Source {
  section: string;
  fileId?: string;
  page?: number | null;
  quote?: string;
}

export type MessageRole = "user" | "assistant";
export type MessageStatus =
  | "sending"
  | "sent"
  | "failed"
  | "streaming"
  | "completed";

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  status?: MessageStatus;
  serverId?: string;
  sources?: Source[];
}

export const MAX_CHAT_MESSAGE_LENGTH = 4000;

export interface ChatRequest {
  content: string;
  clientMessageId: string;
}

export interface PendingChatRequest {
  conversationId: string;
  request: ChatRequest;
  attempt: number;
  retryable?: boolean;
  httpStatus?: number;
}

export interface ChatResponse {
  conversationId: string;
  userMessageId: string;
  assistantMessage: {
    id: string;
    role: "assistant";
    status: "completed";
    content: string;
    // Local UI representation, not a finalized backend citation schema.
    citations: Source[];
  };
}
