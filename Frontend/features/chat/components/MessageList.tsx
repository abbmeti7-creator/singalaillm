import { FileText } from "lucide-react";
import { UserMessage } from "./UserMessage";
import { AIMessage } from "./AIMessage";
import type { Message } from "../types/chat.types";

export default function MessageList({
  messages,
  conversationFileName,
  onResolve,
  resolveDisabled,
  onOpenSourcePage,
  conversationFileId,
}: {
  messages: Message[];
  conversationFileName?: string;
  onResolve?: (content: string) => boolean;
  resolveDisabled?: boolean;
  conversationFileId?: string | null;
  onOpenSourcePage?: (page: number) => void;
}) {
  const firstUserMessageId = messages.find((message) => message.role === "user")?.id;

  return (
    <div className="space-y-8">
      {messages.map((message) =>
        message.role === "user" ? (
          <div key={message.id} className="space-y-3">
            {conversationFileName &&
              message.id === firstUserMessageId && (
                <div dir="ltr" className="flex justify-start">
                  <button
                    type="button"
                    onClick={() => onOpenSourcePage?.(1)}
                    title={conversationFileName}
                    aria-label={`مشاهده فایل ${conversationFileName}`}
                    className="
                      flex w-64 max-w-full items-center gap-3
                      rounded-full border border-[var(--border)]
                      bg-[var(--composer-bg)] p-3
                      text-[var(--app-fg)]
                      transition-opacity hover:opacity-80
                    "
                  >
                    <span className="
                      grid h-10 w-10 shrink-0 place-items-center
                      rounded-xl bg-[var(--accent)]/10
                      text-[var(--accent)]
                    ">
                      <FileText size={23} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span
                        dir="auto"
                        className="block truncate text-right text-sm font-medium"
                      >
                        {conversationFileName}
                      </span>
                      <span className="
                        mt-1 block text-right text-xs
                        text-[var(--muted)]
                      ">
                        PDF · مشاهده فایل
                      </span>
                    </span>
                  </button>
                </div>
              )}

            <UserMessage
              content={message.content}
              status={message.status}
            />
          </div>
        ) : (
          <AIMessage
            key={message.id}
            message={message}
            onResolve={onResolve}
            resolveDisabled={resolveDisabled}
            onOpenSourcePage={onOpenSourcePage}
            conversationFileId={conversationFileId}
          />
        )
      )}
    </div>
  );
}
