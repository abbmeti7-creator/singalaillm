import { getApiBaseUrl } from "../../lib/api-base-url";

interface LoginCredentials {
  email: string;
  password: string;
}

export class SessionApiError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = "SessionApiError";
  }
}

async function submitSessionRequest(
  action: "login" | "logout" | "register",
  credentials?: LoginCredentials,
  signal?: AbortSignal,
): Promise<void> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new SessionApiError("نشانی سرویس حساب کاربری تنظیم نشده است.");

  const timeout = AbortSignal.timeout(10_000);
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/v1/auth/${action}`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      ...(credentials && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    if (timeout.aborted) {
      throw new SessionApiError("پاسخ سرویس حساب کاربری بیش از حد طول کشید.");
    }
    throw new SessionApiError("ارتباط با سرویس حساب کاربری برقرار نشد.");
  }

  if (response.ok || (action === "logout" && response.status === 401)) return;

  if (response.status === 429) {
    throw new SessionApiError("تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید.", response.status);
  }
  if (action === "login" && (response.status === 400 || response.status === 401)) {
    throw new SessionApiError("ورود انجام نشد. ایمیل و گذرواژه را بررسی کنید.", response.status);
  }
  const messages = {
    login: "ورود انجام نشد. دوباره تلاش کنید.",
    logout: "خروج انجام نشد. دوباره تلاش کنید.",
    register: "ثبت‌نام انجام نشد. اطلاعات را بررسی کنید یا دوباره تلاش کنید.",
  };
  throw new SessionApiError(messages[action], response.status);
}

export function login({ email, password }: LoginCredentials, signal?: AbortSignal): Promise<void> {
  return submitSessionRequest("login", { email: email.trim(), password }, signal);
}

export function logout(signal?: AbortSignal): Promise<void> {
  return submitSessionRequest("logout", undefined, signal);
}

export function register(credentials: LoginCredentials, signal?: AbortSignal): Promise<void> {
  return submitSessionRequest("register", credentials, signal);
}
