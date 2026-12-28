import { getApiBaseUrl } from "../../../lib/api-base-url";
import { mockExerciseAnswer } from "../../plots/signal-exercise";
import { wait } from "../../../lib/abortable-delay";
import type { ChatRequest, ChatResponse, Source } from "../types/chat.types";

export type ChatMode = "mock" | "api";

const answerParts = [
  "**پاسخ آزمایشی رابط کاربری — از کتاب یا هوش مصنوعی دریافت نشده است.**\n\n",
  "## حل مرحله‌به‌مرحله\n\n",
  "### مرحله اول: مشخص کردن سیگنال‌ها\n\n",
  "ابتدا سیگنال ورودی را با x(t) و پاسخ ضربه سیستم را با h(t) مشخص می‌کنیم.\n\n",
  "### مرحله دوم: معکوس کردن و انتقال زمانی\n\n",
  String.raw`$$
h(t-\tau)
$$` + "\n\n",
  "### مرحله سوم: ضرب دو سیگنال\n\n",
  String.raw`$$
x(\tau)h(t-\tau)
$$` + "\n\n",
  "### مرحله چهارم: محاسبه انتگرال\n\n",
  String.raw`$$
y(t)=\int_{-\infty}^{+\infty}x(\tau)h(t-\tau)d\tau
$$` + "\n\n",
  "## جواب نهایی\n\n",
  String.raw`$$
\boxed{y(t)=x(t)\ast h(t)}
$$` + "\n\n",
  "این نمونه صرفاً برای تست نمایش فرمول و مراحل حل است؛ پاسخ واقعی به سؤال شما نیست.",
];

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as JsonRecord
    : null;
}

function unwrapData(payload: JsonRecord): JsonRecord {
  return asRecord(payload.data) ?? payload;
}

async function readPayload(response: Response): Promise<JsonRecord> {
  const body: unknown = await response.json().catch(() => ({}));
  return asRecord(body) ?? {};
}

export class ChatHttpError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function getApiError(payload: JsonRecord, status: number): string {
  const nestedError = asRecord(payload.error);
  const code = typeof nestedError?.code === "string" ? nestedError.code : "";
  const message = typeof nestedError?.message === "string"
    ? nestedError.message
    : typeof payload.message === "string"
      ? payload.message
      : "";

  if (code === "FILE_NOT_READY") {
    return "فایل هنوز آماده نشده است. پس از آماده‌شدن PDF دوباره تلاش کنید.";
  }
  if (code === "RATE_LIMITED" || status === 429) {
    return message || "تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.";
  }
  if (status === 401 || status === 403) {
    return "نشست شما معتبر نیست یا اجازه دسترسی به این گفتگو را ندارید. صفحه را تازه‌سازی کنید.";
  }
  if (status === 404) {
    return "گفتگو یا فایل موردنظر در سرور پیدا نشد.";
  }
  if (status === 409) {
    return message || "درخواست با وضعیت فعلی گفتگو سازگار نیست.";
  }
  if (status === 502 || status === 504 || status >= 500) {
    return "سرور هنگام تولید پاسخ با مشکل مواجه شد. دوباره تلاش کنید.";
  }
  if (status === 400) {
    return message || "اطلاعات ارسالی معتبر نیست.";
  }

  return message || "ارسال پیام ناموفق بود. دوباره تلاش کنید.";
}

function parseCitations(value: unknown): Source[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item): Source[] => {
    const citation = asRecord(item);
    if (!citation) return [];

    const section =
      typeof citation.section === "string"
        ? citation.section.trim()
        : "";

    const fileName =
      typeof citation.fileName === "string"
        ? citation.fileName.trim()
        : "";

    const title = section || fileName;
    if (!title) return [];

    const quote =
      typeof citation.quote === "string"
        ? citation.quote.trim()
        : "";

    const page = citation.page;
    const validPage =
      typeof page === "number" &&
      Number.isSafeInteger(page) &&
      page > 0
        ? page
        : null;

    return [{
      section: title,
      ...(typeof citation.fileId === "string" && citation.fileId ? { fileId: citation.fileId } : {}),
      page: validPage,
      ...(quote ? { quote } : {}),
    }];
  });
}

