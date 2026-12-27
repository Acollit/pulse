import type { Metadata } from "next";
import Link from "next/link";
import { Siren } from "lucide-react";

import { AutoRefresh } from "@/components/AutoRefresh";
import { IncidentList } from "@/components/IncidentList";
import { requireUser } from "@/lib/access";
import { formatDuration } from "@/lib/format";
import { listIncidentsForUser } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Инциденты",
  description: "Журнал инцидентов по вашим мониторам: причина, длительность и статус восстановления.",
  robots: { index: false, follow: false },
};

export default async function IncidentsPage() {
  const user = await requireUser("/app/incidents");
  const now = new Date();
  const incidents = await listIncidentsForUser(user.id, 100);
  const active = incidents.filter((incident) => incident.resolvedAt === null);
  const resolved = incidents.filter((incident) => incident.resolvedAt !== null);
  const totalDowntimeSeconds = resolved.reduce(
    (sum, incident) =>
      sum + Math.max(0, Math.round((incident.resolvedAt!.getTime() - incident.startedAt.getTime()) / 1000)),
    0,
  );
  const activeSeconds = active.reduce(
    (sum, incident) => sum + Math.max(0, Math.round((now.getTime() - incident.startedAt.getTime()) / 1000)),
    0,
  );
  const averageSeconds = resolved.length > 0 ? Math.round(totalDowntimeSeconds / resolved.length) : null;

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold tracking-[-0.025em] text-foreground">Инциденты</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
            Инцидент открывается, когда сбоев подряд набирается не меньше порога монитора, и закрывается первым
            же успешным ответом. Повторные сбои внутри одного инцидента не создают новых записей и алертов.
          </p>
        </div>
        <AutoRefresh intervalMs={60_000} label="Автообновление раз в минуту" />
      </div>

      <section aria-label="Сводка по инцидентам" className="mt-6 grid gap-3 sm:grid-cols-3">
        <div
          className={`rounded-2xl border p-4 ${
            active.length > 0 ? "border-rose-200 bg-rose-50" : "border-border bg-surface"
          }`}
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
            <Siren className="size-3.5" aria-hidden="true" />
            Идут сейчас
          </p>
          <p className={`mt-1.5 font-mono text-2xl font-bold ${active.length > 0 ? "text-rose-700" : "text-foreground"}`}>
            {active.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {active.length > 0 ? `Суммарно уже ${formatDuration(activeSeconds)}` : "Все инциденты закрыты"}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">Восстановлено</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-foreground">{resolved.length}</p>
          <p className="mt-1 text-[11px] text-slate-500">Загружено последних записей: {incidents.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
            Средний простой
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-foreground">
            {averageSeconds === null ? "—" : formatDuration(averageSeconds)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">По восстановленным инцидентам</p>
        </div>
      </section>

      {active.length > 0 ? (
        <section className="mt-8">
          <h3 className="text-sm font-bold tracking-wide text-rose-800 uppercase">Активные инциденты</h3>
          <div className="mt-3">
            <IncidentList incidents={active} now={now} showMonitor />
          </div>
        </section>
      ) : null}

      <section className="mt-8">
        <h3 className="text-sm font-bold tracking-wide text-slate-600 uppercase">История</h3>
        <div className="mt-3">
          {incidents.length === 0 ? (
            <div className="grid place-items-center rounded-3xl border border-dashed border-border bg-surface px-6 py-14 text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
                <Siren className="size-6" aria-hidden="true" />
              </span>
              <p className="mt-3 text-base font-bold text-foreground">Инцидентов пока не было</p>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                Когда монитор достигнет порога сбоев подряд, здесь появится запись с причиной, временем начала и
                длительностью. Если подключён Telegram, одновременно придёт уведомление.
              </p>
              <Link
                href="/app"
                className="mt-4 inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover"
              >
                К мониторам
              </Link>
            </div>
          ) : resolved.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-8 text-center text-sm text-muted">
              Восстановленных инцидентов пока нет — активные показаны выше.
            </div>
          ) : (
            <IncidentList incidents={resolved} now={now} showMonitor />
          )}
        </div>
      </section>
    </div>
  );
}
