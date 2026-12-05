"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getFileUploadMode,
  getPdfStatus,
  uploadPdf,
  validatePdfFile,
} from "../services/files.api";
import { wait } from "../../../lib/abortable-delay";
import type { ActivePdfFile } from "../types/file.types";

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
  const controllerRef = useRef<AbortController | null>(null);
  const selectionVersion = useRef(0);

  const updateFile = useCallback((file: ActivePdfFile) => {
    onUpdateActiveFile(file);
  }, [onUpdateActiveFile]);

  const pollUntilReady = useCallback(async (
    fileId: string,
    currentFile: ActivePdfFile,
    signal: AbortSignal,
  ) => {
    const deadline = Date.now() + 120_000;

    while (Date.now() < deadline) {
      await wait(1_200, signal);
      const status = await getPdfStatus(fileId, signal);
      if (signal.aborted) return;

      if (status.status === "ready") {
        updateFile({
          ...currentFile,
          id: fileId,
          name: status.fileName || currentFile.name,
          status: "ready",
          errorMessage: undefined,
          updatedAt: Date.now(),
        });
        return;
      }

      if (status.status === "failed") {
        throw new Error(status.errorMessage || "آماده‌سازی PDF ناموفق بود. فایل را دوباره بارگذاری کنید.");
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
        name: result.fileName,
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
    setSelectionError(null);
    await runUpload(file, true);
  }, [isRestoring, runUpload]);

  const retryUpload = useCallback(async () => {
    if (isRestoring || controllerRef.current || activeFile?.status !== "failed") return;
    const file = selectedFile;
    if (!file || file.name !== activeFile.name || file.size !== activeFile.size) {
      setSelectionError("برای تلاش مجدد، فایل PDF را دوباره انتخاب کنید.");
      return;
    }

    await runUpload(file, false);
  }, [activeFile, isRestoring, runUpload, selectedFile]);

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
  }, []);

  function resetUploadSelection() {
    selectionVersion.current++;
    controllerRef.current?.abort();
    controllerRef.current = null;
    setSelectedFile(null);
    setSelectionError(null);
  }

  return {
    selectFile,
    retryUpload,
    canRetry: activeFile?.status === "failed" && selectedFile !== null
      && selectedFile.name === activeFile.name && selectedFile.size === activeFile.size,
    isUploading,
    selectionError,
    resetUploadSelection,
  };
}
