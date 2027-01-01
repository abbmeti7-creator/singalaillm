
"use client";

import { useState, useEffect, useRef } from "react";
import type { ChangeEvent } from "react";

import {
  AudioWaveform,
  MessageCirclePlus,
  SquarePlus,
  Moon,
  Sun,
} from "lucide-react";

import ChatInput from "./ChatInput";
import ChatError from "./ChatError";
import MessageList from "./MessageList";

import type { Message } from "../types/chat.types";

const answerParts = [
  "## حل مرحله‌به‌مرحله\n\n",
  "### مرحله اول: مشخص کردن سیگنال‌ها\n\n",
  "ابتدا سیگنال ورودی را با x(t) و پاسخ ضربه سیستم را با h(t) مشخص می‌کنیم.\n\n",
  "### مرحله دوم: معکوس کردن و انتقال زمانی\n\n",
  "سیگنال h را نسبت به محور زمان معکوس می‌کنیم و سپس به اندازه t انتقال می‌دهیم.\n\n",
  String.raw`$$h(t-\tau)$$` + "\n\n",
  "### مرحله سوم: ضرب دو سیگنال\n\n",
  "سیگنال ورودی را در سیگنال معکوس و انتقال‌یافته ضرب می‌کنیم:\n\n",
  String.raw`$$x(\tau)h(t-\tau)$$` + "\n\n",
  "### مرحله چهارم: محاسبه انتگرال\n\n",
  "برای به دست آوردن خروجی سیستم، حاصل‌ضرب را نسبت به متغیر τ انتگرال می‌گیریم:\n\n",
  String.raw`$$y(t)=\int_{-\infty}^{+\infty}x(\tau)h(t-\tau)d\tau$$` + "\n\n",
  "## جواب نهایی\n\n",
  "خروجی سیستم خطی و تغییرناپذیر با زمان از رابطه کانولوشن به دست می‌آید:\n\n",
  String.raw`$$\boxed{y(t)=x(t)\ast h(t)}$$` + "\n\n",
  "**نکته:** این پاسخ آزمایشی است و هنوز از Backend دریافت نمی‌شود.",
];

const recentConversations = [
  "فصل اول درس سیگنال",
  "فصل دوم درس سیگنال",
  "کوییز استاد کاظمی",
  "فصل سوم و چهارم سیگنال",
];

