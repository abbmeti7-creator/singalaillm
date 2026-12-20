"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { exerciseRequest, maxFrequency, readSignalExercise } from "../signal-exercise";
import type { SignalExercise } from "../signal-exercise";

interface Props {
  exercise: SignalExercise;
  onResolve: (content: string) => boolean;
  disabled?: boolean;
}

export default function SignalExerciseForm({ exercise, onResolve, disabled }: Props) {
  const [amplitude, setAmplitude] = useState(String(exercise.amplitude));
  const [frequency, setFrequency] = useState(String(exercise.frequency));
  const [phase, setPhase] = useState(String(exercise.phase));
  const [error, setError] = useState("");
  const max = maxFrequency(exercise.kind);
  const candidate = [amplitude, frequency, phase].every((value) => value.trim() !== "")
    ? readSignalExercise({ kind: exercise.kind, amplitude: Number(amplitude), frequency: Number(frequency), phase: Number(phase) })
    : null;
  const changed = candidate && (candidate.amplitude !== exercise.amplitude || candidate.frequency !== exercise.frequency || candidate.phase !== exercise.phase);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || !candidate || !changed) return;
    setError(onResolve(exerciseRequest(candidate)) ? "" : "ارسال درخواست ممکن نشد. وضعیت PDF و گفتگو را بررسی کنید.");
  }

  const fields = [
    { label: "دامنه (A)", value: amplitude, set: setAmplitude, min: 0, max: 10 },
    { label: exercise.kind === "discrete" ? "فرکانس (چرخه بر نمونه)" : "فرکانس (Hz)", value: frequency, set: setFrequency, min: 0, max },
    { label: "فاز (درجه)", value: phase, set: setPhase, min: -360, max: 360 },
  ];

  return (
    <form dir="rtl" onSubmit={submit} className="my-4 rounded-2xl border border-[var(--border)] bg-[var(--app-bg)] p-4">
      <h3 className="mb-1 font-bold">تغییر پارامترها و حل مجدد</h3>
      <p className="mb-3 text-xs text-[var(--muted)]">آزمایش محلی موج سینوسی؛ پاسخ قبلی حفظ می‌شود.</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {fields.map((field) => (
          <label key={field.label} className="flex min-w-0 flex-col gap-1 text-sm">
            {field.label}
            <input dir="ltr" type="number" step="any" required min={field.min} max={field.max} value={field.value} disabled={disabled}
              onChange={(event) => { field.set(event.target.value); setError(""); }}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--composer-bg)] px-3 py-2 text-[var(--app-fg)] disabled:opacity-50" />
            <span className="text-xs text-[var(--muted)]" dir="ltr">{field.min} … {field.max}</span>
          </label>
        ))}
      </div>
      {!candidate && <p role="status" className="mt-2 text-xs text-[var(--muted)]">هر سه مقدار باید در محدوده مجاز باشند.</p>}
      {error && <p role="alert" className="mt-2 text-sm text-[var(--app-fg)]">{error}</p>}
      <button type="submit" disabled={disabled || !candidate || !changed} className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--composer-bg)] px-5 py-2 text-sm font-medium text-[var(--app-fg)] disabled:cursor-not-allowed disabled:opacity-50">
        حل مجدد
      </button>
    </form>
  );
}
