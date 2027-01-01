"use client";

import { LogOut, UserRound } from "lucide-react";
import { useRef, useState } from "react";
import { logout, SessionApiError } from "./session.api";
import "./account-menu.css";

export default function AccountMenu({ demo = false }: { demo?: boolean }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (!demo) await logout(AbortSignal.timeout(5_000));
    } catch (cause) {
      setError(cause instanceof SessionApiError ? cause.message : "خروج انجام نشد. دوباره تلاش کنید.");
      pending.current = false;
      setBusy(false);
      return;
    }
    if (menu.current) menu.current.open = false;
    window.location.replace("/login");
  }

  return (
    <details className="signal-account-menu" dir="rtl" ref={menu} onKeyDown={(event) => {
      if (event.key !== "Escape" || !menu.current?.open) return;
      menu.current.open = false;
      trigger.current?.focus();
    }}>
      <summary aria-label="منوی حساب کاربری" ref={trigger}>
        <UserRound size={20} aria-hidden="true" />
        <span className="signal-account-menu-label">حساب کاربری</span>
      </summary>
      <div className="signal-account-menu-panel">
        <p>حساب کاربری</p>
        <button type="button" disabled={busy} onClick={() => void signOut()}>
          <LogOut size={17} aria-hidden="true" />
          خروج از حساب
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  );
}
