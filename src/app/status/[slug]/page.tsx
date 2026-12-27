import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";

import { AutoRefresh } from "@/components/AutoRefresh";
import { CopyButton } from "@/components/CopyButton";
import { MonitorReport } from "@/components/MonitorReport";
import { StatusBadge } from "@/components/StatusBadge";
import { formatMskDateTime } from "@/lib/format";
import { displayStatus } from "@/lib/metrics";
import { getMonitorDetail, getPublicMonitorBySlug } from "@/lib/queries";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

interface StatusPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: StatusPageProps): Promise<Metadata> {
  const { slug } = await params;
  const monitor = await getPublicMonitorBySlug(slug).catch(() => null);
  if (!monitor) {
    return { title: "Статус-страница не найдена", robots: { index: false, follow: false } };
  }
  const prefix = monitor.isDemo ? "[Демо] " : "";
  const title = `${prefix}${monitor.name} — статус и доступность`;
  const description = `Статус «${monitor.name}»: доступность, время ответа, Core Web Vitals, история инцидентов и проверок. Обновляется автоматически.`;
  return {
    title,
    description,
    alternates: { canonical: `/status/${monitor.slug}` },
    openGraph: {
      title: `${title} — Пульс`,
      description,
      url: `/status/${monitor.slug}`,
      type: "website",
    },
  };
}

export default async function PublicStatusPage({ params }: StatusPageProps) {
  const { slug } = await params;
  const now = new Date();
  const monitor = await getPublicMonitorBySlug(slug);
  if (!monitor) notFound();
  const detail = await getMonitorDetail(monitor, now);
  const status = displayStatus(monitor.status, monitor.isActive);
  const pageUrl = absoluteUrl(`/status/${monitor.slug}`);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <Link
        href="/status"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Все статус-страницы
      </Link>

      <header className="mt-5 rounded-3xl border border-border bg-surface p-6 shadow-[0_24px_60px_-52px_rgba(8,23,40,0.6)] sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-primary-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-primary uppercase">
                Статус-страница
              </span>
              <StatusBadge status={status} size="sm" />
              {monitor.isDemo ? (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-amber-800 uppercase ring-1 ring-amber-600/20 ring-inset">
                  Демо · синтетические данные
                </span>
              ) : null}
            </div>
            <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] break-words text-foreground sm:text-4xl">
              {monitor.name}
            </h1>
            <a
              href={monitor.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="mt-2 inline-flex max-w-full items-center gap-1.5 font-mono text-sm break-all text-primary hover:text-primary-hover"
            >
              {monitor.url}
              <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
            </a>
            {monitor.isDemo ? (
              <p className="mt-3 max-w-2xl rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
                Это демонстрационный монитор: адрес использует зарезервированный домен .example, а проверки,
                инциденты и замеры Core Web Vitals сгенерированы для примера. Реальных запросов к сайту не
                выполняется.
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
            <AutoRefresh intervalMs={60_000} label="Автообновление раз в минуту" />
            <CopyButton value={pageUrl} label="Скопировать адрес страницы" />
            <p className="text-[11px] text-slate-500">Данные на {formatMskDateTime(now)} МСК</p>
          </div>
        </div>
      </header>

      <div className="mt-6">
        <MonitorReport detail={detail} now={now} />
      </div>

      <p className="mt-8 text-center text-xs text-slate-500">
        Страница публична, пока владелец не отключит публикацию.{" "}
        <Link href="/register" className="font-semibold text-primary hover:text-primary-hover">
          Сделать такую же для своего сайта
        </Link>
      </p>
    </div>
  );
}
