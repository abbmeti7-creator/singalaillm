import Link from "next/link";
import SignalPlot from "../../features/plots/components/SignalPlot";
import type { SignalPlotData } from "../../features/plots/signal-plot";

const continuous: SignalPlotData = {
  kind: "continuous",
  title: "نمونه پیوسته — موج سینوسی",
  samples: Array.from({ length: 161 }, (_, i) => {
    const t = (i - 80) / 20;
    return { x: t, y: Math.sin(Math.PI * t / 2) };
  }),
};

const discrete: SignalPlotData = {
  kind: "discrete",
  title: "نمونه گسسته — دنباله کسینوسی",
  samples: Array.from({ length: 13 }, (_, i) => {
    const n = i - 6;
    return { x: n, y: Math.cos(Math.PI * n / 3) };
  }),
};

export default function SignalPlotsPage() {
  return (
    <main dir="rtl" className="signal-app min-h-dvh w-full px-4 py-8 text-[var(--app-fg)] sm:px-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-xl font-bold sm:text-2xl">نمودارهای سیگنال — پیش‌نمایش</h1>
          <Link href="/" className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent-strong)]">بازگشت به گفتگو</Link>
        </header>
        <p className="mb-4 text-sm leading-7 text-[var(--muted)]">داده‌های این صفحه نمونه‌های محلی برای تست نمایش هستند؛ از کتاب، سرور یا هوش مصنوعی دریافت نشده‌اند.</p>
        <SignalPlot data={continuous} />
        <SignalPlot data={discrete} />
        <h2 className="mb-2 mt-7 font-bold">تست حالت‌های خطا</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <SignalPlot data={{ kind: "continuous", samples: [] }} />
          <SignalPlot data={{ kind: "discrete", samples: [{ x: 0.5, y: 1 }] }} />
        </div>
      </div>
    </main>
  );
}
