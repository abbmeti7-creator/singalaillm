import { UserMessage } from "./UserMessage";
import { AIMessage } from "./AIMessage";
import type { Message } from "../types/chat.types";

export default function MessageList({
  messages,
}: {
  messages: Message[];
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
          />
        )
      )}
    </div>
  );
}
