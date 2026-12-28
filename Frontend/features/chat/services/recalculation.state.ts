import type { ChatResponse } from "../types/chat.types";

export interface RecalculationState {
  conversationId: string;
  responses: ChatResponse[];
  pendingRequestId: string | null;
  error: string | null;
}

type RecalculationAction =
  | { type: "started"; conversationId: string; requestId: string }
  | { type: "completed"; conversationId: string; requestId: string; response: ChatResponse }
  | { type: "failed"; conversationId: string; requestId: string; error: string }
  | { type: "cancelled"; conversationId: string; requestId: string };

export function updateRecalculation(
  state: RecalculationState,
  action: RecalculationAction,
): RecalculationState {
  if (state.conversationId !== action.conversationId) return state;

  if (action.type === "started") {
    return { ...state, pendingRequestId: action.requestId, error: null };
  }
  if (state.pendingRequestId !== action.requestId) return state;

  switch (action.type) {
    case "completed": {
      if (action.response.conversationId !== state.conversationId) return state;
      const responseId = action.response.assistantMessage.id;
      const exists = state.responses.some((response) => response.assistantMessage.id === responseId);
      return {
        ...state,
        responses: exists ? state.responses : [...state.responses, action.response],
        pendingRequestId: null,
        error: null,
      };
    }
    case "failed":
      return { ...state, pendingRequestId: null, error: action.error };
    case "cancelled":
      return { ...state, pendingRequestId: null, error: null };
  }
}
