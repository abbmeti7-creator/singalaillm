import { wait } from "../../../lib/abortable-delay";
import type { ChatRequest, ChatResponse } from "../types/chat.types";

// Local mock only. No PDF is read and no backend or OpenAI call is made.
// The response envelope follows the proposed API-04 example (backlog p.14).
const answerParts = [
  "**پاسخ آزمایشی رابط کاربری — از کتاب یا هوش مصنوعی دریافت نشده است.**\n\n",
  "## حل مرحله‌به‌مرحله\n\n",
  "### مرحله اول: مشخص کردن سیگنال‌ها\n\n",
  "ابتدا سیگنال ورودی را با x(t) و پاسخ ضربه سیستم را با h(t) مشخص می‌کنیم.\n\n",
  "### مرحله دوم: معکوس کردن و انتقال زمانی\n\n",
  String.raw`$$h(t-\tau)$$` + "\n\n",
  "### مرحله سوم: ضرب دو سیگنال\n\n",
  String.raw`$$x(\tau)h(t-\tau)$$` + "\n\n",
  "### مرحله چهارم: محاسبه انتگرال\n\n",
  String.raw`$$y(t)=\int_{-\infty}^{+\infty}x(\tau)h(t-\tau)d\tau$$` + "\n\n",
  "## جواب نهایی\n\n",
  String.raw`$$\boxed{y(t)=x(t)\ast h(t)}$$` + "\n\n",
  "این نمونه صرفاً برای تست نمایش فرمول و مراحل حل است؛ پاسخ واقعی به سؤال شما نیست.",
];

export async function requestMockMessage(
  conversationId: string,
  request: ChatRequest,
  options: { signal: AbortSignal; attempt: number },
): Promise<ChatResponse> {
  await wait(800, options.signal);

  // Explicit local QA trigger: first attempt fails, Retry succeeds.
  if (request.content.trim() === "[test-error]" && options.attempt === 0) {
    throw new Error("خطای آزمایشی دریافت پاسخ. برای بررسی Retry دوباره تلاش کنید.");
  }

  return {
    conversationId,
    userMessageId: request.clientMessageId,
    assistantMessage: {
      id: `mock-assistant-${request.clientMessageId}`,
      role: "assistant",
      status: "completed",
      content: answerParts.join(""),
      citations: [], // Never invent a source or page number.
    },
  };
}
