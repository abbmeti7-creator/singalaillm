import { axisPosition, axisTicks, formatTick, prepareSignalPlot } from "../signal-plot";

interface SignalPlotProps {
  data: unknown;
}

const width = 640;
const height = 300;
const left = 78;
const right = 604;
const top = 36;
const bottom = 244;

export default function SignalPlot({ data }: SignalPlotProps) {
  const result = prepareSignalPlot(data);
  if (result.status !== "ready") {
    return (
      <div role="status" dir="rtl" className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-sm text-[var(--muted)]">
        {result.status === "empty" ? "داده‌ای برای رسم نمودار وجود ندارد." : "داده‌های نمودار معتبر نیستند."}
      </div>
    );
  }

  const { plot, xAxis, yAxis } = result;
  const discrete = plot.kind === "discrete";
  const label = discrete ? "سیگنال گسسته" : "سیگنال پیوسته";
  const x = (value: number) => left + axisPosition(value, xAxis) * (right - left);
  const y = (value: number) => bottom - axisPosition(value, yAxis) * (bottom - top);
  const zeroX = x(0);
  const zeroY = y(0);
  const path = plot.samples.map((sample, i) => `${i === 0 ? "M" : "L"} ${x(sample.x)} ${y(sample.y)}`).join(" ");

  return (
    <figure dir="rtl" className="my-4 min-w-0 w-full rounded-2xl border border-[var(--border)] bg-[var(--app-bg)] p-3 sm:p-4">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="min-w-0 break-words font-bold text-[var(--app-fg)]">{plot.title || label}</span>
        <span className="text-xs text-[var(--muted)]">{label}</span>
      </figcaption>
      <div className="w-full overflow-x-auto" dir="ltr">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label}، ${plot.samples.length} نمونه`} className="block h-auto w-full min-w-[320px]" xmlns="http://www.w3.org/2000/svg">
          <g fontSize="12" fill="var(--muted)" textAnchor="middle" style={{ fontFamily: "system-ui, sans-serif" }}>
            {axisTicks(xAxis, discrete).map((tick) => (
              <g key={`x-${tick}`}>
                <line x1={x(tick)} x2={x(tick)} y1={top} y2={bottom} stroke="var(--border)" strokeOpacity="0.24" strokeDasharray="4 4" />
                <text x={x(tick)} y={bottom + 22}>{formatTick(tick)}</text>
              </g>
            ))}
            {axisTicks(yAxis).map((tick) => (
              <g key={`y-${tick}`}>
                <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke="var(--border)" strokeOpacity="0.24" strokeDasharray="4 4" />
                <text x={left - 10} y={y(tick) + 4} textAnchor="end">{formatTick(tick)}</text>
              </g>
            ))}
          </g>
          <g stroke="var(--muted)" strokeWidth="1.3">
            <line x1={left} y1={zeroY} x2={right} y2={zeroY} />
            <line x1={zeroX} y1={top} x2={zeroX} y2={bottom} />
          </g>
          <g fill="var(--app-fg)" fontSize="14" style={{ fontFamily: "system-ui, sans-serif" }}>
            <text x={right} y={height - 10} textAnchor="end">{discrete ? "n" : "t"}</text>
            <text x={left} y={18}>{discrete ? "x[n]" : "x(t)"}</text>
          </g>
          {discrete ? (
            <g stroke="var(--accent-strong)" strokeWidth="2" fill="var(--accent-strong)">
              {plot.samples.map((sample) => (
                <g key={sample.x}>
                  <line x1={x(sample.x)} x2={x(sample.x)} y1={zeroY} y2={y(sample.y)} />
                  <circle cx={x(sample.x)} cy={y(sample.y)} r="3.6" />
                </g>
              ))}
            </g>
          ) : (
            <g stroke="var(--accent-strong)" strokeWidth="2.5" fill="none">
              <path d={path} strokeLinejoin="round" strokeLinecap="round" />
              {plot.samples.length === 1 && <circle cx={x(plot.samples[0].x)} cy={y(plot.samples[0].y)} r="3.6" fill="var(--accent-strong)" />}
            </g>
          )}
        </svg>
      </div>
      <p className="mt-1 text-xs text-[var(--muted)]">
        {plot.samples.length} نمونه{discrete ? " · نمایش ساقه‌ای" : " · اتصال خطی نمونه‌های زمانی"}
      </p>
    </figure>
  );
}
