
interface UserMessageProps {
  content: string;
}

export default function UserMessage({
  content,
}: UserMessageProps) {
  return (
    <div
      dir="rtl"
      className="flex w-full justify-start"
    >
      <div
        className="
          min-w-0
          max-w-[90%]
          rounded-[24px]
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
            break-words
            text-right
            text-[15px]
            leading-7
          "
        >
          {content}
        </p>
      </div>
    </div>
  );
}
