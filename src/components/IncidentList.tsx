import Link from "next/link";
import { CheckCircle2, Siren } from "lucide-react";

import type { IncidentRow } from "@/db/schema";
import { formatDuration, formatMskDateTimeWithYear, formatRelative } from "@/lib/format";

const CAUSE_LABELS: Record<string, string> = {
  timeout: "Таймаут",
  http_status: "HTTP-статус",
  keyword: "Ключевая фраза",
  network: "Сеть / DNS / TLS",
  blocked: "Заблокированный адрес",
  invalid_url: "Некорректный URL",
  redirect: "Перенаправления",
  unknown: "Неизвестная причина",
};

export interface IncidentListItem extends IncidentRow {
  monitorName?: string;
}

export function IncidentList({
  incidents,
  now,
  showMonitor = false,
  compact = false,
}: {
  incidents: IncidentListItem[];
  now: Date;
  showMonitor?: boolean;
  compact?: boolean;
}) {
  if (incidents.length === 0) {
    return (
      <div className="grid place-items-center rounded-2xl border border-dashed border-border bg-surface-muted px-6 py-10 text-center">
        <CheckCircle2 className="size-7 text-emerald-600" aria-hidden="true" />
        <p className="mt-2 text-sm font-semibold text-foreground">Инцидентов не было</p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
          Инцидент создаётся, когда число сбоев подряд достигает порога монитора. Пока сбоев ниже порога, статус
          остаётся «Есть сбой».
        </p>
      </div>
    );
  }

  return (
    <ol className="space-y-2.5">
      {incidents.map((incident) => {
        const active = incident.resolvedAt === null;
        const durationSeconds = Math.max(
          0,
          Math.round(((incident.resolvedAt ?? now).getTime() - incident.startedAt.getTime()) / 1000),
        );
        return (
          <li
            key={incident.id}
            className={`rounded-2xl border p-4 ${
              active ? "border-rose-200 bg-rose-50/70" : "border-border bg-surface"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${
                    active ? "bg-rose-600 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <Siren className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                    {showMonitor && incident.monitorName ? (
                      <Link href={`/app/monitors/${incident.monitorId}`} className="hover:text-primary">
                        {incident.monitorName}
                      </Link>
                    ) : (
                      <span>{CAUSE_LABELS[incident.cause] ?? incident.cause}</span>
                    )}
                    {active ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                        <span className="size-1.5 rounded-full bg-white motion-safe:animate-pulse-soft" aria-hidden="true" />
                        идёт сейчас
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-emerald-700 uppercase ring-1 ring-emerald-600/15 ring-inset">
                        восстановлен
                      </span>
                    )}
                    {incident.isDemo ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500 uppercase ring-1 ring-slate-200 ring-inset">
                        Демо
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-sm break-words text-slate-600">{incident.summary}</p>
                  {showMonitor && incident.monitorName ? (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {CAUSE_LABELS[incident.cause] ?? incident.cause}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-mono text-sm font-bold text-foreground">{formatDuration(durationSeconds)}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {active ? `начался ${formatRelative(incident.startedAt, now)}` : "длительность"}
                </p>
              </div>
            </div>
            {!compact ? (
              <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 border-t border-border/70 pt-2.5 font-mono text-[11px] text-slate-500">
                <div className="flex gap-1.5">
                  <dt>Начало:</dt>
                  <dd>{formatMskDateTimeWithYear(incident.startedAt, now)} МСК</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt>Восстановление:</dt>
                  <dd>
                    {incident.resolvedAt
                      ? `${formatMskDateTimeWithYear(incident.resolvedAt, now)} МСК`
                      : "ещё не восстановлен"}
                  </dd>
                </div>
              </dl>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
