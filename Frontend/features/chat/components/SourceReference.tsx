import { BookOpen, ExternalLink, FileText } from "lucide-react";

import type { Source } from "../types/chat.types";

interface SourceReferenceProps {
  sources: Source[];
  conversationFileId?: string | null;
  onOpenPage?: (page: number) => void;
}

export default function SourceReference({
  sources,
  conversationFileId,
  onOpenPage,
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
        {sources.map((source, index) => {
          const page = source.page;
          const validPage =
            typeof page === "number" &&
            Number.isSafeInteger(page) &&
            page > 0
              ? page
              : null;

          const matchesFile = !source.fileId || source.fileId === conversationFileId;

          return (
            <div
              key={`${source.section}-${validPage !== null ? validPage : "no-page"}-${index}`}
              className="
                flex
                min-w-0
                items-center
                gap-3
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
                <p className="text-xs leading-6 [overflow-wrap:anywhere]">
                  {source.section}
                </p>

                {source.quote && (
                  <blockquote className="mt-2 border-s-2 border-[var(--accent)] ps-3 text-xs leading-7 opacity-80 [overflow-wrap:anywhere]">
                    {source.quote}
                  </blockquote>
                )}

                {validPage === null && (
                  <p className="mt-2 text-[11px] opacity-60">
                    شماره صفحه در دسترس نیست
                  </p>
                )}

                {validPage !== null && (
                  onOpenPage && matchesFile ? (
                    <button
                      type="button"
                      onClick={() => onOpenPage(validPage)}
                      aria-label={`بازکردن صفحه ${validPage} در PDF`}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent)] px-2.5 py-1.5 text-[11px] font-semibold transition hover:bg-[var(--sidebar-bg)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-strong)]"
                    >
                      صفحه {validPage}
                      <ExternalLink size={12} />
                      بازکردن در PDF
                    </button>
                  ) : (
                    <p className="mt-1 text-[11px] opacity-70">
                      صفحه {validPage}
                    </p>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
