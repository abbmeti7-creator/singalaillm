export interface Source {
  section: string;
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

export interface ChatRequest {
  content: string;
  clientMessageId: string;
}

export interface PendingChatRequest {
  conversationId: string;
  request: ChatRequest;
  attempt: number;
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
