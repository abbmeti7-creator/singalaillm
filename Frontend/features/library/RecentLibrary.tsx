"use client";

import { FileText } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { listLibraryFiles, type LibraryPage } from "./library.api";

export default function RecentLibrary({
  onPreview,
}: {
  onPreview: (fileId: string, name: string) => void;
}) {
  const [page, setPage] = useState<LibraryPage | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listLibraryFiles({ limit: 3, signal: controller.signal }).then(
      (result) => { if (!controller.signal.aborted) setPage(result); },
      () => { if (!controller.signal.aborted) setFailed(true); },
    );
    return () => controller.abort();
  }, []);

  return (
    <div id="signal-recent-library" className="flex flex-col gap-2 rounded-xl bg-[var(--app-bg)] px-3 py-2 text-xs">
      {failed && <p role="alert">دریافت جزوه‌ها انجام نشد.</p>}
      {!failed && !page && <p role="status">در حال دریافت جزوه‌ها…</p>}
      {page?.files.length === 0 && <p>جزوه‌ای ثبت نشده.</p>}
      {page?.files.slice(0, 3).map((file) => (
        <button key={file.fileId} type="button" title={file.fileName}
          className="flex min-w-0 items-center gap-2 py-1 text-start hover:underline disabled:opacity-60"
          disabled={file.status !== "ready"}
          onClick={() => onPreview(file.fileId, file.fileName)}>
          <FileText size={15} className="shrink-0" aria-hidden="true" />
          <span className="truncate" dir="auto">{file.fileName}</span>
          {file.status !== "ready" && <span className="shrink-0">
            {file.status === "processing" ? "در حال پردازش" : "ناموفق"}
          </span>}
        </button>
      ))}
      <Link className="py-1 underline underline-offset-4" href="/library">مشاهدهٔ همهٔ جزوه‌ها</Link>
    </div>
  );
}
