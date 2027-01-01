import { getApiBaseUrl } from "../../../lib/api-base-url";

export type FeedbackCategory = "math_error" | "source_error" | "method_error" | "format_error" | "plot_error" | "other";

export type MessageFeedback =
  | { rating: "helpful" }
  | { rating: "unhelpful"; errorCategory: FeedbackCategory };

export class FeedbackApiError extends Error {
  constructor(public readonly status: number) {
    super("ثبت بازخورد ناموفق بود. دوباره تلاش کنید.");
    this.name = "FeedbackApiError";
  }
}

export async function submitMessageFeedback(
  messageId: string,
  feedback: MessageFeedback,
  signal?: AbortSignal,
): Promise<void> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new Error("نشانی سرویس بازخورد تنظیم نشده است.");
  if (!messageId.trim() || messageId === "." || messageId === "..") {
    throw new Error("شناسهٔ پیام معتبر نیست.");
  }

  const timeout = AbortSignal.timeout(10_000);
  const response = await fetch(`${baseUrl}/api/v1/messages/${encodeURIComponent(messageId)}/feedback`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(feedback),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new FeedbackApiError(response.status);
}