async function fetchApi(
  url: string,
  init: RequestInit,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<{ response: Response; payload: JsonRecord }> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener("abort", cancel, { once: true });
  if (signal.aborted) cancel();

  const timer = setTimeout(cancel, timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const payload = await readPayload(response);
    if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
    return { response, payload };
  } catch (error) {
    if (signal.aborted) throw error;
    if (controller.signal.aborted) {
      throw new Error("پاسخ سرویس گفتگو بیش از حد طول کشید. دوباره تلاش کنید.");
    }
    throw new Error(
      "ارتباط با سرور برقرار نشد. آدرس API و در دسترس بودن Backend را بررسی کنید."
    );
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

function parseChatResponse(
  payload: JsonRecord,
  expectedConversationId: string,
): ChatResponse {
  const data = unwrapData(payload);
  const assistant = asRecord(data.assistantMessage);

  if (
    typeof data.conversationId !== "string" ||
    data.conversationId !== expectedConversationId ||
    typeof data.userMessageId !== "string" ||
    !assistant ||
    typeof assistant.id !== "string" ||
    assistant.role !== "assistant" ||
    assistant.status !== "completed" ||
    typeof assistant.content !== "string"
  ) {
    throw new Error("پاسخ سرویس چت با قرارداد پیشنهادی API-04 مطابقت ندارد.");
  }

  if (!assistant.content.trim()) {
    throw new Error("سرویس چت پاسخ قابل‌نمایشی برنگرداند. لطفاً دوباره تلاش کنید.");
  }

  return {
    conversationId: data.conversationId,
    userMessageId: data.userMessageId,
    assistantMessage: {
      id: assistant.id,
      role: "assistant",
      status: "completed",
      content: assistant.content,
      citations: parseCitations(assistant.citations),
    },
  };
}

export function getChatMode(): ChatMode {
  return process.env.NEXT_PUBLIC_CHAT_MODE === "api" ? "api" : "mock";
}

export async function createConversation(
  fileId: string,
  signal: AbortSignal,
): Promise<{ conversationId: string; fileId: string }> {
  const { response, payload } = await fetchApi(`${getApiBaseUrl()}/api/v1/conversations`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileId }),
  }, signal, 15_000);
  const data = unwrapData(payload);

  if (!response.ok) {
    throw new ChatHttpError(getApiError(payload, response.status), response.status);
  }

  if (
    typeof data.conversationId !== "string" ||
    typeof data.fileId !== "string" ||
    data.fileId !== fileId
  ) {
    throw new Error("پاسخ ایجاد گفتگو با قرارداد پیشنهادی API-03 مطابقت ندارد.");
  }

  return {
    conversationId: data.conversationId,
    fileId: data.fileId,
  };
}

export async function requestChatMessage(
  conversationId: string,
  request: ChatRequest,
  signal: AbortSignal,
): Promise<ChatResponse> {
  const { response, payload } = await fetchApi(
    `${getApiBaseUrl()}/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: request.content,
        clientMessageId: request.clientMessageId,
      }),
    },
    signal,
    // Allow time for the backend’s default AI timeout and retries.
    390_000,
  );

  if (!response.ok) {
    throw new ChatHttpError(getApiError(payload, response.status), response.status);
  }

  return parseChatResponse(payload, conversationId);
}

// Local mock only. No PDF is read and no backend or OpenAI call is made.
export async function requestMockMessage(
  conversationId: string,
  request: ChatRequest,
  options: { signal: AbortSignal; attempt: number },
): Promise<ChatResponse> {
  await wait(800, options.signal);

  const exerciseAnswer = mockExerciseAnswer(request.content);
  if (exerciseAnswer !== null) {
    return {
      conversationId,
      userMessageId: request.clientMessageId,
      assistantMessage: {
        id: `mock-assistant-${request.clientMessageId}`,
        role: "assistant",
        status: "completed",
        content: exerciseAnswer,
        citations: [],
      },
    };
  }

  // Explicit local QA trigger: first attempt fails, Retry succeeds.
  if (request.content.trim() === "[test-error]" && options.attempt === 0) {
    throw new Error("خطای آزمایشی دریافت پاسخ. برای بررسی Retry دوباره تلاش کنید.");
  }

if (request.content.trim() === "[test-citation]") {
  return {
    conversationId,
    userMessageId: request.clientMessageId,
    assistantMessage: {
      id: `mock-assistant-${request.clientMessageId}`,
      role: "assistant",
      status: "completed",
      content: "این ارجاع فقط برای آزمایش بازشدن صفحه در PDF Viewer است و از محتوای فایل استخراج نشده است.",
      citations: [
        {
          section: "ارجاع آزمایشی برای بررسی PDF Viewer",
          page: 3,
        },
      ],
    },
  };
}

if (request.content.trim() === "[test-plot]") {
  const plotContent = [
    "نمودارهای زیر با داده‌های آزمایشی ساخته شده‌اند.",
    "```signal-plot",
    JSON.stringify({
      kind: "continuous",
      title: "موج سینوسی آزمایشی",
      samples: Array.from({ length: 81 }, (_, index) => {
        const x = -4 + index * 0.1;
        return { x, y: Math.sin(x * Math.PI) };
      }),
    }, null, 2),
    "```",
    "```signal-plot",
    JSON.stringify({
      kind: "discrete",
      title: "دنباله گسسته آزمایشی",
      samples: [
        { x: -3, y: -1 },
        { x: -2, y: -0.5 },
        { x: -1, y: 0.5 },
        { x: 0, y: 1 },
        { x: 1, y: 0.5 },
        { x: 2, y: -0.5 },
        { x: 3, y: -1 },
      ],
    }, null, 2),
    "```",
    "این نمودارها صرفاً برای تست رابط کاربری هستند.",
  ].join("\n\n");

  return {
    conversationId,
    userMessageId: request.clientMessageId,
    assistantMessage: {
      id: `mock-assistant-${request.clientMessageId}`,
      role: "assistant",
      status: "completed",
      content: plotContent,
      citations: [],
    },
  };
}


  return {
    conversationId,
    userMessageId: request.clientMessageId,
    assistantMessage: {
      id: `mock-assistant-${request.clientMessageId}`,
      role: "assistant",
      status: "completed",
      content: answerParts.join(""),
      citations: [],
    },
  };
}
