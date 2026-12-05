
import { BookOpen, FileText } from "lucide-react";

import type { Source } from "../types/chat.types";

interface SourceReferenceProps {
  sources: Source[];
}

export default function SourceReference({
  sources,
}: SourceReferenceProps) {
  if (!sources.length) return null;

  return (
    <section
      dir="rtl"
      aria-label="منابع پاسخ"
      className="
        mt-6
        mb-4
        rounded-[22px]
        border
        border-[var(--accent)]
        bg-[var(--sidebar-bg)]
        p-4
        text-[var(--app-fg)]
      "
    >
      <div className="mb-4 flex items-center gap-2">
        <BookOpen size={19} />

        <h4 className="text-sm font-bold">
          منابع پاسخ
        </h4>

        <span className="ms-auto text-xs opacity-70">
          {sources.length} منبع
        </span>
      </div>

      <div className="flex flex-wrap gap-3">
        {sources.map((source, index) => (
          <div
            key={index}
            className="
              flex
              min-w-0
              items-center
              gap-2
              rounded-2xl
              border
              border-[var(--accent)]
              bg-[var(--attachment-bg)]
              px-3
              py-3
            "
          >
            <FileText size={18} className="shrink-0" />

            <div className="min-w-0">
              <p className="break-words text-xs leading-6">
                {source.section}
              </p>

              {typeof source.page === "number" && Number.isInteger(source.page) && source.page > 0 && (
                <p className="mt-1 text-[11px] opacity-70">
                  صفحه {source.page}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
