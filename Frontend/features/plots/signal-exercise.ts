import type { SignalKind, SignalPlotData } from "./signal-plot";

export interface SignalExercise {
  kind: SignalKind;
  amplitude: number;
  frequency: number;
  phase: number; // Degrees.
}

export function maxFrequency(kind: SignalKind): number {
  return kind === "discrete" ? 0.5 : 2;
}

export function readSignalExercise(value: unknown): SignalExercise | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { kind, amplitude, frequency, phase } = value as Record<string, unknown>;
  if (kind !== "continuous" && kind !== "discrete") return null;
  if (typeof amplitude !== "number" || !Number.isFinite(amplitude) || amplitude < 0 || amplitude > 10) return null;
  if (typeof frequency !== "number" || !Number.isFinite(frequency) || frequency < 0 || frequency > maxFrequency(kind)) return null;
  if (typeof phase !== "number" || !Number.isFinite(phase) || phase < -360 || phase > 360) return null;
  return { kind, amplitude, frequency, phase };
}

export function getPlotExercise(value: unknown): SignalExercise | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const plot = value as Record<string, unknown>;
  const exercise = readSignalExercise(plot.exercise);
  return exercise && exercise.kind === plot.kind ? exercise : null;
}

const prefix = "حل مجدد سیگنال";

export function exerciseRequest(exercise: SignalExercise): string {
  const label = exercise.kind === "continuous" ? "پیوسته" : "گسسته";
  return `${prefix} (${label}): A=${exercise.amplitude}, f=${exercise.frequency}, φ=${exercise.phase}`;
}

function parseExerciseRequest(content: string): SignalExercise | null {
  const match = /^حل مجدد سیگنال \((پیوسته|گسسته)\): A=([^,]+), f=([^,]+), φ=([^,]+)$/u.exec(content);
  if (!match || match.slice(2).some((item) => !item.trim())) return null;
  return readSignalExercise({
    kind: match[1] === "پیوسته" ? "continuous" : "discrete",
    amplitude: Number(match[2]),
    frequency: Number(match[3]),
    phase: Number(match[4]),
  });
}

export function evaluateSignal(exercise: SignalExercise, x: number): number {
  const y = exercise.amplitude * Math.sin(2 * Math.PI * exercise.frequency * x + exercise.phase * Math.PI / 180);
  return Math.abs(y) < 1e-12 ? 0 : y;
}

export function buildExercisePlot(exercise: SignalExercise): SignalPlotData & { exercise: SignalExercise } {
  const discrete = exercise.kind === "discrete";
  const samples = Array.from({ length: discrete ? 25 : 161 }, (_, i) => {
    const x = discrete ? i - 12 : (i - 80) / 20;
    return { x, y: evaluateSignal(exercise, x) };
  });
  return { kind: exercise.kind, title: "نمودار سیگنال با پارامترهای فعلی", samples, exercise };
}

export function mockExerciseAnswer(content: string): string | null {
  const text = content.trim();
  let exercise: SignalExercise | null;
  if (text === "[test-resolve]" || text === "[test-resolve-discrete]") {
    exercise = { kind: text === "[test-resolve]" ? "continuous" : "discrete", amplitude: 1, frequency: 0.25, phase: 0 };
  } else if (text.startsWith(prefix)) {
    exercise = parseExerciseRequest(text);
  } else {
    return null;
  }
  if (!exercise) return "پارامترهای سیگنال معتبر نیستند. دامنه، فرکانس و فاز را بررسی کنید.";

  const { kind, amplitude, frequency, phase } = exercise;
  const variable = kind === "continuous" ? "t" : "n";
  const name = kind === "continuous" ? "x(t)" : "x[n]";
  const phaseTerm = `${phase < 0 ? "-" : "+"}\\frac{${Math.abs(phase)}\\pi}{180}`;
  const formula = `${name}=${amplitude}\\sin(2\\pi\\cdot ${frequency}\\cdot ${variable}${phaseTerm})`;
  return [
    "**حل محلی آزمایشی — پاسخ از کتاب یا هوش مصنوعی دریافت نشده است.**",
    "### ۱. فرمول سیگنال",
    `$$${name}=A\\sin(2\\pi f ${variable}+\\varphi\\pi/180)$$`,
    "### ۲. جایگذاری پارامترها",
    `دامنه: ${amplitude}، فرکانس: ${frequency} ${kind === "discrete" ? "چرخه بر نمونه" : "هرتز (زمان بر حسب ثانیه)"}، فاز: ${phase} درجه.`,
    `$$${formula}$$`,
    "### جواب نهایی",
    `$$${kind === "continuous" ? "x(0)" : "x[0]"}=${Number(evaluateSignal(exercise, 0).toPrecision(8))}$$`,
    "```signal-plot\n" + JSON.stringify(buildExercisePlot(exercise)) + "\n```",
    "با تغییر پارامترها و انتخاب حل مجدد، یک پاسخ جدید در همین گفتگو ایجاد می‌شود.",
  ].join("\n\n");
}
