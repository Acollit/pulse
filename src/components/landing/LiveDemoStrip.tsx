import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { CwvBadge } from "@/components/CwvBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { formatMs, formatPercent, formatRelative } from "@/lib/format";
import { displayStatus, overallCwvRating } from "@/lib/metrics";
import type { MonitorWithStats } from "@/lib/queries";

/** Живая витрина демо-мониторов на лендинге: реальные строки из БД с пометкой «Демо». */
export function LiveDemoStrip({ items, now }: { items: MonitorWithStats[]; now: Date }) {
  if (items.length === 0) return null;

  return (
    <div className="rounded-3xl border border-white/12 bg-white/[0.055] p-2 shadow-[0_40px_80px_-50px_rgba(0,0,0,0.8)] backdrop-blur-xl">
      <div className="flex items-center justify-between gap-3 px-3 pt-2 pb-3 sm:px-4">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-slate-300 uppercase">
          <span className="relative flex size-2" aria-hidden="true">
            <span className="absolute inline-flex size-full rounded-full bg-emerald-400 opacity-60 motion-safe:animate-ping" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
          </span>
          Демо-стенд · данные из базы
        </p>
        <Link
          href="/status"
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 transition hover:text-emerald-200"
        >
          Все статус-страницы
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <ul className="space-y-1.5">
        {items.map(({ monitor, uptime24h, avgResponse24h, latestPerf }) => {
          const status = displayStatus(monitor.status, monitor.isActive);
          const cwv = overallCwvRating(latestPerf);
          return (
            <li key={monitor.id}>
              <Link
                href={`/status/${monitor.slug}`}
                className="group grid gap-3 rounded-2xl bg-ink-soft/80 px-3 py-3 ring-1 ring-white/8 transition hover:bg-ink-soft hover:ring-emerald-400/30 sm:grid-cols-[minmax(0,1.5fr)_auto_auto_auto] sm:items-center sm:px-4"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-semibold text-white">
                    <span className="truncate">{monitor.name}</span>
                    <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide text-slate-300 uppercase">
                      Демо
                    </span>
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-400">{monitor.url}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <StatusBadge status={status} size="sm" />
                  {monitor.perfEnabled ? (
                    <CwvBadge rating={cwv} prefix="" size="sm" />
                  ) : (
                    <span className="rounded-full bg-white/8 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                      CWV выкл.
                    </span>
                  )}
                </div>
                <dl className="flex gap-4 font-mono text-xs sm:justify-end">
                  <div>
                    <dt className="text-[10px] tracking-wide text-slate-500 uppercase">24 ч</dt>
                    <dd className="font-semibold text-slate-100">{formatPercent(uptime24h.percent)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] tracking-wide text-slate-500 uppercase">отклик</dt>
                    <dd className="font-semibold text-slate-100">{formatMs(avgResponse24h)}</dd>
                  </div>
                </dl>
                <p className="hidden text-right text-[11px] text-slate-400 lg:block">
                  проверка {monitor.lastCheckedAt ? formatRelative(monitor.lastCheckedAt, now) : "ещё не была"}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
