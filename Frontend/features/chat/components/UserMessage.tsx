import type { MessageStatus } from "../types/chat.types";

interface UserMessageProps {
  content: string;
  status?: MessageStatus;
}

const statusLabels: Partial<Record<MessageStatus, string>> = {
  sending: "در حال ارسال...",
  sent: "ارسال شد",
  failed: "ارسال ناموفق؛ امکان تلاش مجدد وجود دارد",
};

export function UserMessage({
  content,
  status,
}: UserMessageProps) {
  return (
    <div
      dir="rtl"
      className="flex w-full justify-start"
    >
      <div className="flex max-w-[90%] min-w-0 flex-col items-start gap-1">
        <div
          className="
            min-w-0
            max-w-full
            rounded-[28px]
            border-2
            border-[var(--accent)]
            bg-[var(--composer-bg)]
            px-4
            py-2
            text-[var(--app-fg)]
          "
        >
          <p
            dir="auto"
            className="
              whitespace-pre-wrap
              [overflow-wrap:anywhere]
              text-right
              text-[15px]
              leading-7
            "
          >
            {content}
          </p>
        </div>

        {status && statusLabels[status] && (
          <span
            className={`px-2 text-[11px] ${
              status === "failed"
                ? "text-red-500"
                : "text-[var(--muted)]"
            }`}
            aria-live="polite"
          >
            {statusLabels[status]}
          </span>
        )}
      </div>
    </div>
  );
}

export default UserMessage;
