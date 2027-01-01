"use client";

import { useEffect, useRef, useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { submitMessageFeedback, type FeedbackCategory, type MessageFeedback } from "../services/feedback.api";

const categories: Record<FeedbackCategory, string> = {
  math_error: "خطای محاسباتی",
  source_error: "خطای منبع",
  method_error: "روش حل",
  format_error: "قالب پاسخ",
  plot_error: "خطای نمودار",
  other: "سایر",
};

export default function AnswerFeedback({ messageId }: { messageId: string }) {
  const [showCategories, setShowCategories] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>("other");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<MessageFeedback["rating"] | null>(null);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function submit(feedback: MessageFeedback) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setSaving(true);
    setError("");
    try {
      await submitMessageFeedback(messageId, feedback, controller.signal);
      if (controller.signal.aborted) return;
      setSaved(feedback.rating);
      setShowCategories(false);
    } catch {
      if (!controller.signal.aborted) setError("ثبت بازخورد انجام نشد. دوباره تلاش کنید.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  const control = "rounded-lg border border-[var(--border)] p-2 hover:bg-[var(--sidebar-bg)] aria-pressed:border-[var(--accent-strong)] disabled:opacity-50";
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs" aria-label="بازخورد پاسخ">
      <button className={control} type="button" aria-label="پاسخ مفید بود"
        aria-pressed={saved === "helpful"} disabled={saving} onClick={() => void submit({ rating: "helpful" })}>
        <ThumbsUp size={16} aria-hidden="true" />
      </button>
      <button className={control} type="button" aria-label="پاسخ مفید نبود"
        aria-pressed={saved === "unhelpful"} aria-expanded={showCategories} disabled={saving}
        onClick={() => setShowCategories((show) => !show)}>
        <ThumbsDown size={16} aria-hidden="true" />
      </button>
      {showCategories && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2">
            نوع مشکل
            <select className="rounded-lg border border-[var(--border)] bg-[var(--app-bg)] p-2"
              value={category} disabled={saving} onChange={(event) => setCategory(event.target.value as FeedbackCategory)}>
              {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button className={control} type="button" disabled={saving}
            onClick={() => void submit({ rating: "unhelpful", errorCategory: category })}>
            ثبت بازخورد
          </button>
        </div>
      )}
      {saving && <p role="status">در حال ثبت…</p>}
      {!saving && saved && !error && <p role="status">بازخورد ثبت شد.</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
