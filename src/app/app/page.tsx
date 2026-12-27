import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ArrowUpRight, ExternalLink, Globe2, Plus, Radio, Siren } from "lucide-react";

import { AutoRefresh } from "@/components/AutoRefresh";
import { CwvBadge } from "@/components/CwvBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { requireUser } from "@/lib/access";
import { formatMs, formatPercent, formatRelative } from "@/lib/format";
import { displayStatus, overallCwvRating } from "@/lib/metrics";
import { listMonitorsForUser } from "@/lib/queries";
import { MAX_MONITORS_PER_USER } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Мониторы",
  description: "Дашборд «Пульса»: статус, аптайм, отклик и Core Web Vitals ваших мониторов.",
  robots: { index: false, follow: false },
};

export default async function AppDashboardPage() {
  const user = await requireUser("/app");
  const now = new Date();
  const items = await listMonitorsForUser(user.id, now);
  const active = items.filter((item) => item.monitor.isActive);
  const down = active.filter((item) => item.monitor.status === "down").length;
  const degraded = active.filter((item) => item.monitor.status === "degraded").length;
  const openIncidents = active.filter((item) => item.monitor.status === "down").length;
  const publicCount = items.filter((item) => item.monitor.isPublic).length;
  const cwvRated = items
    .map((item) => overallCwvRating(item.latestPerf))
    .filter((rating) => rating !== "unknown");
  const goodCwv = cwvRated.filter((rating) => rating === "good").length;

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold tracking-[-0.025em] text-foreground">
            {user.isDemo ? "Демо-мониторы" : "Мои мониторы"}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            {items.length === 0
              ? "Добавьте первый сайт — «Пульс» начнёт проверять его по расписанию."
              : user.isDemo
                ? "Три демо-монитора с синтетической историей: магазин и блог работают, API сейчас недоступен."
                : `Использовано ${items.length} из ${MAX_MONITORS_PER_USER} мониторов. Нажмите на монитор, чтобы открыть детали, историю и инциденты.`}
          </p>
        </div>
        <AutoRefresh intervalMs={30_000} label="Автообновление раз в 30 с" />
      </div>

      {items.length > 0 ? (
        <section aria-label="Сводка" className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
              <Radio className="size-3.5" aria-hidden="true" />
              Активные мониторы
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-foreground">
              {active.length}
              <span className="text-base font-medium text-slate-400"> / {items.length}</span>
            </p>
          </div>
          <div
            className={`rounded-2xl border p-4 ${
              down > 0 ? "border-rose-200 bg-rose-50" : "border-border bg-surface"
            }`}
          >
            <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
              <Siren className="size-3.5" aria-hidden="true" />
              Недоступны сейчас
            </p>
            <p className={`mt-1.5 font-mono text-2xl font-bold ${down > 0 ? "text-rose-700" : "text-foreground"}`}>
              {down}
              {degraded > 0 ? (
                <span className="ml-2 text-xs font-semibold text-amber-700">+ {degraded} со сбоем</span>
              ) : null}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
              <Activity className="size-3.5" aria-hidden="true" />
              Core Web Vitals
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-foreground">
              {goodCwv}
              <span className="text-base font-medium text-slate-400"> / {cwvRated.length} хорошо</span>
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
              <Globe2 className="size-3.5" aria-hidden="true" />
              Публичные страницы
            </p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-foreground">
              {publicCount}
              <span className="text-base font-medium text-slate-400"> / {items.length}</span>
            </p>
          </div>
        </section>
      ) : null}

      {items.length === 0 ? (
        <div className="mt-6 grid place-items-center rounded-3xl border border-dashed border-border bg-surface px-6 py-16 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
            <Activity className="size-7" aria-hidden="true" />
          </span>
          <h3 className="mt-4 text-xl font-bold tracking-[-0.02em] text-foreground">Пока ни одного монитора</h3>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
            Добавьте адрес сайта или API — «Пульс» начнёт проверять его с выбранным интервалом, считать аптайм и
            отклик, а по желанию — измерять Core Web Vitals и публиковать статус-страницу.
          </p>
          <Link
            href="/app/monitors/new"
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover"
          >
            <Plus className="size-4" aria-hidden="true" />
            Добавить первый монитор
          </Link>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 lg:grid-cols-2">
          {items.map(({ monitor, uptime24h, uptime7d, avgResponse24h, latestPerf }) => {
            const status = displayStatus(monitor.status, monitor.isActive);
            const cwv = overallCwvRating(latestPerf);
            return (
              <li key={monitor.id}>
                <article className="flex h-full flex-col rounded-3xl border border-border bg-surface p-5 shadow-[0_24px_60px_-52px_rgba(8,23,40,0.6)] transition hover:border-primary/30">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold tracking-[-0.02em] text-foreground">
                          <Link href={`/app/monitors/${monitor.id}`} className="hover:text-primary">
                            {monitor.name}
                          </Link>
                        </h3>
                        {monitor.isDemo ? (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-slate-500 uppercase ring-1 ring-slate-200 ring-inset">
                            Демо
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 truncate font-mono text-xs text-slate-500">{monitor.url}</p>
                    </div>
                    <StatusBadge status={status} />
                  </div>

                  <dl className="mt-4 grid grid-cols-3 gap-3 rounded-2xl bg-surface-muted p-3.5">
                    <div>
                      <dt className="text-[10px] font-semibold tracking-[0.08em] text-slate-500 uppercase">24 часа</dt>
                      <dd className="mt-0.5 font-mono text-base font-bold text-foreground">
                        {formatPercent(uptime24h.percent)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold tracking-[0.08em] text-slate-500 uppercase">7 дней</dt>
                      <dd className="mt-0.5 font-mono text-base font-bold text-foreground">
                        {formatPercent(uptime7d.percent)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold tracking-[0.08em] text-slate-500 uppercase">Отклик</dt>
                      <dd className="mt-0.5 font-mono text-base font-bold text-foreground">
                        {formatMs(avgResponse24h)}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {monitor.perfEnabled ? (
                      <CwvBadge rating={cwv} size="sm" />
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200 ring-inset">
                        CWV отключены
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 ring-inset">
                      каждые {monitor.intervalMin} мин
                    </span>
                    {monitor.isPublic ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
                        <Globe2 className="size-3" aria-hidden="true" />
                        публичный
                      </span>
                    ) : null}
                    {monitor.keyword ? (
                      <span className="max-w-full truncate rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 ring-1 ring-slate-200 ring-inset">
                        «{monitor.keyword}»
                      </span>
                    ) : null}
                  </div>

                  {monitor.lastError && monitor.isActive ? (
                    <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs leading-relaxed text-rose-800">
                      {monitor.lastError}
                    </p>
                  ) : null}

                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
                    <p className="text-xs text-slate-500">
                      {monitor.lastCheckedAt
                        ? `Проверен ${formatRelative(monitor.lastCheckedAt, now)}`
                        : "Проверок ещё не было"}
                    </p>
                    <div className="flex items-center gap-2">
                      {monitor.isPublic ? (
                        <Link
                          href={`/status/${monitor.slug}`}
                          className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-primary/40 hover:text-primary"
                        >
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                          Статус
                        </Link>
                      ) : null}
                      <Link
                        href={`/app/monitors/${monitor.id}`}
                        className="inline-flex items-center gap-1 rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-primary"
                      >
                        Открыть
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {openIncidents > 0 ? (
        <p className="mt-6 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <Siren className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Открытых инцидентов: {openIncidents}. Полная история — в разделе{" "}
            <Link href="/app/incidents" className="font-semibold underline underline-offset-2">
              «Инциденты»
            </Link>
            .
          </span>
        </p>
      ) : null}
    </div>
  );
}
