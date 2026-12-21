import { getApiBaseUrl } from "../../../lib/api-base-url";
import { wait } from "../../../lib/abortable-delay";
import type {
  FileUploadMode,
  PdfStatusResult,
  UploadPdfResult,
} from "../types/file.types";

const MOCK_READY_AFTER_MS = 1_800;
const mockFiles = new Map<string, {
  fileName: string;
  readyAt: number;
  shouldFail: boolean;
}>();
const mockUploadAttempts = new Map<string, number>();

export function getFileUploadMode(): FileUploadMode {
  return process.env.NEXT_PUBLIC_FILE_UPLOAD_MODE === "api" ? "api" : "mock";
}

export function getMaxPdfSizeBytes(): number | null {
  const configuredMb = Number(process.env.NEXT_PUBLIC_MAX_PDF_SIZE_MB ?? "");
  if (!Number.isFinite(configuredMb) || configuredMb <= 0) return null;
  return Math.floor(configuredMb * 1024 * 1024);
}

export async function validatePdfFile(file: File): Promise<string | null> {
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return "فقط فایل PDF پذیرفته می‌شود. لطفاً یک فایل با پسوند .pdf انتخاب کنید.";
  }

  if (file.size <= 0) {
    return "فایل انتخاب‌شده خالی است. فایل دیگری انتخاب کنید.";
  }

  const maxBytes = getMaxPdfSizeBytes();
  if (maxBytes !== null && file.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    return `حجم فایل بیشتر از سقف مجاز ${maxMb} مگابایت است.`;
  }

  try {
    // Check the PDF signature in the first 1 KB; the server must repeat validation.
    const headerBytes = await file.slice(0, 1024).arrayBuffer();
    const header = new TextDecoder().decode(headerBytes);
    if (!header.includes("%PDF-")) {
      return "محتوای فایل با ساختار PDF مطابقت ندارد. لطفاً فایل PDF معتبر انتخاب کنید.";
    }
  } catch {
    return "امکان بررسی فایل وجود ندارد. لطفاً دوباره انتخاب کنید.";
  }

  return null;
}

