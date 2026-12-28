"use client";

import { CircleAlert, LockKeyhole, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { login, register, SessionApiError } from "./session.api";
import { validateRegistration } from "./registration.validation";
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
      if (!controller.signal.aborted) router.replace(signup ? "/login" : "/");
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
          ورود با گوگل <b aria-hidden="true">G</b>
        </button>
        <p className="signal-account-switch">
          {signup ? "قبلاً حساب ساختید؟" : "حساب کاربری ندارید؟"}{" "}
          <Link href={signup ? "/login" : "/register"}>{signup ? "ورود" : "ثبت‌نام"}</Link>
        </p>
      </section>
    </main>
  );
}
