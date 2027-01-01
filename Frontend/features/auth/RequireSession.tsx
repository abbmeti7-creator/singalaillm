"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { getApiBaseUrl } from "../../lib/api-base-url";

type SessionStatus = "checking" | "active" | "signed-out" | "unavailable";

const sessionCheckInterval = 60_000;

export default function RequireSession({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<SessionStatus>("checking");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const lifetime = new AbortController();
    let pending = false;
    const baseUrl = getApiBaseUrl();

    async function checkSession() {
      if (pending || lifetime.signal.aborted) return;
      if (!baseUrl) {
        setStatus("unavailable");
        return;
      }
      pending = true;
      try {
        const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
          credentials: "include",
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(10_000)]),
        });
        if (lifetime.signal.aborted) return;
        if (response.status === 401) {
          setStatus("signed-out");
        } else {
          const isJson = response.headers.get("content-type")?.includes("application/json");
          setStatus(response.ok && isJson ? "active" : "unavailable");
        }
      } catch {
        if (!lifetime.signal.aborted) setStatus("unavailable");
      } finally {
        pending = false;
      }
    }

    function checkVisibleSession() {
      if (!document.hidden) void checkSession();
    }

    void checkSession();
    const interval = window.setInterval(checkVisibleSession, sessionCheckInterval);
    document.addEventListener("visibilitychange", checkVisibleSession);
    return () => {
      lifetime.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", checkVisibleSession);
    };
  }, [retry]);

  useEffect(() => {
    if (status === "signed-out") router.replace("/login");
  }, [router, status]);

  if (status === "active") return children;

  const message = {
    checking: "در حال بررسی نشست…",
    "signed-out": "در حال انتقال به صفحهٔ ورود…",
    unavailable: "بررسی نشست ممکن نبود. دوباره تلاش کنید.",
  }[status];

  return (
    <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center" dir="rtl">
      <p role="status">{message}</p>
      {status === "signed-out" && <Link href="/login">ورود به حساب</Link>}
      {status === "unavailable" && (
        <button
          type="button"
          className="mx-auto rounded-full border border-[var(--accent)] px-4 py-2"
          onClick={() => {
            setStatus("checking");
            setRetry((previous) => previous + 1);
          }}
        >
          بررسی دوبارهٔ نشست
        </button>
      )}
    </main>
  );
}
