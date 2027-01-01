
"use client";

import { useCallback, useState, useEffect, useEffectEvent, useRef, useSyncExternalStore } from "react";
import type { ChangeEvent, ReactNode } from "react";

import {
  AudioWaveform,
  Menu,
  MessageCirclePlus,
  SquarePlus,
  Moon,
  Sun,
} from "lucide-react";

import { getApiBaseUrl } from "../../../lib/api-base-url";
import { useRouter } from "next/navigation";
import RecentLibrary from "../../library/RecentLibrary";
import SignalMark from "../../SignalMark";
import ChatInput from "./ChatInput";
import ChatError from "./ChatError";
import MessageList from "./MessageList";
import PdfUploadCard from "./PdfUploadCard";
import PdfViewerModal from "./PdfViewerModal";

import { listConversationHistory, type ConversationSummary } from "../services/history.api";
import { useChat } from "../hooks/useChat";
import { usePdfUpload } from "../hooks/usePdfUpload";

type Theme = "light" | "dark";

function getTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function getServerTheme(): Theme {
  return "light";
}

// Observe the root theme initialized by the layout script.
function subscribeTheme(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

export default function ChatContainer({ accountMenu }: { accountMenu?: ReactNode } = {}) {
  const {
    messages,
    activeFile,
    updateActiveFile,
    conversationId,
    conversationHistory,
    openConversation,
    openRemoteConversation,
    remoteConversationId,
    isLoading,
    isRetrying,
    isRestoring,
    errorMessage,
    requiresNewChat,
    canEditFailedMessage,
    editFailedMessage,
    send,
    retry,
    reset,
    startNewConversation,
  } = useChat();

  const [editDraft, setEditDraft] = useState<{ conversationId: string | null; text: string; revision: number } | null>(null);
  const activeDraft = editDraft?.conversationId === conversationId ? editDraft : null;
  const composerKey = `${conversationId ?? "new"}-${activeDraft?.revision ?? 0}`;

  const hasUserMessage = messages.some((message) => message.role === "user");

  const {
    selectFile,
    selectPreviewFile,
    previewFile,
    retryUpload,
    canRetry: canRetryUpload,
    isUploading,
    selectionError,
    resetUploadSelection,
  } = usePdfUpload({
    activeFile,
    isRestoring,
    onStartNewConversation: startNewConversation,
    onUpdateActiveFile: updateActiveFile,
  });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const apiBaseUrl = getApiBaseUrl();
  const pdfSource = activeFile?.mode === "api" && activeFile.status === "ready" && activeFile.id && apiBaseUrl
    ? `${apiBaseUrl}/api/v1/files/${encodeURIComponent(activeFile.id)}/content`
    : previewFile;
  const [pdfViewerTarget, setPdfViewerTarget] = useState<{ page: number; libraryFile?: { id: string; name: string } } | null>(null);
  const closePdfViewer = useCallback(() => setPdfViewerTarget(null), []);
  const remoteHistoryEnabled = process.env.NEXT_PUBLIC_REQUIRE_ACCOUNT_SESSION === "true";
  const [serverHistory, setServerHistory] = useState<ConversationSummary[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [historyOffset, setHistoryOffset] = useState(0);
  const [historyReload, setHistoryReload] = useState(0);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [openingHistory, setOpeningHistory] = useState(false);
  const [openHistoryError, setOpenHistoryError] = useState(false);
  const openRequest = useRef<AbortController | null>(null);
  const restoreRequest = useRef<AbortController | null>(null);
  useEffect(() => () => openRequest.current?.abort(), []);
  useEffect(() => {
    if (!remoteHistoryEnabled || !sidebarOpen) return;
    const controller = new AbortController();
    const start = window.setTimeout(() => {
      setHistoryBusy(true);
      setHistoryError(false);
      void listConversationHistory({ offset: historyOffset, signal: controller.signal }).then(
        (page) => {
          if (controller.signal.aborted) return;
          setServerHistory(page.conversations);
          setNextOffset(page.nextOffset);
          setHistoryBusy(false);
        },
        () => {
          if (controller.signal.aborted) return;
          setHistoryError(true);
          setHistoryBusy(false);
        },
      );
    }, 0);
    return () => {
      window.clearTimeout(start);
      controller.abort();
    };
  }, [remoteHistoryEnabled, sidebarOpen, historyOffset, historyReload, remoteConversationId]);

  async function selectRemoteHistory(id: string) {
    if (openRequest.current) return;
    restoreRequest.current?.abort();
    const controller = new AbortController();
    openRequest.current = controller;
    setOpeningHistory(true);
    setOpenHistoryError(false);
    try {
      await openRemoteConversation(id, controller.signal);
      resetUploadSelection();
      setPdfViewerTarget(null);
      setFollowLatest(true);
      if (!window.matchMedia("(min-width: 48rem)").matches) setSidebarOpen(false);
    } catch {
      if (!controller.signal.aborted) setOpenHistoryError(true);
    } finally {
      openRequest.current = null;
      if (!controller.signal.aborted) setOpeningHistory(false);
    }
  }

  const restoreConversationFromUrl = useEffectEvent(async (id: string, signal: AbortSignal) => {
    try {
      await openRemoteConversation(id, signal);
    } catch {
      if (!signal.aborted) setOpenHistoryError(true);
    }
  });

  useEffect(() => {
    if (!remoteHistoryEnabled) return;
    const id = new URLSearchParams(window.location.search).get("conversation");
    if (!id) return;
    const controller = new AbortController();
    restoreRequest.current = controller;
    const start = window.setTimeout(() => {
      if (!controller.signal.aborted) void restoreConversationFromUrl(id, controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(start);
      controller.abort();
    };
  }, [remoteHistoryEnabled]);

  const previousRemoteId = useRef<string | null>(null);
  useEffect(() => {
    if (!remoteHistoryEnabled || (!remoteConversationId && !previousRemoteId.current)) return;
    previousRemoteId.current = remoteConversationId;
    const url = new URL(window.location.href);
    if (remoteConversationId) url.searchParams.set("conversation", remoteConversationId);
    else url.searchParams.delete("conversation");
    window.history.replaceState(null, "", url);
  }, [remoteHistoryEnabled, remoteConversationId]);

  const visibleHistory = remoteHistoryEnabled
    ? serverHistory.map((item) => ({ id: item.conversationId, title: item.title ?? item.fileName }))
    : conversationHistory;
  const selectedHistoryId = remoteHistoryEnabled ? remoteConversationId : conversationId;
  const theme = useSyncExternalStore(subscribeTheme, getTheme, getServerTheme);

  useEffect(() => {
    const href = theme === "dark" ? "/favicon.ico?theme=dark" : "/favicon-light.ico";
    for (const favicon of document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')) {
      favicon.href = href;
    }
  }, [theme]);

  function handleToggleTheme() {
    const next = getTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    try {
      window.localStorage.setItem("signal-ai-theme", next);
    } catch {
      // The theme remains active even when storage is unavailable.
    }
  }
  const chatRef = useRef<HTMLElement | null>(null);
  const [recentLibraryOpen, setRecentLibraryOpen] = useState(false);
  const router = useRouter();
  function openLibrary() {
    if (process.env.NEXT_PUBLIC_REQUIRE_ACCOUNT_SESSION === "true") router.push("/library");
    else libraryInputRef.current?.click();
  }

  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const previewInputRef = useRef<HTMLInputElement | null>(null);
  const [followLatest, setFollowLatest] = useState(true);

  function handlePreviewFileSelection(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (file) void selectPreviewFile(file);
    event.target.value = "";
  }

  useEffect(() => {
    if (!followLatest) return;

    const frame = requestAnimationFrame(() => {
      const container = chatRef.current;

      container?.scrollTo({
        top: container.scrollHeight,
        behavior: "auto",
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [messages, isLoading, errorMessage, followLatest]);

  function handleNewChat() {
    restoreRequest.current?.abort();
    if (remoteHistoryEnabled) {
      const url = new URL(window.location.href);
      url.searchParams.delete("conversation");
      window.history.replaceState(null, "", url);
    }
    resetUploadSelection();
    reset();
    setPdfViewerTarget(null);
    setSidebarOpen(false);
    setFollowLatest(true);
  }

  function handleLibrarySelection(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (file) {
      void selectFile(file);
      setFollowLatest(true);

      if (!window.matchMedia("(min-width: 48rem)").matches) {
        setSidebarOpen(false);
      }
    }

    event.target.value = "";
  }

  function handleSend(content: string): boolean {
    if (!send(content)) return false;
    setEditDraft(null);
    setFollowLatest(true);
    return true;
  }

  function handleEditFailedMessage() {
    const text = editFailedMessage();
    if (text === null) return;
    setEditDraft((previous) => ({ conversationId, text, revision: (previous?.revision ?? 0) + 1 }));
  }

  function handleRetry() {
    setFollowLatest(true);
    retry();
  }

  return (
    <main
      dir="rtl"
      className="signal-app flex h-dvh w-full overflow-hidden"
    >


      {sidebarOpen && (
        <button
          type="button"
          aria-label="بستن منو"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-10 bg-black/25 md:hidden"
        />
      )}


      {sidebarOpen && (
        <aside id="signal-sidebar" className="signal-sidebar relative z-20 flex h-full w-[270px] shrink-0 flex-col px-5 py-6 max-md:fixed max-md:inset-y-0 max-md:right-0 max-md:w-[min(270px,84vw)]">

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
              disabled={isUploading || isRestoring}
              className="signal-sidebar-action"
            >
              <MessageCirclePlus size={23} />
              <span>گفت و گوی جدید</span>
            </button>

            <button
              type="button"
              onClick={remoteHistoryEnabled ? () => setRecentLibraryOpen((open) => !open) : openLibrary}
              aria-expanded={remoteHistoryEnabled ? recentLibraryOpen : undefined}
              aria-controls={remoteHistoryEnabled && recentLibraryOpen ? "signal-recent-library" : undefined}
              disabled={!remoteHistoryEnabled && (isUploading || isRestoring)}
              className="signal-sidebar-action"
            >
              <SquarePlus size={23} />
              <span>جزوه ها</span>
            </button>
            {remoteHistoryEnabled && recentLibraryOpen && (
              <RecentLibrary onPreview={(id, name) => setPdfViewerTarget({ page: 1, libraryFile: { id, name } })} />
            )}

            <button
              type="button"
              onClick={handleToggleTheme}
              className="signal-sidebar-action"
            >
              {theme === "dark" ? <Sun size={23} aria-hidden="true" /> : <Moon size={23} aria-hidden="true" />}
              <span>{theme === "dark" ? "حالت روشن" : "حالت تاریک"}</span>
            </button>
          </nav>


          <div className="mt-8 flex min-h-0 flex-1 flex-col">
            <h3 className="signal-history-heading shrink-0">
              گفت و گو ها
            </h3>

            <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
              {remoteHistoryEnabled && historyBusy && <p role="status">در حال دریافت تاریخچه…</p>}
              {remoteHistoryEnabled && !historyBusy && historyError && (
                <button type="button" className="underline" onClick={() => setHistoryReload((value) => value + 1)}>
                  دریافت تاریخچه ناموفق بود. تلاش دوباره
                </button>
              )}
              {openHistoryError && <p role="alert">باز کردن گفت‌وگو ناموفق بود. دوباره انتخاب کنید.</p>}
              {remoteHistoryEnabled && !historyBusy && !historyError && visibleHistory.length === 0 && <p>گفت‌وگویی ثبت نشده.</p>}
              {(!remoteHistoryEnabled || (!historyBusy && !historyError)) && visibleHistory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={isRestoring || isUploading || isLoading || openingHistory || activeFile?.status === "processing" || activeFile?.status === "uploading"}
                  onClick={() => {
                    if (item.id === selectedHistoryId) return;
                    if (remoteHistoryEnabled) {
                      void selectRemoteHistory(item.id);
                      return;
                    }
                    if (!window.matchMedia("(min-width: 48rem)").matches) {
                      setSidebarOpen(false);
                    }
                    resetUploadSelection();
                    setFollowLatest(true);
                    openConversation(item.id);
                  }}
                  className={`signal-history-item w-full shrink-0 truncate text-right hover:opacity-70${
                    item.id === selectedHistoryId ? " font-semibold" : ""
                  }`}
                  title={item.title}
                  aria-current={item.id === selectedHistoryId ? "page" : undefined}
                >
                  {item.title}
                </button>
              ))}
            </div>
            {remoteHistoryEnabled && !historyBusy && !historyError && (historyOffset > 0 || nextOffset !== null) && (
                <nav aria-label="صفحه‌بندی گفت‌وگوها" className="flex shrink-0 justify-between gap-2 pt-3 text-sm">
                  <button type="button" className="disabled:opacity-40" disabled={!historyOffset}
                    onClick={() => setHistoryOffset(Math.max(0, historyOffset - 20))}>قبلی</button>
                  <button type="button" className="disabled:opacity-40" disabled={nextOffset === null}
                    onClick={() => { if (nextOffset !== null) setHistoryOffset(nextOffset); }}>بعدی</button>
                </nav>
            )}
          </div>

          {accountMenu && <div className="signal-sidebar-account">{accountMenu}</div>}
        </aside>
      )}


      {!sidebarOpen && accountMenu}

      <div className="signal-main relative flex min-w-0 flex-1 flex-col">

        <input
          ref={libraryInputRef}
          type="file"
          accept=".pdf,application/pdf"
          aria-label="انتخاب فایل PDF"
          className="hidden"
          onChange={handleLibrarySelection}
        />

        <input
          ref={previewInputRef}
          type="file"
          accept=".pdf,application/pdf"
          aria-label="انتخاب دوباره PDF برای پیش‌نمایش"
          className="hidden"
          onChange={handlePreviewFileSelection}
        />


        <header className="signal-mobile-header md:hidden">
          <button
            type="button"
            aria-label="باز کردن منو"
            aria-expanded={sidebarOpen}
            aria-controls={sidebarOpen ? "signal-sidebar" : undefined}
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="signal-mobile-menu-button"
          >
            <Menu size={24} />
          </button>

          <span className="signal-mobile-title">
            Signal AI
          </span>
        </header>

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
              disabled={isUploading || isRestoring}
            >
              <MessageCirclePlus size={24} />
            </button>

            <button
              type="button"
              title="جزوه ها"
              onClick={openLibrary}
              disabled={isUploading || isRestoring}
            >
              <SquarePlus size={24} />
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              className="signal-theme-icon"
              aria-label={theme === "dark" ? "فعال‌کردن حالت روشن" : "فعال‌کردن حالت تاریک"}
            >
              {theme === "dark" ? <Moon size={22} /> : <Sun size={22} />}
            </button>

          </div>
        )}


        {isRestoring ? (
          <section
            className="signal-welcome flex min-h-0 flex-1 items-center justify-center px-5"
            aria-busy="true"
          >
            <p role="status" className="text-sm text-[var(--muted)]">
              در حال بازیابی گفت‌وگو...
            </p>
          </section>
        ) : messages.length === 0 ? (

          <section className="signal-welcome flex min-h-0 flex-1 items-center justify-center px-5">

            <div className="flex w-full max-w-[700px] flex-col items-center gap-10">

              <h1 className="signal-welcome-title signal-pdf-greeting">
                <SignalMark />
                <span>سلام! در خدمتم.</span>
              </h1>

              <div className="w-full max-w-[650px]">
                <ChatInput
                  attachment={!hasUserMessage && (activeFile || selectionError) && (
                  <div className="signal-pdf-wrapper">
                    <PdfUploadCard
                      file={activeFile}
                      selectionError={selectionError}
                      isUploading={isUploading}
                      canRetry={canRetryUpload}
                      onChooseFile={() => libraryInputRef.current?.click()}
                      onRetry={() => void retryUpload()}
                      onPreview={() => setPdfViewerTarget({ page: 1 })}
                      onRemove={messages.length === 0 ? () => {
                        resetUploadSelection();
                        updateActiveFile(null);
                        setPdfViewerTarget(null);
                      } : undefined}
                      compact
                    />
                  </div>
                )}
                  key={composerKey}
                  initialMessage={activeDraft?.text}
                  variant="welcome"
                  onSend={handleSend}
                  onPickFile={() => libraryInputRef.current?.click()}
                  disabled={isLoading || isRestoring || isUploading}
                  canSendMessage={activeFile?.status === "ready"}
                />
              </div>

            </div>

          </section>

        ) : (

          <>


            <section
              ref={chatRef}
              aria-label="گفتگو"
              onWheel={(event) => {
                if (event.deltaY < 0) {
                  setFollowLatest(false);
                }

                if (event.deltaY > 0) {
                  const container = chatRef.current;

                  if (
                    container &&
                    container.scrollHeight -
                      container.scrollTop -
                      container.clientHeight < 100
                  ) {
                    setFollowLatest(true);
                  }
                }
              }}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
            >

              <div className="mx-auto w-full max-w-[760px] px-5 pt-6 pb-4">

                <MessageList
                  messages={messages}
                  conversationFileName={activeFile?.name}
                  conversationFileId={activeFile?.id}
                  onResolve={process.env.NEXT_PUBLIC_CHAT_MODE !== "api" ? handleSend : undefined}
                  resolveDisabled={isLoading || isRestoring || isUploading || !!errorMessage || activeFile?.status !== "ready"}
                  onOpenSourcePage={(page) => setPdfViewerTarget({ page })}
                />

                {(errorMessage || isRetrying) && (
                  <ChatError
                    message={errorMessage ?? undefined}
                    onRetry={handleRetry}
                    onNewChat={requiresNewChat ? handleNewChat : undefined}
                    onEdit={canEditFailedMessage ? handleEditFailedMessage : undefined}
                    retrying={isRetrying}
                  />
                )}

                {isLoading && !isRetrying && !messages.some((message) => message.status === "streaming") && (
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


            <footer className="signal-chat-footer shrink-0 px-4 pb-4 pt-2">

              <div className="mx-auto w-full max-w-[760px]">
                <ChatInput
                  attachment={!hasUserMessage && (activeFile || selectionError) && (
                  <div className="signal-pdf-wrapper">
                    <PdfUploadCard
                      file={activeFile}
                      selectionError={selectionError}
                      isUploading={isUploading}
                      canRetry={canRetryUpload}
                      onChooseFile={() => libraryInputRef.current?.click()}
                      onRetry={() => void retryUpload()}
                      onPreview={() => setPdfViewerTarget({ page: 1 })}
                      onRemove={messages.length === 0 ? () => {
                        resetUploadSelection();
                        updateActiveFile(null);
                        setPdfViewerTarget(null);
                      } : undefined}
                      compact
                    />
                  </div>
                )}
                  key={composerKey}
                  initialMessage={activeDraft?.text}
                  variant="conversation"
                  onSend={handleSend}
                  onPickFile={() => libraryInputRef.current?.click()}
                  disabled={isLoading || !!errorMessage || isUploading}
                  canSendMessage={activeFile?.status === "ready"}
                />
              </div>

            </footer>

          </>

        )}

      </div>

      <details className="signal-quick-help">
        <summary aria-label="راهنمای Signal AI" title="راهنمای Signal AI">
          <span className="signal-quick-help-mark" dir="ltr" aria-hidden="true">
            {[22.5, 50, 82.5, 42.5, 100, 67.5, 30].map((height) => (
              <span key={height} style={{ height: `${height}%` }} />
            ))}
          </span>
        </summary>
        <div className="signal-quick-help-panel">
          <h2>راهنمای Signal AI</h2>
          <ol>
            <li>با دکمهٔ سنجاق یک PDF انتخاب کن.</li>
            <li>وقتی فایل آماده شد، سؤالت رو دربارهٔ جزوه بپرس.</li>
          </ol>
        </div>
      </details>

      {pdfViewerTarget && (
        <PdfViewerModal
          key={`${pdfViewerTarget.libraryFile?.id ?? "active"}:${pdfViewerTarget.page}`}
          fileName={pdfViewerTarget.libraryFile?.name ?? activeFile?.name ?? "PDF"}
          initialPage={pdfViewerTarget.page}
          pdfSource={pdfViewerTarget.libraryFile && apiBaseUrl
            ? `${apiBaseUrl}/api/v1/files/${encodeURIComponent(pdfViewerTarget.libraryFile.id)}/content`
            : pdfSource}
          onClose={closePdfViewer}
          onChooseFile={() => previewInputRef.current?.click()}
        />
      )}
    </main>
  );
}
