export type SignalKind = "continuous" | "discrete";

export interface SignalSample {
  x: number;
  y: number;
}

// Frontend-only representation. The server DTO has not been agreed yet.
export interface SignalPlotData {
  kind: SignalKind;
  title?: string;
  samples: SignalSample[];
}

interface Axis {
  min: number;
  max: number;
  scale: number;
}

export type PreparedPlot =
  | { status: "empty" | "invalid" }
  | { status: "ready"; plot: SignalPlotData; xAxis: Axis; yAxis: Axis };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function makeAxis(values: number[]): Axis {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  if (min === max) return { min: -1, max: 1, scale: 1 };
  return { min, max, scale: Math.max(Math.abs(min), Math.abs(max)) };
}

export function prepareSignalPlot(value: unknown): PreparedPlot {
  if (!isRecord(value) || (value.kind !== "continuous" && value.kind !== "discrete") || !Array.isArray(value.samples)) {
    return { status: "invalid" };
  }
  if (value.samples.length === 0) return { status: "empty" };
  if (value.samples.length > 2000) return { status: "invalid" };

  const samples: SignalSample[] = [];
  for (const sample of value.samples) {
    if (!isRecord(sample) || typeof sample.x !== "number" || typeof sample.y !== "number" || !Number.isFinite(sample.x) || !Number.isFinite(sample.y)) {
      return { status: "invalid" };
    }
    if (value.kind === "discrete" && !Number.isSafeInteger(sample.x)) return { status: "invalid" };
    samples.push({ x: sample.x, y: sample.y });
  }
  samples.sort((a, b) => a.x - b.x);
  if (samples.some((sample, i) => i > 0 && sample.x === samples[i - 1].x)) {
    return { status: "invalid" };
  }

  return {
    status: "ready",
    plot: { kind: value.kind, title: typeof value.title === "string" ? value.title : undefined, samples },
    xAxis: makeAxis(samples.map((sample) => sample.x)),
    yAxis: makeAxis(samples.map((sample) => sample.y)),
  };
}

export function axisPosition(value: number, axis: Axis): number {
  const min = axis.min / axis.scale;
  const max = axis.max / axis.scale;
  return (value / axis.scale - min) / (max - min);
}

export function axisTicks(axis: Axis, integer = false): number[] {
  const ticks = Array.from({ length: 5 }, (_, i) => {
    const fraction = i / 4;
    const value = (axis.min / axis.scale * (1 - fraction) + axis.max / axis.scale * fraction) * axis.scale;
    return integer ? Math.round(value) : value;
  });
  return [...new Set([...ticks, 0])].sort((a, b) => a - b);
}

export function formatTick(value: number): string {
  return String(Number(value.toPrecision(4)));
}
