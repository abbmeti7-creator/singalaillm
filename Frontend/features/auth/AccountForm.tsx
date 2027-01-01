"use client";

import { CircleAlert, LockKeyhole, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { login, register, SessionApiError } from "./session.api";
import { validateRegistration } from "./registration.validation";
import SignalMark from "../SignalMark";
import "./account.css";

type Field = "email" | "password" | "confirmation";

export default function AccountForm({ mode }: { mode: "login" | "register" }) {
  const signup = mode === "register";
  const router = useRouter();
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  function enterChat(href: string) {
    if (!document.startViewTransition ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      router.replace(href);
      return;
    }

    const root = document.documentElement;
    if (root.hasAttribute("data-chat-entry")) return;
    root.setAttribute("data-chat-entry", "");
    const transition = document.startViewTransition(async () => {
      router.replace(href);
      await waitForChat();
    });
    const clearEntry = () => root.removeAttribute("data-chat-entry");
    void transition.finished.then(clearEntry, clearEntry);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;

    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get("email") ?? "");
    const password = String(values.get("password") ?? "");
    const validation = validateRegistration({ email, password });
    const fieldErrors: Partial<Record<Field, string>> = validation.valid ? {} : { ...validation.errors };
    if (signup && password !== values.get("confirmation")) {
      fieldErrors.confirmation = "تکرار رمز با رمز واردشده یکسان نیست.";
    }
    setErrors(fieldErrors);
    setNotice("");
    const firstError = Object.keys(fieldErrors)[0];
    if (firstError || !validation.valid) {
      if (firstError) (form.elements.namedItem(firstError) as HTMLInputElement | null)?.focus();
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    try {
      if (signup) {
        await register(validation.input, controller.signal);
      } else {
        await login(validation.input, controller.signal);
      }
      if (!controller.signal.aborted) {
        enterChat("/");
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      if (!signup && error instanceof SessionApiError && [400, 401].includes(error.status ?? 0)) {
        setErrors({ password: "ایمیل یا رمز درست نیست." });
      } else {
        setNotice(error instanceof SessionApiError ? error.message : "درخواست انجام نشد. دوباره تلاش کنید.");
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const fields: { name: Field; label: string; autoComplete: string }[] = [
    { name: "email", label: "ایمیل", autoComplete: "username" },
    { name: "password", label: "رمز", autoComplete: signup ? "new-password" : "current-password" },
  ];
  if (signup) fields.push({ name: "confirmation", label: "تکرار رمز", autoComplete: "new-password" });

  return (
    <main className="signal-account">
      <section className="signal-account-shell" aria-label={signup ? "ثبت‌نام" : "ورود"}>
        {!signup && <SignalMark />}
        <h1>خوش آمدید</h1>
        <form className="signal-account-form" onSubmit={submit} noValidate aria-busy={pending}>
          {fields.map(({ name, label, autoComplete }) => {
            const Icon = name === "email" ? Mail : LockKeyhole;
            const error = errors[name];
            return (
              <div className="signal-account-row" key={name}>
                <label className="signal-account-field">
                  <Icon aria-hidden="true" size={21} />
                  <input
                    name={name}
                    aria-label={label}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `account-error-${name}` : undefined}
                    placeholder={label}
                    type={name === "email" ? "email" : "password"}
                    autoComplete={autoComplete}
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    readOnly={pending}
                  />
                </label>
                {error && <span className="signal-account-error" id={`account-error-${name}`} role="alert">
                  <CircleAlert aria-hidden="true" size={18} />{error}
                </span>}
              </div>
            );
          })}
          {notice && <p className="signal-account-notice" role="alert">{notice}</p>}
          <button className="signal-account-submit" type="submit" disabled={pending}>
            {pending ? "در حال ارسال…" : signup ? "ثبت‌نام" : "ورود"}
          </button>
        </form>
        <button className="signal-account-google" type="button" disabled title="هنوز فعال نیست">
          ورود با گوگل
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 48 48">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.75 6c4.53-4.19 7.07-10.37 7.07-17.65Z" />
            <path fill="#FBBC05" d="M10.53 28.59a14.43 14.43 0 0 1 0-9.18l-7.97-6.19a24 24 0 0 0 0 21.56l7.97-6.19Z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.75-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.97 6.19C6.51 42.62 14.62 48 24 48Z" />
          </svg>
        </button>
        {!signup &&
          process.env.NODE_ENV === "development" &&
          process.env.NEXT_PUBLIC_CHAT_DEMO === "true" &&
          process.env.NEXT_PUBLIC_REQUIRE_ACCOUNT_SESSION !== "true" &&
          process.env.NEXT_PUBLIC_CHAT_MODE !== "api" &&
          process.env.NEXT_PUBLIC_FILE_UPLOAD_MODE !== "api" && (
            <p className="signal-account-switch">
              <Link
                href="/?entry=demo"
                onNavigate={(event) => {
                  event.preventDefault();
                  enterChat("/?entry=demo");
                }}
              >
                ورود آزمایشی به چت
              </Link>
            </p>
          )}
        <p className="signal-account-switch">
          {signup ? "قبلاً حساب ساختید؟" : "حساب کاربری ندارید؟"}{" "}
          <Link href={signup ? "/login" : "/register"}>{signup ? "ورود" : "ثبت‌نام"}</Link>
        </p>
      </section>
    </main>
  );
}

// Capture the destination after the saved conversation has been restored.
function waitForChat() {
  return new Promise<void>((resolve) => {
    const observer = new MutationObserver(check);
    const timeout = window.setTimeout(finish, 2500);
    function finish() {
      observer.disconnect();
      window.clearTimeout(timeout);
      resolve();
    }
    function check() {
      const composer = document.querySelector<HTMLElement>(".signal-app [data-signal-composer]");
      if (composer?.getClientRects().length) finish();
    }
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    check();
  });
}