function createId(): string {
  return globalThis.crypto?.randomUUID?.()
    ?? `mock-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function readResponse(response: Response): Promise<Record<string, unknown>> {
  const payload: unknown = await response.json().catch(() => ({}));
  if (!payload || typeof payload !== "object") return {};
  const root = payload as Record<string, unknown>;
  const data = root.data;
  return data && typeof data === "object" ? data as Record<string, unknown> : root;
}

async function requestPdfApi(
  url: string,
  options: RequestInit,
  signal: AbortSignal,
  timeoutMs: number,
) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener("abort", cancel, { once: true });
  if (signal.aborted) cancel();

  const timer = setTimeout(cancel, timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const payload = await readResponse(response);
    if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
    return { response, payload };
  } catch (error) {
    if (signal.aborted) throw error;
    if (controller.signal.aborted) {
      throw new Error("پاسخ سرویس PDF بیش از حد طول کشید. دوباره تلاش کنید.");
    }
    if (error instanceof TypeError) {
      throw new Error("ارتباط با سرویس PDF برقرار نشد. اتصال را بررسی و دوباره تلاش کنید.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

function getApiError(payload: Record<string, unknown>, status: number): string {
  const error = payload.error;
  if (error && typeof error === "object" && "message" in error
    && typeof error.message === "string") return error.message;
  if (typeof payload.message === "string") return payload.message;
  if (status === 404) return "فایل در سرور یافت نشد. در صورت نیاز PDF را دوباره انتخاب کنید.";
  if (status === 409) return "وضعیت فعلی فایل اجازه پردازش مجدد را نمی‌دهد.";
  if (status === 400) return "فایل ارسالی معتبر نیست.";
  if (status === 413) {
    const maxBytes = getMaxPdfSizeBytes();
    const maxMb = maxBytes === null ? null : Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    return maxMb === null
      ? "حجم فایل از سقف مجاز سرور بیشتر است."
      : `حجم فایل از سقف مجاز ${maxMb} مگابایت بیشتر است.`;
  }
  if (status === 429) return "تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.";
  if (status >= 500) return "سرور هنگام دریافت فایل با خطا مواجه شد. دوباره تلاش کنید.";
  return "بارگذاری فایل ناموفق بود. دوباره تلاش کنید.";
}

export async function uploadPdf(
  file: File,
  signal: AbortSignal,
): Promise<UploadPdfResult> {
  const mode = getFileUploadMode();

  if (mode === "mock") {
    // Demo only: file bytes are not uploaded, stored, or processed.
    await wait(700, signal);
    const fileId = createId();
    const attemptKey = `${file.name}:${file.size}`;
    const attempt = (mockUploadAttempts.get(attemptKey) ?? 0) + 1;
    mockUploadAttempts.set(attemptKey, attempt);
    mockFiles.set(fileId, {
      fileName: file.name,
      readyAt: Date.now() + MOCK_READY_AFTER_MS,
      // QA trigger: the first processing attempt fails, Retry succeeds.
      shouldFail: file.name.toLowerCase().includes("test-processing-error") && attempt === 1,
    });
    return {
      fileId,
      fileName: file.name,
      status: "processing",
      mode: "mock",
    };
  }

  const formData = new FormData();
  formData.append("file", file);

  const { response, payload } = await requestPdfApi(
    `${getApiBaseUrl()}/api/v1/files`,
    { method: "POST", body: formData, credentials: "include" },
    signal,
    90_000,
  );

  if (!response.ok) {
    throw new Error(getApiError(payload, response.status));
  }

  if (typeof payload.fileId !== "string" || typeof payload.fileName !== "string") {
    throw new Error("پاسخ سرویس آپلود با قرارداد API-01 مطابقت ندارد.");
  }

  const status = payload.status === "ready" ? "ready" : "processing";
  return {
    fileId: payload.fileId,
    fileName: payload.fileName,
    status,
    mode: "api",
  };
}

export async function getPdfStatus(
  fileId: string,
  signal: AbortSignal,
): Promise<PdfStatusResult> {
  if (getFileUploadMode() === "mock") {
    await wait(350, signal);
    const mockFile = mockFiles.get(fileId);
    if (!mockFile) {
      return {
        fileId,
        fileName: "",
        status: "failed",
        errorMessage: "وضعیت فایل آزمایشی در این نشست در دسترس نیست. فایل را دوباره انتخاب کنید.",
      };
    }

    const ready = Date.now() >= mockFile.readyAt;
    if (ready && mockFile.shouldFail) {
      return {
        fileId,
        fileName: mockFile.fileName,
        status: "failed",
        errorMessage: "خطای آزمایشی آماده‌سازی PDF؛ برای بررسی Retry دوباره تلاش کنید.",
      };
    }
    return {
      fileId,
      fileName: mockFile.fileName,
      status: ready ? "ready" : "processing",
    };
  }

  const { response, payload } = await requestPdfApi(
    `${getApiBaseUrl()}/api/v1/files/${encodeURIComponent(fileId)}`,
    { method: "GET", credentials: "include", cache: "no-store" },
    signal,
    15_000,
  );

  if (!response.ok) {
    throw new Error(getApiError(payload, response.status));
  }

  if (payload.fileId !== fileId || typeof payload.status !== "string") {
    throw new Error("پاسخ سرویس وضعیت فایل با قرارداد API-02 مطابقت ندارد.");
  }

  const status = payload.status;
  if (status !== "processing" && status !== "ready" && status !== "failed") {
    throw new Error(`وضعیت ناشناخته فایل از سرور دریافت شد: ${status}`);
  }

  return {
    fileId,
    fileName: typeof payload.fileName === "string" ? payload.fileName : "",
    status,
    errorMessage: typeof payload.errorMessage === "string" ? payload.errorMessage : undefined,
  };
}

// Recover the existing server file; only request Retry if the server says failed.
export async function retryPdfProcessing(
  fileId: string,
  signal: AbortSignal,
): Promise<UploadPdfResult> {
  if (getFileUploadMode() !== "api") {
    throw new Error("پردازش مجدد سرور فقط در حالت API در دسترس است.");
  }
  const current = await getPdfStatus(fileId, signal);
  if (current.status !== "failed") {
    return { fileId, fileName: current.fileName, status: current.status, mode: "api" };
  }

  const { response, payload } = await requestPdfApi(
    `${getApiBaseUrl()}/api/v1/files/${encodeURIComponent(fileId)}/retry`,
    { method: "POST", credentials: "include" },
    signal,
    15_000,
  );

  // Another request may already have restarted the file.
  if (response.status === 409) {
    const latest = await getPdfStatus(fileId, signal);
    if (latest.status !== "failed") {
      return { fileId, fileName: latest.fileName, status: latest.status, mode: "api" };
    }
  }
  if (!response.ok) throw new Error(getApiError(payload, response.status));
  if (payload.fileId !== fileId || typeof payload.fileName !== "string"
    || (payload.status !== "processing" && payload.status !== "ready")) {
    throw new Error("پاسخ پردازش مجدد فایل با قرارداد سرور مطابقت ندارد.");
  }
  return { fileId, fileName: payload.fileName, status: payload.status, mode: "api" };
}
