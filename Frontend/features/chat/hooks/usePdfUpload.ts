"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getFileUploadMode,
  getPdfStatus,
  retryPdfProcessing,
  uploadPdf,
  validatePdfFile,
} from "../services/files.api";
import { wait } from "../../../lib/abortable-delay";
import type { ActivePdfFile } from "../types/file.types";

const configuredProcessingSeconds = Number(process.env.NEXT_PUBLIC_PDF_PROCESSING_TIMEOUT_SECONDS);
const processingTimeoutMs = Number.isFinite(configuredProcessingSeconds) && configuredProcessingSeconds > 0
  ? configuredProcessingSeconds * 1000
  : 10 * 60 * 1000;

interface UsePdfUploadOptions {
  activeFile: ActivePdfFile | null;
  isRestoring: boolean;
  onStartNewConversation: () => void;
  onUpdateActiveFile: (file: ActivePdfFile | null) => void;
}

export function usePdfUpload({
  activeFile,
  isRestoring,
  onStartNewConversation,
  onUpdateActiveFile,
}: UsePdfUploadOptions) {
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const isUploading = activeFile?.status === "uploading" || activeFile?.status === "processing";
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const selectionVersion = useRef(0);

  const updateFile = useCallback((file: ActivePdfFile) => {
    onUpdateActiveFile(file);
  }, [onUpdateActiveFile]);

  const replacePreviewFile = useCallback((file: File | null) => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }

    const nextUrl = file ? URL.createObjectURL(file) : null;
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  }, []);

  const pollUntilReady = useCallback(async (
    fileId: string,
    currentFile: ActivePdfFile,
    signal: AbortSignal,
  ) => {
    const deadline = Date.now() + processingTimeoutMs;

    while (Date.now() < deadline) {
      await wait(1_200, signal);
      const status = await getPdfStatus(fileId, signal);
      if (signal.aborted) return;

      if (status.status === "ready") {
        updateFile({
          ...currentFile,
          id: fileId,
          status: "ready",
          errorMessage: undefined,
          updatedAt: Date.now(),
        });
        return;
      }

      if (status.status === "failed") {
        throw new Error(status.errorMessage || "آماده‌سازی PDF ناموفق بود. دوباره تلاش کنید.");
      }
    }

    throw new Error("آماده‌سازی فایل بیش از زمان مجاز طول کشید. دوباره تلاش کنید.");
  }, [updateFile]);

  const runUpload = useCallback(async (file: File, startNewConversation: boolean) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    if (startNewConversation) onStartNewConversation();

    const mode = getFileUploadMode();
    const initialRecord: ActivePdfFile = {
      id: null,
      name: file.name,
      size: file.size,
      mimeType: file.type || "application/pdf",
      status: "uploading",
      mode,
      updatedAt: Date.now(),
    };

    updateFile(initialRecord);
    setSelectionError(null);

    let latestRecord = initialRecord;
    try {
      const result = await uploadPdf(file, controller.signal);
      if (controller.signal.aborted) return;
      const processingRecord: ActivePdfFile = {
        ...initialRecord,
        id: result.fileId,
        status: result.status,
        mode: result.mode,
        updatedAt: Date.now(),
      };
      latestRecord = processingRecord;
      updateFile(processingRecord);

      if (result.status !== "ready") {
        await pollUntilReady(result.fileId, processingRecord, controller.signal);
      }
    } catch (error) {
      if (controller.signal.aborted) return;

      const message = error instanceof Error
        ? error.message
        : "بارگذاری یا آماده‌سازی فایل ناموفق بود.";

      updateFile({
        ...latestRecord,
        status: "failed",
        errorMessage: message,
        updatedAt: Date.now(),
      });
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    }
  }, [onStartNewConversation, pollUntilReady, updateFile]);

  const selectFile = useCallback(async (file: File) => {
    if (isRestoring || controllerRef.current) return;
    const version = ++selectionVersion.current;
    const validationError = await validatePdfFile(file);
    if (version !== selectionVersion.current) return;
    if (validationError) {
      setSelectionError(validationError);
      return;
    }

    setSelectedFile(file);
    replacePreviewFile(file);
    setSelectionError(null);
    await runUpload(file, true);
  }, [isRestoring, replacePreviewFile, runUpload]);

  // A restored conversation no longer has the original File object. Let the
  // user reselect it for local preview without uploading or creating a chat.
  const selectPreviewFile = useCallback(async (file: File) => {
    if (isRestoring || !activeFile) return false;

    const validationError = await validatePdfFile(file);
    if (validationError) {
      setSelectionError(validationError);
      return false;
    }

    if (file.name !== activeFile.name || file.size !== activeFile.size) {
      setSelectionError(
        "نام و حجم فایل با PDF این گفتگو مطابقت ندارد. لطفاً همان فایل اصلی را انتخاب کنید.",
      );
      return false;
    }

    setSelectedFile(file);
    replacePreviewFile(file);
    setSelectionError(null);
    return true;
  }, [activeFile, isRestoring, replacePreviewFile]);

  const retryUpload = useCallback(async () => {
    if (isRestoring || controllerRef.current || activeFile?.status !== "failed") return;
    if (activeFile.mode !== getFileUploadMode()) {
      setSelectionError("حالت بارگذاری تغییر کرده است. PDF را دوباره انتخاب کنید.");
      return;
    }

    if (activeFile.mode === "api" && activeFile.id) {
      const controller = new AbortController();
      controllerRef.current = controller;
      setSelectionError(null);
      let record: ActivePdfFile = {
        ...activeFile,
        status: "processing",
        errorMessage: undefined,
        updatedAt: Date.now(),
      };
      updateFile(record);
      try {
        const result = await retryPdfProcessing(activeFile.id, controller.signal);
        if (controller.signal.aborted) return;
        record = {
          ...record,
          status: result.status,
          updatedAt: Date.now(),
        };
        updateFile(record);
        if (result.status === "processing") {
          await pollUntilReady(result.fileId, record, controller.signal);
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        updateFile({
          ...record,
          status: "failed",
          errorMessage: error instanceof Error ? error.message : "پردازش مجدد فایل ناموفق بود.",
          updatedAt: Date.now(),
        });
      } finally {
        if (controllerRef.current === controller) controllerRef.current = null;
      }
      return;
    }

    const file = selectedFile;
    if (!file || file.name !== activeFile.name || file.size !== activeFile.size) {
      setSelectionError("برای تلاش مجدد، فایل PDF را دوباره انتخاب کنید.");
      return;
    }

    await runUpload(file, false);
  }, [activeFile, isRestoring, pollUntilReady, runUpload, selectedFile, updateFile]);

  // Resume processing for restored files only; a live upload owns its controller.
  useEffect(() => {
    if (isRestoring || !activeFile || activeFile.status !== "processing" || !activeFile.id || activeFile.mode !== "api") return;
    if (controllerRef.current) return;

    const fileId = activeFile.id;
    const controller = new AbortController();
    controllerRef.current = controller;

    void pollUntilReady(fileId, activeFile, controller.signal)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        updateFile({
          ...activeFile,
          status: "failed",
          errorMessage: error instanceof Error ? error.message : "بررسی وضعیت فایل ناموفق بود.",
          updatedAt: Date.now(),
        });
      })
      .finally(() => {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
        }
      });

    return () => {
      controller.abort();
      if (controllerRef.current === controller) controllerRef.current = null;
    };
  }, [activeFile, isRestoring, pollUntilReady, updateFile]);

  useEffect(() => () => {
    selectionVersion.current++;
    controllerRef.current?.abort();
    controllerRef.current = null;
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  function resetUploadSelection() {
    selectionVersion.current++;
    controllerRef.current?.abort();
    controllerRef.current = null;
    setSelectedFile(null);
    replacePreviewFile(null);
    setSelectionError(null);
  }

  return {
    selectFile,
    selectPreviewFile,
    previewUrl,
    retryUpload,
    canRetry: activeFile?.status === "failed" && activeFile.mode === getFileUploadMode()
      && ((activeFile.mode === "api" && !!activeFile.id)
        || (selectedFile !== null && selectedFile.name === activeFile.name
          && selectedFile.size === activeFile.size)),
    isUploading,
    selectionError,
    resetUploadSelection,
  };
}
