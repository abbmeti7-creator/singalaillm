import { getApiBaseUrl } from "../../../lib/api-base-url";

type FeedbackCategory = "math" | "citation" | "other";

/** This payload is provisional pending the S2-BE-14 feedback DTO. */
type MessageFeedback =
  | { rating: "positive" }
  | { rating: "negative"; category: FeedbackCategory };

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
