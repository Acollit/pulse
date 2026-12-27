import type { ReactNode } from "react";
import { Clock3, Gauge, History, Siren, Timer } from "lucide-react";

import { ChecksTable } from "@/components/ChecksTable";
import { CwvPanel } from "@/components/CwvPanel";
import { IncidentList } from "@/components/IncidentList";
import { ResponseChart, type ResponsePoint } from "@/components/ResponseChart";
import { UptimeBars } from "@/components/UptimeBars";
import { formatDuration, formatMs, formatMskTime, formatPercent, formatRelative } from "@/lib/format";
import { STATUS_HINTS, displayStatus } from "@/lib/metrics";
import type { MonitorDetail } from "@/lib/queries";

function StatCard({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        accent ? "border-ink bg-ink text-white" : "border-border bg-surface"
      }`}
    >
      <p className={`text-[11px] font-semibold tracking-[0.1em] uppercase ${accent ? "text-slate-400" : "text-slate-500"}`}>
        {label}
      </p>
      <p className={`mt-1.5 font-mono text-xl font-bold tracking-tight ${accent ? "text-emerald-300" : "text-foreground"}`}>
        {value}
      </p>
      {hint ? (
        <p className={`mt-1 text-[11px] leading-relaxed ${accent ? "text-slate-400" : "text-slate-500"}`}>{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * Подробный отчёт по монитору: статус, аптайм, отклик, Core Web Vitals, инциденты и последние проверки.
 * Используется и в личном кабинете, и на публичной статус-странице.
 */
export function MonitorReport({
  detail,
  now,
  actions,
}: {
  detail: MonitorDetail;
  now: Date;
  actions?: ReactNode;
}) {
  const { monitor } = detail;
  const status = displayStatus(monitor.status, monitor.isActive);
  const openIncident = detail.incidents.find((incident) => incident.resolvedAt === null);
  const demo = monitor.isDemo;
  const successChecks = detail.checks.filter((check) => check.ok && check.responseMs !== null);
  const chartPoints: ResponsePoint[] = successChecks.slice(-40).map((check) => ({
    label: formatMskTime(check.checkedAt),
    value: check.responseMs as number,
  }));

  return (
    <div className="space-y-6">
      {openIncident ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-900">
          <Siren className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-bold">
              Идёт инцидент: {openIncident.summary}
              {openIncident.isDemo ? " (демо)" : ""}
            </p>
            <p className="mt-0.5 text-xs text-rose-800/80">
              Начался {formatRelative(openIncident.startedAt, now)} · длительность{" "}
              {formatDuration(Math.max(0, Math.round((now.getTime() - openIncident.startedAt.getTime()) / 1000)))}.
              {monitor.isActive
                ? " Как только сайт ответит успешно, инцидент закроется автоматически, а в Telegram уйдёт сообщение о восстановлении."
                : " Монитор на паузе, поэтому автоматического восстановления не будет, пока вы не возобновите проверки."}
            </p>
          </div>
        </div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Статус"
          value={status === "up" ? "Работает" : status === "down" ? "Недоступен" : status === "degraded" ? "Есть сбой" : status === "paused" ? "На паузе" : "Ожидает"}
          hint={STATUS_HINTS[status]}
          accent
        />
        <StatCard
          label="Аптайм за 24 часа"
          value={formatPercent(detail.uptime24h.percent)}
          hint={
            detail.uptime24h.total > 0
              ? `${detail.uptime24h.up} из ${detail.uptime24h.total} проверок успешны`
              : "Проверок за сутки не было"
          }
        />
        <StatCard
          label="Аптайм за 7 дней"
          value={formatPercent(detail.uptime7d.percent)}
          hint={
            detail.uptime7d.total > 0
              ? `${detail.uptime7d.up} из ${detail.uptime7d.total} проверок успешны`
              : "Проверок за неделю не было"
          }
        />
        <StatCard
          label="Средний отклик"
          value={formatMs(detail.avgResponse24h)}
          hint="По успешным проверкам за 24 часа"
        />
      </section>

      <section className="rounded-3xl border border-border bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
              <History className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold tracking-[-0.02em] text-foreground">Доступность за 60 дней</h2>
              <p className="text-xs text-slate-500">
                Дни по Москве · аптайм за 30 дней: {formatPercent(detail.uptime30d.percent)}
                {detail.uptime30d.total > 0 ? ` (${detail.uptime30d.up} из ${detail.uptime30d.total})` : ""}
              </p>
            </div>
          </div>
          {demo ? (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-slate-500 uppercase ring-1 ring-slate-200 ring-inset">
              Демо-история
            </span>
          ) : null}
        </div>
        <div className="mt-5">
          <UptimeBars days={detail.uptimeDays} showLegend />
        </div>
        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          День считается «без сбоев», если все проверки успешны; «сбои &lt; 5% времени» — если доля успешных
          проверок не ниже 95%; иначе день помечается красным. Время считается по числу проверок, а не по
          длительности простоя, — это оценка, а не юридически точный SLA.
        </p>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-3xl border border-border bg-surface p-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
              <Timer className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold tracking-[-0.02em] text-foreground">Время ответа</h2>
              <p className="text-xs text-slate-500">
                Последние {chartPoints.length || "—"} успешных проверок из {detail.checks.length} загруженных
              </p>
            </div>
          </div>
          <div className="mt-5">
            <ResponseChart points={chartPoints} />
          </div>
        </section>

        <div className="space-y-3">
          <StatCard
            label="Последняя проверка"
            value={
              monitor.lastCheckedAt
                ? `${formatMskTime(monitor.lastCheckedAt)} МСК`
                : "ещё не было"
            }
            hint={
              monitor.lastCheckedAt
                ? `${formatRelative(monitor.lastCheckedAt, now)} · HTTP ${monitor.lastStatusCode ?? "—"} · ${formatMs(monitor.lastResponseMs)}`
                : "Монитор создан, но проверка ещё не запускалась"
            }
          />
          <StatCard
            label="Следующая проверка по расписанию"
            value={monitor.isActive ? `${formatRelative(monitor.nextCheckAt, now)}` : "на паузе"}
            hint={
              monitor.isActive
                ? `Интервал — каждые ${monitor.intervalMin} мин, таймаут ${formatMs(monitor.timeoutMs)}, порог ${monitor.failureThreshold} ${monitor.failureThreshold === 1 ? "сбой" : "сбоя"} подряд`
                : "Возобновите монитор, чтобы вернуть плановые проверки"
            }
          />
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
              <Gauge className="size-3.5" aria-hidden="true" />
              Core Web Vitals
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {!monitor.perfEnabled
                ? "Замеры отключены в настройках монитора."
                : monitor.lastPerfAt
                  ? `Последний замер: ${formatRelative(monitor.lastPerfAt, now)}.`
                  : "Замеров ещё не было — запустите вручную или дождитесь cron."}
            </p>
          </div>
        </div>
      </div>

      {monitor.perfEnabled || detail.perfLatest ? (
        <CwvPanel
          latest={detail.perfLatest}
          history={detail.perfHistory}
          now={now}
          isDemo={demo}
        />
      ) : null}

      <section className="rounded-3xl border border-border bg-surface p-6">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
            <Siren className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-[-0.02em] text-foreground">Инциденты</h2>
            <p className="text-xs text-slate-500">Последние {detail.incidents.length || 0} записей по этому монитору</p>
          </div>
        </div>
        <div className="mt-5">
          <IncidentList incidents={detail.incidents} now={now} />
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
              <Clock3 className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold tracking-[-0.02em] text-foreground">Последние проверки</h2>
              <p className="text-xs text-slate-500">До 60 последних записей, новые внутри группы</p>
            </div>
          </div>
          {actions}
        </div>
        <div className="mt-5">
          <ChecksTable checks={detail.checks} now={now} isDemo={demo} />
        </div>
      </section>
    </div>
  );
}
