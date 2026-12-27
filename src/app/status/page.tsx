import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ArrowUpRight, Globe2 } from "lucide-react";

import { AutoRefresh } from "@/components/AutoRefresh";
import { CwvBadge } from "@/components/CwvBadge";
import { StatusBadge, StatusDot } from "@/components/StatusBadge";
import { UptimeBars } from "@/components/UptimeBars";
import { formatMs, formatMskDateTime, formatPercent, formatRelative } from "@/lib/format";
import { displayStatus, overallCwvRating } from "@/lib/metrics";
import { getMonitorDetail, listPublicMonitors } from "@/lib/queries";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Статус-страницы сайтов",
  description:
    "Публичные статус-страницы «Пульса»: доступность сайтов, аптайм за 24 часа и 7 дней, средний отклик, Core Web Vitals и открытые инциденты.",
  alternates: { canonical: "/status" },
  openGraph: {
    title: "Статус-страницы сайтов — Пульс",
    description: "Доступность сайтов, аптайм, отклик и Core Web Vitals на одной странице.",
    url: "/status",
  },
};

interface StatusDirectoryProps {
  searchParams: Promise<{ filter?: string | string[] }>;
}

export default async function StatusDirectoryPage({ searchParams }: StatusDirectoryProps) {
  const raw = await searchParams;
  const filter = Array.isArray(raw.filter) ? raw.filter[0] : raw.filter;
  const now = new Date();
  const monitors = await listPublicMonitors(now);
  const decorated = await Promise.all(
    monitors.map(async (item) => ({
      ...item,
      detail: await getMonitorDetail(item.monitor, now),
    })),
  );
  const filtered = filter === "demo" ? decorated.filter((item) => item.monitor.isDemo) : decorated;
  const realCount = decorated.filter((item) => !item.monitor.isDemo).length;
  const problemCount = decorated.filter(
    (item) => item.monitor.isActive && (item.monitor.status === "down" || item.monitor.status === "degraded"),
  ).length;
  const allGood = decorated.length > 0 && problemCount === 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs font-semibold tracking-[0.18em] text-primary uppercase">Публичный статус</p>
          <h1 className="mt-2.5 text-3xl font-extrabold tracking-[-0.03em] text-foreground sm:text-4xl">
            Статус-страницы сайтов
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">
            Сюда попадают мониторы, владельцы которых включили публикацию. Демо-мониторы помечены значком «Демо»:
            их данные синтетические и нужны, чтобы показать, как выглядит страница.
          </p>
        </div>
        <AutoRefresh intervalMs={60_000} label="Обновляется раз в минуту" />
      </div>

      {decorated.length > 0 ? (
        <div
          className={`mt-8 flex items-start gap-3 rounded-2xl border px-5 py-4 ${
            allGood
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <span
            className={`mt-1 inline-block size-2.5 shrink-0 rounded-full ${allGood ? "bg-emerald-500" : "bg-amber-500"}`}
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-bold">
              {allGood
                ? "Все опубликованные мониторы работают без сбоев"
                : `Есть проблемы: ${problemCount} из ${decorated.length} ${problemCount === 1 ? "монитора" : "мониторов"} требуют внимания`}
            </p>
            <p className="mt-0.5 text-xs opacity-80">
              Проверено {formatMskDateTime(now)} МСК · всего опубликовано {decorated.length}, из них реальных{" "}
              {realCount}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Link
          href="/status"
          className={`rounded-full px-4 py-2 text-sm font-medium transition ${
            filter !== "demo" ? "bg-ink text-white" : "border border-border bg-surface text-slate-600 hover:text-primary"
          }`}
        >
          Все ({decorated.length})
        </Link>
        <Link
          href="/status?filter=demo"
          className={`rounded-full px-4 py-2 text-sm font-medium transition ${
            filter === "demo" ? "bg-ink text-white" : "border border-border bg-surface text-slate-600 hover:text-primary"
          }`}
        >
          Только демо ({decorated.length - realCount})
        </Link>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-8 grid place-items-center rounded-3xl border border-dashed border-border bg-surface px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
            <Globe2 className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-foreground">Публичных мониторов пока нет</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
            {filter === "demo"
              ? "Демо-данные ещё не засеяны. Запустите npm run db:seed — и здесь появятся три демо-страницы."
              : "Владельцы мониторов ещё не включили публикацию. Зарегистрируйтесь и откройте свой монитор — он появится в этом каталоге."}
          </p>
          <Link
            href="/register"
            className="mt-5 inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover"
          >
            Создать аккаунт
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {filtered.map(({ monitor, uptime24h, uptime7d, avgResponse24h, latestPerf, detail }) => {
            const status = displayStatus(monitor.status, monitor.isActive);
            const openIncident = detail.incidents.find((incident) => incident.resolvedAt === null);
            return (
              <li key={monitor.id}>
                <article className="rounded-2xl border border-border bg-surface p-5 shadow-[0_20px_50px_-46px_rgba(8,23,40,0.55)] transition hover:border-primary/30">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold tracking-[-0.02em] text-foreground">
                          <Link href={`/status/${monitor.slug}`} className="hover:text-primary">
                            {monitor.name}
                          </Link>
                        </h2>
                        <StatusBadge status={status} size="sm" />
                        {monitor.isDemo ? (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-slate-500 uppercase ring-1 ring-slate-200 ring-inset">
                            Демо
                          </span>
                        ) : null}
                        {monitor.perfEnabled ? <CwvBadge rating={overallCwvRating(latestPerf)} size="sm" /> : null}
                      </div>
                      <p className="mt-1 truncate font-mono text-xs text-slate-500">{monitor.url}</p>
                      <p className="mt-2 text-sm text-slate-600">
                        {openIncident
                          ? `Идёт инцидент: ${openIncident.summary} · уже ${formatRelative(openIncident.startedAt, now).replace("назад", "").trim()}`
                          : monitor.isActive
                            ? `Последняя проверка ${monitor.lastCheckedAt ? formatRelative(monitor.lastCheckedAt, now) : "ещё не выполнялась"}`
                            : "Мониторинг приостановлен владельцем"}
                      </p>
                    </div>
                    <div className="grid shrink-0 grid-cols-3 gap-4 md:text-right">
                      <div>
                        <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">24 часа</p>
                        <p className="mt-0.5 font-mono text-base font-bold text-foreground">
                          {formatPercent(uptime24h.percent)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">7 дней</p>
                        <p className="mt-0.5 font-mono text-base font-bold text-foreground">
                          {formatPercent(uptime7d.percent)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">Отклик</p>
                        <p className="mt-0.5 font-mono text-base font-bold text-foreground">
                          {formatMs(avgResponse24h)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4">
                    <UptimeBars days={detail.uptimeDays} />
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
                    <p className="flex items-center gap-2 text-xs text-slate-500">
                      <StatusDot status={status} />
                      {monitor.isDemo
                        ? "Синтетическая история для демонстрации"
                        : `Интервал проверки: каждые ${monitor.intervalMin} мин`}
                    </p>
                    <Link
                      href={`/status/${monitor.slug}`}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-hover"
                    >
                      Открыть страницу
                      <ArrowUpRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-8 flex items-center gap-2 text-xs text-slate-500">
        <Activity className="size-3.5" aria-hidden="true" />
        Канонический адрес каталога: {absoluteUrl("/status")}
      </p>
    </div>
  );
}
