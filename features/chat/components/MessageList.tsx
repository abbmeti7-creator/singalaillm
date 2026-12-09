import { UserMessage } from "./UserMessage";
import { AIMessage } from "./AIMessage";
import type { Message } from "../types/chat.types";

export default function MessageList({
  messages,
  onResolve,
  resolveDisabled,
  onOpenSourcePage,
}: {
  messages: Message[];
  onResolve?: (content: string) => boolean;
  resolveDisabled?: boolean;
  onOpenSourcePage?: (page: number) => void;
}) {
  return (
    <div className="space-y-8">
      {messages.map((message) =>
        message.role === "user" ? (
          <UserMessage
            key={message.id}
            content={message.content}
            status={message.status}
          />
        ) : (
          <AIMessage
            key={message.id}
            message={message}
            onResolve={onResolve}
            resolveDisabled={resolveDisabled}
            onOpenSourcePage={onOpenSourcePage}
          />
        )
      )}
    </div>
  );
}
