"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChatHttpError,
  createConversation,
  getChatMode,
  requestChatMessage,
  requestMockMessage,
} from "../services/chat.api";
import { getConversationHistoryDetail, listConversationHistoryMessages } from "../services/history.api";
import { getPdfStatus } from "../services/files.api";
import { wait } from "../../../lib/abortable-delay";
import {
  loadActiveConversation,
  loadConversationHistory,
  saveActiveConversation,
  upsertConversation,
  type ActiveConversationSnapshot,
} from "../services/conversation.storage";
import type {
  Message,
  PendingChatRequest,
  ChatRequest,
  ChatResponse,
} from "../types/chat.types";
import { MAX_CHAT_MESSAGE_LENGTH } from "../types/chat.types";
import type { ActivePdfFile } from "../types/file.types";

function canRetryRequest(pending: PendingChatRequest): boolean {
  return pending.retryable !== false && pending.request.content.length <= MAX_CHAT_MESSAGE_LENGTH;
}

function createId(): string {
  return globalThis.crypto?.randomUUID?.()
    ?? `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getConversationTitle(messages: Message[], activeFileNames: string[]) {
  const firstQuestion = messages.find((message) => message.role === "user")?.content.trim();

  if (firstQuestion) {
    return firstQuestion.length > 36
      ? `${firstQuestion.slice(0, 36)}…`
      : firstQuestion;
  }

  if (activeFileNames.length > 0) return activeFileNames[0];
  return "گفت‌وگوی جدید";
}


function splitRevealChunks(content: string): string[] {
  const lines = content.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  const chunks: string[] = [];

  let buffer = "";
  let fence: string | null = null;
  let inMath = false;

  for (const line of lines) {
    buffer += line;

    const trimmed = line.trim();
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);

    if (fence !== null) {
      if (
        marker &&
        marker[1][0] === fence[0] &&
        marker[1].length >= fence.length &&
        marker[2].trim() === ""
      ) {
        fence = null;
      }
    } else if (inMath) {
      if (trimmed.includes("$$")) {
        inMath = false;
      }
    } else if (marker) {
      fence = marker[1];
    } else if (trimmed.startsWith("$$")) {
      inMath = !trimmed.slice(2).includes("$$");
    }

    if (!fence && !inMath && trimmed === "") {
      chunks.push(buffer);
      buffer = "";
    }
  }

  if (buffer) chunks.push(buffer);
  if (chunks.length === 0) return [""];

  const batchSize = Math.ceil(chunks.length / 20);
  const batches: string[] = [];

  for (let i = 0; i < chunks.length; i += batchSize) {
    batches.push(chunks.slice(i, i + batchSize).join(""));
  }

  return batches;
}

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [revealingAnswer, setRevealingAnswer] = useState<{
    id: string;
    content: string;
  } | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [remoteConversationId, setRemoteConversationId] = useState<string | null>(null);
  const [activeFileNames, setActiveFileNames] = useState<string[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState<ActivePdfFile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRestoring, setIsRestoring] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingRequest, setPendingRequest] = useState<PendingChatRequest | null>(null);
  const [createdAt, setCreatedAt] = useState<number | null>(null);
  const [history, setHistory] = useState<ActiveConversationSnapshot[]>([]);

  const active = useRef<AbortController | null>(null);
  const failed = useRef<PendingChatRequest | null>(null);
  const conversationRef = useRef<string | null>(null);
  const remoteConversationRef = useRef<string | null>(null);

  const restoreSnapshot = useCallback((snapshot: ActiveConversationSnapshot) => {
    const pending = snapshot.pendingRequest;
    const restoredMessages = snapshot.messages
      .filter((message) => !(message.role === "assistant" && message.status === "streaming"))
      .map((message) =>
        message.role === "user" && (
          message.status === "sending" || message.id === pending?.request.clientMessageId
        ) ? { ...message, status: "failed" as const } : message,
      );
    conversationRef.current = snapshot.conversationId;
    remoteConversationRef.current = snapshot.remoteConversationId ?? null;
    failed.current = pending;
    setConversationId(snapshot.conversationId);
    setRemoteConversationId(snapshot.remoteConversationId ?? null);
    setActiveFileNames(snapshot.activeFileNames);
    setActiveFileId(snapshot.activeFile?.id ?? snapshot.activeFileId);
    const file = snapshot.activeFile;
    const interrupted = file?.status === "uploading" || (
      file?.status === "processing" && (file.mode === "mock" || !file.id)
    );
    setActiveFile(file && interrupted ? {
      ...file,
      status: "failed",
      errorMessage: "بارگذاری یا پردازش قبلی کامل نشد. فایل PDF را دوباره انتخاب کنید.",
      updatedAt: Date.now(),
    } : file ?? null);
    setMessages(restoredMessages);
    setRevealingAnswer(null);
    setCreatedAt(snapshot.createdAt);
    setPendingRequest(pending);
    setErrorMessage(pending
      ? pending.request.content.length > MAX_CHAT_MESSAGE_LENGTH
        ? "پیام قبلی طولانی‌تر از حد مجاز است. پیام را ویرایش کنید."
        : snapshot.errorMessage ?? "درخواست قبلی کامل نشد."
      : null);
    setIsLoading(false);
  }, []);

  // Restore the active chat and its local history in the same browser session.
  useEffect(() => {
    // Read browser-only storage after hydration; cancel if unmounted.
    const restoreTimer = window.setTimeout(() => {
      if (process.env.NEXT_PUBLIC_REQUIRE_ACCOUNT_SESSION !== "true") {
        setHistory(loadConversationHistory());
        const snapshot = loadActiveConversation();
        if (snapshot) restoreSnapshot(snapshot);
      }
      setIsRestoring(false);
    });
    return () => window.clearTimeout(restoreTimer);
  }, [restoreSnapshot]);

  // Persist the active conversation after each message/status update.
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_REQUIRE_ACCOUNT_SESSION === "true" || isRestoring || !conversationId) return;

    const snapshot: ActiveConversationSnapshot = {
      version: 1,
      conversationId,
      remoteConversationId,
      activeFileNames,
      activeFileId,
      activeFile,
      messages,
      pendingRequest,
      errorMessage,
      createdAt: createdAt ?? Date.now(),
      updatedAt: Date.now(),
    };
    saveActiveConversation(snapshot);
  }, [
    isRestoring,
    conversationId,
    remoteConversationId,
    activeFileNames,
    activeFileId,
    activeFile,
    messages,
    pendingRequest,
    errorMessage,
    createdAt,
  ]);

  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);

  async function run(pending: PendingChatRequest) {
    if (active.current) return;

    const controller = new AbortController();
    active.current = controller;
    failed.current = null;
    setPendingRequest(pending);
    setIsLoading(true);
    setErrorMessage(null);
    setMessages((previous) => previous.map((message) =>
      message.id === pending.request.clientMessageId
        ? { ...message, status: "sending" }
        : message,
    ));

    let assistantId: string | undefined;

    try {
      let response: ChatResponse;

      if (getChatMode() === "api") {
        if (!activeFile || activeFile.status !== "ready" || activeFile.mode !== "api" || !activeFile.id) {
          throw new Error("برای اتصال چت به سرور، ابتدا باید PDF با حالت API بارگذاری و آماده شده باشد.");
        }

        let serverConversationId = remoteConversationRef.current;
        if (!serverConversationId) {
          const created = await createConversation(activeFile.id, controller.signal);
          if (controller.signal.aborted) return;

          serverConversationId = created.conversationId;
          remoteConversationRef.current = serverConversationId;
          setRemoteConversationId(serverConversationId);
        }

        response = await requestChatMessage(
          serverConversationId,
          pending.request,
          controller.signal,
        );
      } else {
        response = await requestMockMessage(
          pending.conversationId,
          pending.request,
          { signal: controller.signal, attempt: pending.attempt },
        );
      }

      if (controller.signal.aborted) return;

      setMessages((previous) => previous.map((message) =>
        message.id === pending.request.clientMessageId
          ? { ...message, serverId: response.userMessageId, status: "sent" }
          : message,
      ));

      const answer = response.assistantMessage;
      assistantId = answer.id;

      // The response is complete. Persist it while the UI reveals it gradually.
      const chunks = splitRevealChunks(answer.content);
      setMessages((previous) => [...previous, {
        id: answer.id,
        serverId: getChatMode() === "api" ? answer.id : undefined,
        role: "assistant",
        content: answer.content,
        status: "completed",
        sources: answer.citations,
      }]);
      setPendingRequest(null);
      setErrorMessage(null);

      let content = "";
      for (let index = 0; index < chunks.length; index++) {
        if (index > 0) await wait(100, controller.signal);
        if (controller.signal.aborted) return;

        content += chunks[index];
        if (index < chunks.length - 1) {
          setRevealingAnswer({ id: answer.id, content });
        }
      }
    } catch (error) {
      if (controller.signal.aborted) return;

      if (assistantId) {
        setMessages((previous) =>
          previous.filter((message) => message.id !== assistantId),
        );
      }

      setMessages((previous) => previous.map((message) =>
        message.id === pending.request.clientMessageId
          ? { ...message, status: "failed" }
          : message,
      ));

      const failedRequest = {
        ...pending,
        httpStatus: error instanceof ChatHttpError ? error.status : undefined,
        retryable: !(error instanceof ChatHttpError && [400, 401, 403, 404].includes(error.status)),
      };
      failed.current = failedRequest;
      setPendingRequest(failedRequest);
      setErrorMessage(
        error instanceof Error ? error.message : "دریافت پاسخ ناموفق بود.",
      );
    } finally {
      if (active.current === controller) {
        active.current = null;
        setRevealingAnswer(null);
        setIsLoading(false);
      }
    }
  }

  function send(content: string): boolean {
    const trimmed = content.trim();
    if (!trimmed || trimmed.length > MAX_CHAT_MESSAGE_LENGTH || isRestoring || activeFile?.status !== "ready" || active.current || failed.current) return false;
    const currentConversationId = conversationRef.current ?? createId();

    if (!conversationRef.current) {
      conversationRef.current = currentConversationId;
      setConversationId(currentConversationId);
      setCreatedAt(Date.now());
    }

    const request: ChatRequest = {
      content: trimmed,
      clientMessageId: createId(),
    };

    const pending: PendingChatRequest = {
      conversationId: currentConversationId,
      request,
      attempt: 0,
    };

    setMessages((previous) => [...previous, {
      id: request.clientMessageId,
      role: "user",
      content: request.content,
      status: "sending",
    }]);

    setPendingRequest(pending);
    void run(pending);
    return true;
  }

  const canEditFailedMessage = pendingRequest !== null && (
    pendingRequest.httpStatus === 400 ||
    pendingRequest.request.content.length > MAX_CHAT_MESSAGE_LENGTH
  );

  function editFailedMessage(): string | null {
    const pending = failed.current;
    if (!pending || !canEditFailedMessage || active.current || isRestoring) return null;

    failed.current = null;
    setPendingRequest(null);
    setErrorMessage(null);
    setMessages((previous) => previous.filter((message) => message.id !== pending.request.clientMessageId));
    return pending.request.content.slice(0, MAX_CHAT_MESSAGE_LENGTH);
  }

  function retry() {
    const pending = failed.current;
    if (!pending || !canRetryRequest(pending) || active.current || isRestoring) return;
    void run({ ...pending, attempt: pending.attempt + 1 });
  }

  function rememberCurrent() {
    if (process.env.NEXT_PUBLIC_REQUIRE_ACCOUNT_SESSION === "true" || !conversationId) return;
    const snapshot: ActiveConversationSnapshot = {
      version: 1,
      conversationId,
      remoteConversationId: remoteConversationRef.current,
      activeFileNames,
      activeFileId,
      activeFile,
      messages,
      pendingRequest,
      errorMessage,
      createdAt: createdAt ?? Date.now(),
      updatedAt: Date.now(),
    };
    saveActiveConversation(snapshot);
    setHistory((previous) => upsertConversation(previous, snapshot));
  }

  async function openRemoteConversation(id: string, signal: AbortSignal) {
    const detail = await getConversationHistoryDetail(id, signal);
    const file = await getPdfStatus(detail.fileId, signal);
    const messages: Message[] = [];
    let afterSeq: number | undefined;
    do {
      const page = await listConversationHistoryMessages(id, { afterSeq, signal });
      for (const message of page.messages) {
        if (message.status === "pending") continue;
        messages.push({
          id: message.id,
          serverId: message.id,
          content: message.content,
          role: message.role,
          status: message.status === "failed" ? "failed" : message.role === "user" ? "sent" : "completed",
          sources: message.citations.map((citation) => ({
            section: citation.fileName,
            fileId: citation.fileId ?? undefined,
            page: citation.page,
            quote: citation.quote ?? undefined,
          })),
        });
      }
      afterSeq = page.nextCursor ?? undefined;
    } while (afterSeq !== undefined);
    signal.throwIfAborted();
    rememberCurrent();
    active.current?.abort();
    active.current = null;
    restoreSnapshot({
      version: 1,
      conversationId: id,
      remoteConversationId: id,
      activeFileNames: [detail.fileName],
      activeFileId: detail.fileId,
      activeFile: {
        id: detail.fileId,
        name: detail.fileName,
        size: 0,
        mimeType: "application/pdf",
        mode: "api",
        status: file.status,
        errorMessage: file.errorMessage,
        updatedAt: Date.now(),
      },
      messages,
      pendingRequest: null,
      errorMessage: null,
      createdAt: Date.parse(detail.createdAt),
      updatedAt: Date.now(),
    });
  }

  function openConversation(id: string) {
    if (isRestoring || id === conversationRef.current) return;
    const snapshot = history.find((item) => item.conversationId === id);
    if (!snapshot) return;
    rememberCurrent();
    active.current?.abort();
    active.current = null;
    restoreSnapshot(snapshot);
  }

  function startNewConversation(
    fileNames: string[] = [],
    fileId: string | null = null,
  ) {
    if (isRestoring) return;
    rememberCurrent();
    active.current?.abort();
    active.current = null;
    failed.current = null;

    const nextConversationId = createId();
    conversationRef.current = nextConversationId;
    remoteConversationRef.current = null;

    setConversationId(nextConversationId);
    setRemoteConversationId(null);
    setActiveFileNames(fileNames);
    setActiveFileId(fileId);
    setActiveFile(null);
    setMessages([]);
    setRevealingAnswer(null);
    setPendingRequest(null);
    setIsLoading(false);
    setErrorMessage(null);
    setCreatedAt(Date.now());
  }

  const updateActiveFile = useCallback((file: ActivePdfFile | null) => {
    setActiveFile(file);
    setActiveFileNames(file ? [file.name] : []);
    setActiveFileId(file?.id ?? null);
  }, []);

  const conversationTitle = getConversationTitle(messages, activeFileNames);
  // The active conversation is rendered from live state; other chats are archived.
  const conversationHistory = history
    .filter((item) => item.conversationId !== conversationId)
    .map((item) => ({
      id: item.conversationId,
      title: getConversationTitle(item.messages, item.activeFileNames),
    }));
  if (conversationId && messages.some((message) => message.role === "user")) {
    conversationHistory.unshift({ id: conversationId, title: conversationTitle });
  }

  const visibleMessages = revealingAnswer
    ? messages.map((message): Message => message.id === revealingAnswer.id
      ? { ...message, content: revealingAnswer.content, status: "streaming", sources: undefined }
      : message)
    : messages;

  return {
    messages: visibleMessages,
    conversationId,
    remoteConversationId,
    activeFileNames,
    activeFileId,
    activeFile,
    updateActiveFile,
    conversationTitle,
    conversationHistory,
    openConversation,
    openRemoteConversation,
    isLoading,
    isRetrying: isLoading && (pendingRequest?.attempt ?? 0) > 0,
    isRestoring,
    errorMessage,
    requiresNewChat: pendingRequest !== null && !canEditFailedMessage && !canRetryRequest(pendingRequest),
    canEditFailedMessage,
    editFailedMessage,
    send,
    retry,
    reset: () => startNewConversation(),
    startNewConversation,
  };
}
