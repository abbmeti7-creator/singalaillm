"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const PdfPagePreview = dynamic(
  () => import("./PdfPagePreview"),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-1 items-center justify-center">
        در حال بارگذاری PDF...
      </div>
    ),
  }
);
import {
  ChevronLeft,
  ChevronRight,
  FileSearch,
  UploadCloud,
  X,
} from "lucide-react";

interface PdfViewerModalProps {
  fileName: string;
  initialPage: number;
  pdfSource: string | File | null;
  onClose: () => void;
  onChooseFile: () => void;
}

export default function PdfViewerModal({
  fileName,
  initialPage,
  pdfSource,
  onClose,
  onChooseFile,
}: PdfViewerModalProps) {
  const [page, setPage] = useState(initialPage);
  const [pageInfo, setPageInfo] = useState<{
    source: string | File;
    count: number;
  } | null>(null);

  const numPages =
    pageInfo && pageInfo.source === pdfSource
      ? pageInfo.count
      : null;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);


  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 sm:p-6">
      <button
        type="button"
        aria-label="بستن نمایشگر PDF"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdf-viewer-title"
        dir="rtl"
        className="relative z-10 flex h-[min(92dvh,900px)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background)] text-[var(--app-fg)] shadow-2xl"
      >
        <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-[var(--border)] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <FileSearch size={20} className="shrink-0" />
            <div className="min-w-0">
              <h2 id="pdf-viewer-title" className="text-sm font-bold">
                نمایش PDF
              </h2>
              <p className="truncate text-xs opacity-70" title={fileName}>
                {fileName}
              </p>
            </div>
          </div>

          {pdfSource && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, Math.min(current - 1, numPages ?? current)))}
                disabled={page <= 1 || numPages === null}
                className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs transition hover:bg-[var(--sidebar-bg)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="flex items-center gap-1">
                  <ChevronRight size={15} />
                  صفحه قبل
                </span>
              </button>

              <label className="flex items-center gap-2 text-xs">
                صفحه
                <input
                  aria-label="شماره صفحه PDF"
                  type="number"
                  min={1}
                  max={numPages ?? undefined}
                  disabled={numPages === null}
                  step={1}
                  value={page}
                  onChange={(event) => {
                    const nextPage = Number(event.target.value);
                    if (Number.isSafeInteger(nextPage) &&
                      nextPage > 0 &&
                      numPages !== null &&
                      nextPage <= numPages) {
                      setPage(nextPage);
                    }
                  }}
                  className="w-16 rounded-lg border border-[var(--border)] bg-[var(--sidebar-bg)] px-2 py-2 text-center text-base text-[var(--app-fg)]"
                />
              </label>

              <button
                type="button"
                onClick={() => setPage((current) =>
                  Math.min(numPages ?? current, current + 1)
                )}
                disabled={numPages === null || page >= numPages}
                className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs transition hover:bg-[var(--sidebar-bg)]"
              >
                <span className="flex items-center gap-1">
                  صفحه بعد
                  <ChevronLeft size={15} />
                </span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-lg p-2 transition hover:bg-[var(--sidebar-bg)]"
          >
            <X size={20} />
          </button>
        </header>

        {pdfSource ? (
          <PdfPagePreview
            pdfSource={pdfSource}
            page={page}
            numPages={numPages}
            onPageCount={(count) =>
              setPageInfo({ source: pdfSource, count })
            }
          />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <FileSearch size={42} className="opacity-60" />
            <div className="max-w-lg space-y-2">
              <h3 className="text-base font-bold">
                فایل PDF در حافظه این نشست موجود نیست
              </h3>
              <p className="text-sm leading-7 opacity-75">
                برای بازکردن صفحه {initialPage}، همان فایل اصلی را دوباره انتخاب کنید.
                برای تطبیق اولیه، نام و حجم فایل باید با منبع این گفتگو یکسان باشد.
              </p>
            </div>
            <button
              type="button"
              onClick={onChooseFile}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-strong)] px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <UploadCloud size={17} />
              انتخاب PDF برای پیش‌نمایش
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
