
import { AlertCircle, RefreshCw } from "lucide-react";

interface ChatErrorProps {
  message?: string;
  onRetry: () => void;
  onNewChat?: () => void;
  onEdit?: () => void;
  retrying?: boolean;
}

export default function ChatError({
  message = "دریافت پاسخ ناموفق بود. لطفاً دوباره تلاش کنید.",
  onRetry,
  onNewChat,
  onEdit,
  retrying = false,
}: ChatErrorProps) {
  if (retrying) {
    return (
      <div role="status" dir="rtl" className="mt-5 flex items-center gap-2 text-sm text-[var(--muted)]">
        <RefreshCw size={16} aria-hidden="true" className="motion-safe:animate-spin" />
        در حال تلاش مجدد برای دریافت پاسخ…
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      role="alert"
      className="mt-5 rounded-2xl border
                 border-red-500/25 bg-red-500/5 p-4"
    >
      <div className="flex items-start gap-3">

        <div className="shrink-0 rounded-xl
                        bg-red-500/10 p-2.5
                        text-red-400">
          <AlertCircle size={22} />
        </div>

        <div className="min-w-0 flex-1">

          <h3 className="font-bold text-red-400">
            خطا در دریافت پاسخ
          </h3>

          <p className="mt-2 text-sm leading-7
                        text-slate-400">
            {message}
          </p>

          <button
            type="button"
            onClick={onEdit ?? onNewChat ?? onRetry}
            className="mt-4 inline-flex items-center
                       gap-2 rounded-xl bg-indigo-600
                       px-4 py-2.5 text-sm font-medium
                       text-white transition
                       hover:bg-indigo-500
                       disabled:cursor-not-allowed
                       disabled:opacity-50"
          >
            {!onNewChat && !onEdit && <RefreshCw size={16} aria-hidden="true" />}
            {onEdit ? "ویرایش پیام" : onNewChat ? "گفت‌وگوی جدید" : "تلاش مجدد"}
          </button>

        </div>
      </div>
    </div>
  );
}
