import MessageContent from "./MessageContent";
import SourceReference from "./SourceReference";
import type { Message } from "../types/chat.types";

interface AIMessageProps {
  message: Message;
}

export function AIMessage({
  message,
}: AIMessageProps) {
  return (
    <article
      dir="rtl"
      className="
        w-full
        min-w-0
        text-right
        text-[var(--app-fg)]
      "
      aria-label="پاسخ دستیار هوشمند"
    >
      <MessageContent content={message.content} />

      {message.sources && message.sources.length > 0 && (
        <SourceReference sources={message.sources} />
      )}
    </article>
  );
}

export default AIMessage;
