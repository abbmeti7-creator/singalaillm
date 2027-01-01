"use client";

import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";

import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

const protectedPdfOptions = { withCredentials: true };

interface PdfPagePreviewProps {
  pdfSource: string | File;
  page: number;
  numPages: number | null;
  onPageCount: (count: number) => void;
}

export default function PdfPagePreview({
  pdfSource,
  page,
  numPages,
  onPageCount,
}: PdfPagePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateWidth = () => {
      setWidth(Math.max(0, container.clientWidth - 24));
    };

    const observer = new ResizeObserver(updateWidth);

    observer.observe(container);
    updateWidth();

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    containerRef.current?.scrollTo({ top: 0 });
  }, [page]);

  return (
    <div
      ref={containerRef}
      dir="ltr"
      className="min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain bg-neutral-200 p-3 [scrollbar-gutter:stable]"
    >
      <div className="mx-auto w-fit max-w-full">
        <Document
          file={pdfSource}
          options={typeof pdfSource === "string" ? protectedPdfOptions : undefined}
          onLoadSuccess={({ numPages }) => onPageCount(numPages)}
          loading="در حال بارگذاری PDF..."
          error="خطا در نمایش فایل PDF"
        >
          {numPages !== null &&
            (!Number.isSafeInteger(page) || page < 1 || page > numPages) && (
              <div dir="rtl" role="alert"
                className="rounded-xl bg-white p-5 text-center text-sm text-neutral-700">
                صفحه {page} در این فایل وجود ندارد.
                این PDF دارای {numPages} صفحه است.
              </div>
            )}

          {width > 0 && numPages !== null &&
            Number.isSafeInteger(page) &&
            page >= 1 && page <= numPages && (
            <Page
              pageNumber={page}
              width={width}
              renderTextLayer={true}
              renderAnnotationLayer={true}
              className="shadow-sm"
            />
          )}
        </Document>
      </div>
    </div>
  );
}
