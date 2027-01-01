
"use client";

import { useState, useRef, useEffect, useLayoutEffect } from "react";
import type { CSSProperties, ChangeEvent } from "react";
import {
  ArrowUp,
  Paperclip,
  Mic,
  X,
} from "lucide-react";

interface ChatInputProps {
  onSend: (content: string) => void;
  disabled?: boolean;
  variant?: "welcome" | "conversation";
}

interface SpeechResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor =
  new () => SpeechRecognitionInstance;

export default function ChatInput({
  onSend,
  disabled = false,
  variant = "welcome",
}: ChatInputProps) {
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [isListening, setIsListening] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatTextareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef =
    useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const selected = Array.from(event.target.files ?? []);

    setFiles((previous) => [...previous, ...selected]);

    event.target.value = "";
  }

  function removeFile(index: number) {
    setFiles((previous) =>
      previous.filter((_, i) => i !== index)
    );
  }

  function handleVoice() {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
      setIsListening(false);
      return;
    }

    const browserWindow = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };

    const Recognition =
      browserWindow.SpeechRecognition ??
      browserWindow.webkitSpeechRecognition;

    if (!Recognition) {
      return;
    }

    const recognition = new Recognition();

    recognition.lang = "fa-IR";
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ");

      setMessage((previous) =>
        [previous, transcript].filter(Boolean).join(" ")
      );
    };

    recognition.onerror = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }

  function handleSend() {
    const text = message.trim();

    const fileNames = files
      .map((file) => file.name)
      .join("، ");

    const content = [
      text,
      files.length ? `فایل‌های پیوست‌شده: ${fileNames}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    if (!content || disabled) return;

    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);

    onSend(content);

    setMessage("");
    setFiles([]);
  }

  // Keep both composer variants consistent. Layout is independent of
  // the old signal-composer and signal-textarea CSS classes.
  useLayoutEffect(() => {
    const textarea = chatTextareaRef.current;
    if (!textarea) return;

    function resize() {
      if (!textarea) return;
      textarea.style.overflowY = "hidden";
      textarea.style.height = "0px";
      const max = 164;
      const height = textarea.scrollHeight;
      textarea.style.height = `${Math.min(height, max)}px`;
      textarea.style.overflowY = height > max ? "auto" : "hidden";
    }

    resize();
    let lastWidth = textarea.clientWidth;
    const observer = new ResizeObserver(() => {
      const width = textarea.clientWidth;
      if (width !== lastWidth) {
        lastWidth = width;
        resize();
      }
    });
    observer.observe(textarea);
    return () => observer.disconnect();
  }, [message, variant]);

  const buttonSize = "clamp(36px, 8vw, 48px)";
  const border = "2px solid var(--accent, #8280ff)";
  const circle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    width: buttonSize,
    height: buttonSize,
    flex: `0 0 ${buttonSize}`,
    padding: 0,
    margin: 0,
    border,
    borderRadius: "50%",
    background: "transparent",
    color: "var(--accent, #8280ff)",
    cursor: disabled ? "not-allowed" : "pointer",
  };
  const canSend = !disabled && (message.trim().length > 0 || files.length > 0);

  return (
    <form
      data-signal-composer="v3"
      data-variant={variant}
      dir="ltr"
      onSubmit={(event) => {
        event.preventDefault();
        handleSend();
      }}
      style={{
        display: "flex",
        alignItems: "flex-end",
        gap: "clamp(6px, 1.2vw, 8px)",
        width: "100%",
        maxWidth: 650,
        minWidth: 0,
        margin: "0 auto",
        padding: 0,
        border: 0,
        background: "transparent",
        boxShadow: "none",
        boxSizing: "border-box",
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        hidden
        disabled={disabled}
        onChange={handleFileChange}
        style={{ display: "none" }}
      />

      <button
        type="button"
        aria-label="پیوست فایل"
        title="پیوست فایل"
        disabled={disabled}
        onClick={() => fileInputRef.current?.click()}
        style={circle}
      >
        <Paperclip size={21} />
      </button>

      <div
        dir="rtl"
        data-signal-field="v3"
        style={{
          flex: "1 1 0%",
          minWidth: 0,
          minHeight: buttonSize,
          boxSizing: "border-box",
          border,
          borderRadius: 24,
          background: "var(--composer-bg, #eee8ff)",
          color: "var(--app-fg, #2840be)",
          overflow: "hidden",
        }}
      >
        {files.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "8px 8px 0", maxHeight: 168, overflowY: "auto" }}>
            {files.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                title={file.name}
                style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", width: 76, height: 76, flexShrink: 0, padding: 7, boxSizing: "border-box", border, borderRadius: 20, background: "var(--attachment-bg, #e9e3ff)", fontSize: 10 }}
              >
                <span dir="ltr" style={{ textAlign: "right" }}>PDF</span>
                <span style={{ overflow: "hidden", overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", lineHeight: "13px" }}>{file.name}</span>
                <button type="button" disabled={disabled} aria-label={`حذف ${file.name}`} onClick={() => removeFile(index)} style={{ position: "absolute", left: 5, top: 5, display: "grid", placeItems: "center", padding: 0, width: 15, height: 15, border: 0, borderRadius: "50%", background: "var(--accent, #8280ff)", color: "white", cursor: disabled ? "not-allowed" : "pointer" }}>
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
        <textarea
          ref={chatTextareaRef}
          dir="rtl"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              handleSend();
            }
          }}
          rows={1}
          aria-label="متن سؤال"
          disabled={disabled}
          style={{
            display: "block",
            width: "100%",
            minWidth: 0,
            height: `calc(${buttonSize} - 4px)`,
            minHeight: `calc(${buttonSize} - 4px)`,
            maxHeight: 164,
            boxSizing: "border-box",
            padding: "clamp(4px, calc(4vw - 14px), 10px) 12px",
            margin: 0,
            border: 0,
            outlineOffset: -3,
            borderRadius: 20,
            background: "transparent",
            color: "inherit",
            fontFamily: "inherit",
            fontSize: 15,
            lineHeight: "24px",
            textAlign: "right",
            resize: "none",
            overflowY: "hidden",
            overflowWrap: "anywhere",
          }}
        />
      </div>

      <button
        type="button"
        title="ورودی صوتی"
        aria-label="ورودی صوتی"
        aria-pressed={isListening}
        onClick={handleVoice}
        disabled={disabled}
        style={{ ...circle, background: isListening ? "rgba(130, 128, 255, .2)" : "transparent" }}
      >
        <Mic size={21} />
      </button>

      <button
        type="submit"
        title="ارسال پیام"
        aria-label="ارسال پیام"
        disabled={!canSend}
        style={{
          ...circle,
          background: "light-dark(#2840be, #303e98)",
          color: "light-dark(#e9e3ff, #adaaf4)",
          opacity: 1,
          cursor: canSend ? "pointer" : "not-allowed",
        }}
      >
        <ArrowUp size={23} />
      </button>
    </form>
  );
}
