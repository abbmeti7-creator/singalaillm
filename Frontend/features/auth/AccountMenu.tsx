"use client";

import { LogOut, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { logout, SessionApiError } from "./session.api";
import "./account-menu.css";

export default function AccountMenu({ demo = false }: { demo?: boolean }) {
  const router = useRouter();
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    if (pending.current || document.documentElement.hasAttribute("data-chat-entry")) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (!demo) await logout();
    } catch (cause) {
      setError(cause instanceof SessionApiError ? cause.message : "خروج انجام نشد. دوباره تلاش کنید.");
      pending.current = false;
      setBusy(false);
      return;
    }
    if (menu.current) menu.current.open = false;

    const navigate = () => router.replace("/login");
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      navigate();
      return;
    }
    const root = document.documentElement;
    root.setAttribute("data-chat-exit", "");
    const transition = document.startViewTransition(async () => {
      navigate();
      await new Promise<void>((resolve) => {
        const observer = new MutationObserver(check);
        const timer = window.setTimeout(finish, 2200);
        function finish() {
          observer.disconnect();
          window.clearTimeout(timer);
          resolve();
        }
        function check() {
          if (document.querySelector(".signal-account-shell")?.getClientRects().length) finish();
        }
        observer.observe(document.body, { childList: true, subtree: true, attributes: true });
        check();
      });
    });
    const cleanup = () => root.removeAttribute("data-chat-exit");
    void transition.finished.then(cleanup, cleanup);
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
          {busy ? "در حال خروج…" : "خروج از حساب"}
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  );
}
