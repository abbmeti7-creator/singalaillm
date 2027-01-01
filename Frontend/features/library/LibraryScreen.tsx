"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getApiBaseUrl } from "../../lib/api-base-url";
import { listLibraryFiles, type LibraryPage } from "./library.api";

const statusText = {
  processing: "در حال پردازش",
  ready: "آماده",
  failed: "پردازش ناموفق",
};

export default function LibraryScreen() {
  const [request, setRequest] = useState({ offset: 0 });
  const [page, setPage] = useState<LibraryPage | null>(null);
  const [error, setError] = useState(false);

  function load(offset: number) {
    setPage(null);
    setError(false);
    setRequest({ offset });
  }

  useEffect(() => {
    const controller = new AbortController();
    listLibraryFiles({ offset: request.offset, signal: controller.signal }).then(
      (result) => { if (!controller.signal.aborted) setPage(result); },
      () => { if (!controller.signal.aborted) setError(true); },
    );
    return () => controller.abort();
  }, [request]);

  const baseUrl = getApiBaseUrl();
  return (
    <main dir="rtl" className="mx-auto flex max-w-3xl flex-col gap-5 px-5 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">جزوه‌های من</h1>
        <Link className="underline" href="/">بازگشت به چت</Link>
      </header>
      {error && (
        <div>
          <p role="alert">دریافت جزوه‌ها انجام نشد.</p>
          <button className="underline" type="button" onClick={() => load(request.offset)}>تلاش دوباره</button>
        </div>
      )}
      {!error && !page && <p role="status">در حال دریافت جزوه‌ها…</p>}
      {page && (
        <>
          {page.files.length === 0 && <p>جزوه‌ای در این صفحه نیست.</p>}
          <ul className="flex flex-col gap-3">
            {page.files.map((file) => (
              <li key={file.fileId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent)] p-4">
                <div className="min-w-0">
                  <p dir="auto" className="break-all font-semibold">{file.fileName}</p>
                  <p className="text-sm">{statusText[file.status]}</p>
                </div>
                {file.status === "ready" && baseUrl && (
                  <a className="underline" target="_blank" rel="noopener noreferrer"
                    aria-label={`مشاهدهٔ ${file.fileName}`}
                    href={`${baseUrl}/api/v1/files/${encodeURIComponent(file.fileId)}/content`}>
                    مشاهده PDF
                  </a>
                )}
              </li>
            ))}
          </ul>
          <nav aria-label="صفحه‌بندی جزوه‌ها" className="flex justify-between gap-4">
            <button className="underline disabled:opacity-40" type="button" disabled={!page.offset}
              onClick={() => load(Math.max(0, page.offset - page.limit))}>قبلی</button>
            <button className="underline disabled:opacity-40" type="button" disabled={page.offset + page.limit >= page.total}
              onClick={() => load(page.offset + page.limit)}>بعدی</button>
          </nav>
        </>
      )}
    </main>
  );
}
