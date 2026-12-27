import { Gauge } from "lucide-react";

import { CwvBadge } from "@/components/CwvBadge";
import type { PerfCheckRow } from "@/db/schema";
import { formatCls, formatMs, formatMskDateTimeWithYear, formatScore } from "@/lib/format";
import { overallCwvRating, rateCls, rateInp, rateLcp, type CwvRating } from "@/lib/metrics";

const RATING_TEXT: Record<CwvRating, string> = {
  good: "text-emerald-700",
  "needs-improvement": "text-amber-700",
  poor: "text-rose-700",
  unknown: "text-slate-500",
};

function MetricRow({
  label,
  hint,
  value,
  rating,
}: {
  label: string;
  hint: string;
  value: string;
  rating: CwvRating;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface-muted p-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-xs font-bold tracking-wide text-slate-500 uppercase">{label}</span>
        {rating !== "unknown" ? <CwvBadge rating={rating} prefix="" size="sm" /> : null}
      </div>
      <p className={`mt-2 font-mono text-2xl font-bold tracking-tight ${RATING_TEXT[rating]}`}>{value}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">{hint}</p>
    </div>
  );
}

/**
 * Панель Core Web Vitals по последнему замеру PageSpeed Insights.
 * Показывает метрики и честно поясняет, что лабораторные и полевые данные — разные источники.
 */
export function CwvPanel({
  latest,
  history = [],
  now,
  isDemo = false,
}: {
  latest: PerfCheckRow | null;
  history?: PerfCheckRow[];
  now: Date;
  isDemo?: boolean;
}) {
  if (!latest) {
    return (
      <section className="rounded-3xl border border-border bg-surface p-6">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
            <Gauge className="size-4" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-bold tracking-[-0.02em] text-foreground">Core Web Vitals</h2>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          Замеров ещё не было. Нажмите «Измерить Core Web Vitals» — «Пульс» запросит мобильный аудит через
          PageSpeed Insights. Без ключа PAGESPEED_API_KEY Google может ответить 429 (квота исчерпана).
        </p>
      </section>
    );
  }

  const overall = overallCwvRating(latest);
  const inpNote =
    latest.inpMs === null
      ? "Полевых данных CrUX для этого сайта пока нет — метрика появится, когда Google накопит статистику."
      : "Полевая метрика CrUX (75-й перцентиль): так взаимодействуют с сайтом реальные пользователи.";

  return (
    <section className="rounded-3xl border border-border bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
            <Gauge className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-[-0.02em] text-foreground">Core Web Vitals</h2>
            <p className="text-xs text-slate-500">
              PageSpeed Insights, мобильная стратегия · {formatMskDateTimeWithYear(latest.checkedAt, now)} МСК
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isDemo || latest.isDemo ? (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-slate-500 uppercase ring-1 ring-slate-200 ring-inset">
              Демо-замер
            </span>
          ) : null}
          <CwvBadge rating={overall} />
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricRow
          label="LCP"
          hint="Лабораторно: Largest Contentful Paint, когда виден главный контент. Хорошо ≤ 2,5 с."
          value={formatMs(latest.lcpMs)}
          rating={rateLcp(latest.lcpMs)}
        />
        <MetricRow
          label="INP"
          hint={inpNote}
          value={latest.inpMs === null ? "нет данных" : formatMs(latest.inpMs)}
          rating={rateInp(latest.inpMs)}
        />
        <MetricRow
          label="CLS"
          hint="Лабораторно: Cumulative Layout Shift, скачки вёрстки. Хорошо ≤ 0,1."
          value={formatCls(latest.cls)}
          rating={rateCls(latest.cls)}
        />
        <div className="rounded-2xl border border-border bg-ink p-4 text-white">
          <span className="font-mono text-xs font-bold tracking-wide text-slate-400 uppercase">
            Performance
          </span>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-emerald-300">
            {formatScore(latest.performanceScore)}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Оценка Lighthouse. TBT {formatMs(latest.tbtMs)} · TTFB {formatMs(latest.ttfbMs)}.
          </p>
        </div>
      </div>

      {history.length > 1 ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <caption className="sr-only">История замеров Core Web Vitals</caption>
            <thead>
              <tr className="border-b border-border text-[11px] font-semibold tracking-[0.08em] text-slate-500 uppercase">
                <th className="py-2 pr-4 font-semibold">Дата (МСК)</th>
                <th className="py-2 pr-4 font-semibold">LCP</th>
                <th className="py-2 pr-4 font-semibold">INP</th>
                <th className="py-2 pr-4 font-semibold">CLS</th>
                <th className="py-2 text-right font-semibold">Score</th>
              </tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.id} className="border-b border-border/70 last:border-0">
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                    {formatMskDateTimeWithYear(row.checkedAt, now)}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-xs">
                    <span className={RATING_TEXT[rateLcp(row.lcpMs)]}>{formatMs(row.lcpMs)}</span>
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-xs">
                    <span className={RATING_TEXT[rateInp(row.inpMs)]}>
                      {row.inpMs === null ? "—" : formatMs(row.inpMs)}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-xs">
                    <span className={RATING_TEXT[rateCls(row.cls)]}>{formatCls(row.cls)}</span>
                  </td>
                  <td className="py-2.5 text-right font-mono text-xs font-semibold text-slate-700">
                    {formatScore(row.performanceScore)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