export default function ChatContainer() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = localStorage.getItem("signal-ai-theme");

    const initial =
      saved === "light" || saved === "dark"
        ? saved
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";

    setTheme(initial);
    document.documentElement.dataset.theme = initial;
    document.documentElement.style.colorScheme = initial;
  }, []);

  function handleToggleTheme() {
    const next = theme === "dark" ? "light" : "dark";

    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;

    localStorage.setItem("signal-ai-theme", next);
  }
  const [libraryFiles, setLibraryFiles] = useState<string[]>([]);

  const [failedRequest, setFailedRequest] = useState<{
    content: string;
    assistantId: string;
  } | null>(null);

  const chatRef = useRef<HTMLElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const followRef = useRef(true);

  // Auto scroll
  useEffect(() => {
    if (!followRef.current) return;

    const frame = requestAnimationFrame(() => {
      const container = chatRef.current;

      container?.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [messages, isLoading, errorMessage]);

  // Clear timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  // New chat
  function handleNewChat() {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setMessages([]);
    setIsLoading(false);
    setErrorMessage(null);
    setFailedRequest(null);
    setSidebarOpen(false);

    followRef.current = true;
  }

  // Library file selection
  function handleLibrarySelection(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(event.target.files ?? []);

    if (files.length) {
      setLibraryFiles((previous) => [
        ...previous,
        ...files.map((file) => file.name),
      ]);
    }

    event.target.value = "";
  }

  // Mock AI response
  function runMockRequest(content: string, assistantId: string) {
    if (isLoading) return;

    setIsLoading(true);
    setErrorMessage(null);

    timerRef.current = setTimeout(() => {
      setFailedRequest(null);

      setMessages((previous) => [
        ...previous,
        {
          id: assistantId,
          role: "assistant",
          content: "",
        },
      ]);

      let index = 0;
      let currentContent = "";

      function showNextPart() {
        currentContent += answerParts[index];

        const nextContent = currentContent;
        index++;

        const isFinished = index >= answerParts.length;

        setMessages((previous) =>
          previous.map((message) =>
            message.id === assistantId
              ? {
                  ...message,
                  content: nextContent,
                  sources: isFinished
                    ? [
                        {
                          section: "منبع آزمایشی — کانولوشن پیوسته",
                        },
                        {
                          section: "منبع آزمایشی — کانولوشن گسسته",
                        },
                      ]
                    : undefined,
                }
              : message
          )
        );

        if (isFinished) {
          setIsLoading(false);
          timerRef.current = null;
          return;
        }

        timerRef.current = setTimeout(showNextPart, 450);
      }

      showNextPart();
    }, 800);
  }

  // Send message
  function handleSend(content: string) {
    if (!content.trim() || isLoading) return;

    followRef.current = true;

    // Open sidebar after sending first message
    setSidebarOpen(true);

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: content.trim(),
    };

    const assistantId = crypto.randomUUID();

    setMessages((previous) => [...previous, userMessage]);

    setFailedRequest(null);
    setErrorMessage(null);

    runMockRequest(content.trim(), assistantId);
  }

  // Retry
  function handleRetry() {
    if (!failedRequest || isLoading) return;

    runMockRequest(
      failedRequest.content,
      failedRequest.assistantId
    );
  }

  return (
    <main
      dir="rtl"
      className="signal-app flex h-dvh w-full overflow-hidden"
    >
      {/* MOBILE SIDEBAR OVERLAY */}

      {sidebarOpen && (
        <button
          type="button"
          aria-label="بستن منو"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-10 bg-black/25 md:hidden"
        />
      )}

      {/* SIDEBAR */}

      {sidebarOpen && (
        <aside className="signal-sidebar relative z-20 flex h-full w-[270px] shrink-0 flex-col px-5 py-6 max-md:absolute max-md:inset-y-0 max-md:right-0 max-md:w-[min(270px,84vw)]">

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="signal-brand flex items-center gap-3"
          >
            <AudioWaveform size={24} />
            <span>سیگنال ای آی</span>
          </button>

          <nav className="mt-8 flex flex-col gap-3">

            <button
              type="button"
              onClick={handleNewChat}
              className="signal-sidebar-action"
            >
              <MessageCirclePlus size={23} />
              <span>گفت و گوی جدید</span>
            </button>

            <button
              type="button"
              onClick={() => libraryInputRef.current?.click()}
              className="signal-sidebar-action"
            >
              <SquarePlus size={23} />
              <span>جزوه ها</span>
            </button>

          </nav>

          {/* LIBRARY FILES */}

          {libraryFiles.length > 0 && (
            <div className="mt-4 flex flex-col gap-2">
              {libraryFiles.map((file, index) => (
                <p
                  key={`${file}-${index}`}
                  className="truncate text-xs"
                >
                  {file}
                </p>
              ))}
            </div>
          )}

          {/* CONVERSATION HISTORY */}

          <div className="mt-8">

            <h3 className="signal-history-heading">
              گفت و گو ها
            </h3>

            <div className="mt-3 flex flex-col gap-2">
              {recentConversations.map((title) => (
                <p
                  key={title}
                  className="signal-history-item"
                >
                  {title}
                </p>
              ))}
            </div>

          </div>

        </aside>
      )}

      {/* MAIN CONTENT */}

      <div className="signal-main relative flex min-w-0 flex-1 flex-col">

        <input
          ref={libraryInputRef}
          type="file"
          accept=".pdf,application/pdf"
          multiple
          className="hidden"
          onChange={handleLibrarySelection}
        />

        {/* COLLAPSED SIDEBAR */}

        {!sidebarOpen && (
          <div className="signal-collapsed-rail">

            <button
              type="button"
              title="باز کردن منو"
              onClick={() => setSidebarOpen(true)}
            >
              <AudioWaveform size={24} />
            </button>

            <button
              type="button"
              title="گفت و گوی جدید"
              onClick={handleNewChat}
            >
              <MessageCirclePlus size={24} />
            </button>

            <button
              type="button"
              title="جزوه ها"
              onClick={() => libraryInputRef.current?.click()}
            >
              <SquarePlus size={24} />
            </button>

          </div>
        )}

        {/* WELCOME SCREEN */}

        {messages.length === 0 ? (

          <section className="signal-welcome flex min-h-0 flex-1 items-center justify-center px-5">

            <div className="flex w-full max-w-[700px] flex-col items-center gap-10">

              <h1 className="signal-welcome-title">
                سلام! در خدمتم.
              </h1>

              <div className="w-full max-w-[650px]">
                <ChatInput
                  variant="welcome"
                  onSend={handleSend}
                  disabled={isLoading}
                />
              </div>

            </div>

          </section>

        ) : (

          <>
            {/* MESSAGES */}

            <section
              ref={chatRef}
              aria-label="گفتگو"
              onWheel={(event) => {
                if (event.deltaY < 0) {
                  followRef.current = false;
                }

                if (event.deltaY > 0) {
                  const container = chatRef.current;

                  if (
                    container &&
                    container.scrollHeight -
                      container.scrollTop -
                      container.clientHeight < 100
                  ) {
                    followRef.current = true;
                  }
                }
              }}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
            >

              <div className="mx-auto w-full max-w-[760px] px-5 pt-6 pb-4">

                <MessageList messages={messages} />

                {errorMessage && (
                  <ChatError
                    message={errorMessage}
                    onRetry={handleRetry}
                    retrying={isLoading}
                  />
                )}

                {isLoading && (
                  <div
                    role="status"
                    className="mt-7 flex items-center justify-end gap-2"
                  >
                    <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--accent)]" />

                    <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--accent)] [animation-delay:150ms]" />

                    <span className="h-2 w-2 animate-bounce rounded-full bg-[var(--accent)] [animation-delay:300ms]" />
                  </div>
                )}

              </div>

            </section>

            {/* BOTTOM INPUT */}

            <footer className="signal-chat-footer shrink-0 px-4 pb-4 pt-2">

              <div className="mx-auto w-full max-w-[760px]">
                <ChatInput
                  variant="conversation"
                  onSend={handleSend}
                  disabled={isLoading || !!errorMessage}
                />
              </div>

            </footer>

          </>

        )}

      </div>
    </main>
  );
}
