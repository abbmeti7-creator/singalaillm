"use client";

import {
  AlertCircle,
  CheckCircle2,
  FileText,
  LoaderCircle,
  RefreshCw,
  UploadCloud,
  X,
} from "lucide-react";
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
  compact = false,
}: PdfUploadCardProps) {
  const status = file?.status ?? "empty";
  const isMock = file?.mode === "mock";

  const statusLabel = {
    empty: "هنوز فایلی انتخاب نشده است",
    uploading: "در حال بارگذاری فایل...",
    processing: "در حال آماده‌سازی PDF...",
    ready: isMock ? "آماده در حالت آزمایشی" : "فایل آماده است",
    failed: "بارگذاری یا آماده‌سازی ناموفق بود",
  }[status];

  const statusIcon = status === "ready"
    ? <CheckCircle2 size={20} />
    : status === "failed"
      ? <AlertCircle size={20} />
      : status === "empty"
        ? <UploadCloud size={20} />
        : <LoaderCircle size={20} className="animate-spin" />;

  return (
    <section
      className={`signal-upload-card${compact ? " signal-upload-card-compact" : ""}`}
      aria-live="polite"
      aria-busy={isUploading}
    >
      {file && onRemove && (
        <button
          type="button"
          className="signal-attachment-remove"
          onClick={onRemove}
          title="حذف پیوست"
          aria-label="حذف پیوست"
        >
          <X size={13} />
        </button>
      )}

      <div className="signal-upload-card-main">
        <div className={`signal-upload-icon signal-upload-icon-${status}`}>
          {statusIcon}
        </div>

        <div className="signal-upload-copy">
          <div className="signal-upload-heading">
            <strong title={file?.name}>
              {file ? file.name : "کتاب یا جزوه PDF"}
            </strong>
            {isMock && file && (
              <span className="signal-upload-mode">حالت آزمایشی</span>
            )}
          </div>

          <p className="signal-upload-status">{statusLabel}</p>

          {file && (
            <p className="signal-upload-meta">
              {formatFileSize(file.size)} · یک PDF برای هر گفتگو
            </p>
          )}

          {selectionError && (
            <p className="signal-upload-error" role="alert">{selectionError}</p>
          )}

          {file?.errorMessage && (
            <p className="signal-upload-error" role="alert">{file.errorMessage}</p>
          )}

          {isMock && file && (
            <p className="signal-upload-note">
              فایل به سرور ارسال یا از نظر محتوایی پردازش نشده است؛ این وضعیت فقط برای تست رابط کاربری است.
            </p>
          )}
        </div>
      </div>

      <div className="signal-upload-actions">
        {status === "ready" && (
          <button
            type="button"
            className="signal-upload-secondary"
            aria-label="مشاهده PDF" title="مشاهده PDF"
            onClick={onPreview}
            disabled={isUploading}
          >
            <FileText size={15} />
            مشاهده PDF
          </button>
        )}
        {status === "failed" && (
          <button
            type="button"
            className="signal-upload-secondary"
            aria-label={canRetry ? "تلاش مجدد" : "انتخاب دوباره فایل"}
            title={canRetry ? "تلاش مجدد" : "انتخاب دوباره فایل"}
            onClick={canRetry ? onRetry : onChooseFile}
            disabled={isUploading}
          >
            <RefreshCw size={15} />
            {canRetry ? "تلاش مجدد" : "انتخاب دوباره فایل"}
          </button>
        )}

        <button
          type="button"
          className="signal-upload-primary"
          aria-label="انتخاب یا تغییر PDF" title="انتخاب یا تغییر PDF"
          onClick={onChooseFile}
          disabled={isUploading}
        >
          {file ? <FileText size={15} /> : <UploadCloud size={15} />}
          {file ? "تغییر PDF" : "انتخاب PDF"}
        </button>
      </div>
    </section>
  );
}
