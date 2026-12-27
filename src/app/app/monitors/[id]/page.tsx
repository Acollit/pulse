import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Eye, Pencil } from "lucide-react";

import { AutoRefresh } from "@/components/AutoRefresh";
import { CopyButton } from "@/components/CopyButton";
import { MonitorActions } from "@/components/MonitorActions";
import { MonitorReport } from "@/components/MonitorReport";
import { StatusBadge } from "@/components/StatusBadge";
import { requireUser } from "@/lib/access";
import { formatMskDateTime } from "@/lib/format";
import { displayStatus } from "@/lib/metrics";
import { isUuid } from "@/lib/navigation";
import { getMonitorDetail, getMonitorForUser } from "@/lib/queries";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Монитор",
  robots: { index: false, follow: false },
};

interface MonitorPageProps {
  params: Promise<{ id: string }>;
}

export default async function MonitorDetailPage({ params }: MonitorPageProps) {
  const { id } = await params;
  const user = await requireUser(`/app/monitors/${id}`);
  if (!isUuid(id)) notFound();
  const monitor = await getMonitorForUser(user.id, id);
  if (!monitor) notFound();

  const now = new Date();
  const detail = await getMonitorDetail(monitor, now);
  const status = displayStatus(monitor.status, monitor.isActive);
  const publicUrl = absoluteUrl(`/status/${monitor.slug}`);

  return (
    <div>
      <Link
        href="/app"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        К мониторам
      </Link>

      <header className="mt-5 rounded-3xl border border-border bg-surface p-6 shadow-[0_24px_60px_-52px_rgba(8,23,40,0.6)] sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={status} size="sm" />
              {monitor.isDemo ? (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-slate-500 uppercase ring-1 ring-slate-200 ring-inset">
                  Демо
                </span>
              ) : null}
              {monitor.isActive ? null : (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-600 uppercase ring-1 ring-slate-200 ring-inset">
                  проверки на паузе
                </span>
              )}
            </div>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-[-0.03em] break-words text-foreground">
              {monitor.name}
            </h2>
            <a
              href={monitor.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="mt-1.5 inline-flex max-w-full items-center gap-1.5 font-mono text-sm break-all text-primary hover:text-primary-hover"
            >
              {monitor.url}
              <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-2.5 lg:items-end">
            <AutoRefresh intervalMs={30_000} label="Автообновление раз в 30 с" />
            {!monitor.isDemo ? (
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/app/monitors/${monitor.id}/edit`}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-slate-700 transition hover:border-primary/40 hover:text-primary"
                >
                  <Pencil className="size-4" aria-hidden="true" />
                  Редактировать
                </Link>
                {monitor.isPublic ? (
                  <Link
                    href={`/status/${monitor.slug}`}
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white transition hover:bg-primary"
                  >
                    <ExternalLink className="size-4" aria-hidden="true" />
                    Статус-страница
                  </Link>
                ) : null}
              </div>
            ) : null}
            {monitor.isPublic ? (
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded-lg bg-surface-muted px-2.5 py-1.5 font-mono text-[11px] text-slate-600 ring-1 ring-border ring-inset">
                  /status/{monitor.slug}
                </code>
                <CopyButton value={publicUrl} label="Скопировать URL" />
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Статус-страница скрыта. Включите публикацию в{" "}
                <Link
                  href={`/app/monitors/${monitor.id}/edit`}
                  className="font-semibold text-primary hover:text-primary-hover"
                >
                  настройках монитора
                </Link>
                .
              </p>
            )}
            <p className="text-[11px] text-slate-500">Данные на {formatMskDateTime(now)} МСК</p>
          </div>
        </div>

        <div className="mt-5">
          {monitor.isDemo ? (
            <p className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
              <Eye className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Демо-монитор доступен только для просмотра: проверки и замеры не запускаются, потому что адрес
              использует зарезервированный домен .example, а история сгенерирована. Сбросить демо-данные можно
              кнопкой в плашке выше.
            </p>
          ) : (
            <MonitorActions
              monitorId={monitor.id}
              isActive={monitor.isActive}
              perfEnabled={monitor.perfEnabled}
            />
          )}
        </div>
      </header>

      <div className="mt-6">
        <MonitorReport detail={detail} now={now} />
      </div>
    </div>
  );
}
