"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, FileText } from "lucide-react";
import type { ActivePdfFile } from "../types/file.types";

interface PdfUploadCardProps {
  file: ActivePdfFile | null;
  selectionError: string | null;
  isUploading: boolean;
  canRetry: boolean;
  onChooseFile: () => void;
  onRetry: () => void;
  onPreview: () => void;
  onRemove?: () => void;
  compact?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} کیلوبایت`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`;
}

export default function PdfUploadCard({
  file,
  selectionError,
  isUploading,
  canRetry,
  onChooseFile,
  onRetry,
  onPreview,
  onRemove,
}: PdfUploadCardProps) {
  const status = file?.status ?? "empty";
  const isMock = file?.mode === "mock";

  const [expanded, setExpanded] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const error = selectionError || file?.errorMessage;
  const busy = status === "uploading" || status === "processing";
  const visible = expanded || !!error || status === "failed";

  useEffect(() => {
    if (!expanded) return;
    function dismiss(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      if (!panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) {
        setExpanded(false);
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setExpanded(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [expanded]);

  const statusLabel = {
    empty: "انتخاب فایل",
    uploading: "در حال بارگذاری",
    processing: "در حال آماده‌سازی",
    ready: "فایل آماده است",
    failed: "آماده‌سازی ناموفق بود",
  }[status];

  return (
    <>
      {busy && <span className="signal-pdf-orbit" role="status" aria-label={statusLabel} />}
      <button
        type="button"
        className="signal-pdf-badge"
        ref={trigger}
        aria-expanded={visible}
        aria-controls={panelId}
        aria-label={`جزئیات PDF، ${statusLabel}`}
        onClick={() => setExpanded(!expanded)}
      >
        {error || status === "failed" ? <AlertCircle size={20} /> : <FileText size={20} />}
      </button>
      <div ref={panel} id={panelId} hidden={!visible} className="signal-pdf-bubble">
        <div className="signal-pdf-info" dir="rtl">
          <strong title={file?.name}>{file?.name || "انتخاب PDF"}</strong>
          <small>{busy ? statusLabel : file && formatFileSize(file.size)}{isMock && " · آزمایشی"}</small>
        </div>
        {status === "ready" && (
          <button type="button" aria-label="مشاهده PDF" onClick={() => {
            setExpanded(false);
            onPreview();
          }}>مشاهده</button>
        )}
        {status === "failed" && canRetry && (
          <button type="button" onClick={() => {
            setExpanded(false);
            onRetry();
          }}>تلاش مجدد</button>
        )}
        <button type="button" aria-label="انتخاب یا تغییر PDF" disabled={isUploading}
          onClick={() => {
            setExpanded(false);
            onChooseFile();
          }}>{file ? "تغییر" : "انتخاب"}</button>
        {file && onRemove && (
          <button type="button" className="signal-pdf-remove" aria-label="حذف پیوست" onClick={onRemove}>حذف</button>
        )}
        {error && <span className="signal-pdf-error" role="alert" dir="rtl">{error}</span>}
      </div>
    </>
  );
}
