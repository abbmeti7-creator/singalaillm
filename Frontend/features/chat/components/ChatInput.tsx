"use client";

import { useState, useRef, useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  ArrowUp,
  Paperclip,
  Mic,
} from "lucide-react";

import { MAX_CHAT_MESSAGE_LENGTH } from "../types/chat.types";

const MAX_TEXTAREA_HEIGHT = 164;
const MESSAGE_FIELD_BORDER_WIDTH = 2;

interface ChatInputProps {
  onSend: (content: string) => boolean;
  onPickFile: () => void;
  attachment?: ReactNode;
  disabled?: boolean;
  canSendMessage?: boolean;
  initialMessage?: string;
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

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

const subscribeSpeechSupport = () => () => {};
const hasSpeechSupport = () => {
  const browser = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return typeof (browser.SpeechRecognition ?? browser.webkitSpeechRecognition) === "function";
};
const noSpeechSupportOnServer = () => false;

export default function ChatInput({
  onSend,
  onPickFile,
  attachment,
  disabled = false,
  canSendMessage = true,
  initialMessage = "",
  variant = "welcome",
}: ChatInputProps) {
  const [message, setMessage] = useState(initialMessage);
  const speechSupported = useSyncExternalStore(subscribeSpeechSupport, hasSpeechSupport, noSpeechSupportOnServer);
  const [isListening, setIsListening] = useState(false);
  const chatTextareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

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

    if (!Recognition) return;

    const recognition = new Recognition();
    recognition.lang = "fa-IR";
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ");

      setMessage((previous) =>
        [previous, transcript].filter(Boolean).join(" ").slice(0, MAX_CHAT_MESSAGE_LENGTH),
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
    if (!text || text.length > MAX_CHAT_MESSAGE_LENGTH || disabled || !canSendMessage) return;

    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);

    if (onSend(text)) setMessage("");
  }

  useLayoutEffect(() => {
    const textarea = chatTextareaRef.current;
    if (!textarea) return;

    function resize() {
      if (!textarea) return;
      textarea.style.overflowY = "hidden";
      textarea.style.height = "0px";
      const height = textarea.scrollHeight;
      textarea.style.height = `${Math.min(height, MAX_TEXTAREA_HEIGHT)}px`;
      textarea.style.overflowY = height > MAX_TEXTAREA_HEIGHT ? "auto" : "hidden";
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
  const border = `${MESSAGE_FIELD_BORDER_WIDTH}px solid var(--accent, #8280ff)`;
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
  const canSend = !disabled && canSendMessage && message.trim().length > 0;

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
      <div
        className="signal-attachment-rail"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-end",
          flex: "0 0 auto",
          width: attachment ? "clamp(68px, 12vw, 84px)" : buttonSize,
          maxHeight: MAX_TEXTAREA_HEIGHT + 2 * MESSAGE_FIELD_BORDER_WIDTH,
          minWidth: 0,
          gap: 6,
        }}
      >
        {attachment}
        <button
          type="button"
          aria-label="انتخاب جزوه PDF"
          title="انتخاب جزوه PDF"
          disabled={disabled}
          onClick={onPickFile}
          style={circle}
        >
          <Paperclip size={21} />
        </button>
      </div>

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
          opacity: canSendMessage ? 1 : 0.72,
        }}
      >
        <textarea
          ref={chatTextareaRef}
          dir="rtl"
          value={message}
          maxLength={MAX_CHAT_MESSAGE_LENGTH}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              handleSend();
            }
          }}
          rows={1}
          aria-label="متن سؤال"
          placeholder={canSendMessage ? "سؤالت را درباره جزوه بنویس..." : "ابتدا یک فایل PDF آماده کنید"}
          disabled={disabled || !canSendMessage}
          style={{
            display: "block",
            width: "100%",
            minWidth: 0,
            height: `calc(${buttonSize} - 4px)`,
            minHeight: `calc(${buttonSize} - 4px)`,
            maxHeight: MAX_TEXTAREA_HEIGHT,
            boxSizing: "border-box",
            padding: "clamp(4px, calc(4vw - 14px), 10px) 12px",
            margin: 0,
            border: 0,
            outlineOffset: -3,
            borderRadius: 20,
            background: "transparent",
            color: "inherit",
            fontFamily: "inherit",
            fontSize: 16,
            lineHeight: "24px",
            textAlign: "right",
            resize: "none",
            overflowY: "hidden",
            overflowWrap: "anywhere",
          }}
        />
      </div>

      {speechSupported && (
        <button
          type="button"
          title="ورودی صوتی"
          aria-label="ورودی صوتی"
          aria-pressed={isListening}
          onClick={handleVoice}
          disabled={disabled || !canSendMessage}
          style={{ ...circle, background: isListening ? "rgba(130, 128, 255, .2)" : "transparent" }}
        >
          <Mic size={21} />
        </button>
      )}

      <button
        type="submit"
        title="ارسال پیام"
        aria-label="ارسال پیام"
        disabled={!canSend}
        style={{
          ...circle,
          background: "light-dark(#2840be, #303e98)",
          color: "light-dark(#e9e3ff, #adaaf4)",
          opacity: canSend ? 1 : 0.45,
          cursor: canSend ? "pointer" : "not-allowed",
        }}
      >
        <ArrowUp size={23} />
      </button>
    </form>
  );
}
