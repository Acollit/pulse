import { formatMs, formatPercent } from "@/lib/format";
import type { UptimeDay, UptimeDayState } from "@/lib/metrics";

const BAR_STYLES: Record<UptimeDayState, string> = {
  up: "bg-emerald-500 hover:bg-emerald-600",
  partial: "bg-amber-400 hover:bg-amber-500",
  down: "bg-rose-500 hover:bg-rose-600",
  none: "bg-slate-200 hover:bg-slate-300",
};

const LEGEND: { state: UptimeDayState; label: string }[] = [
  { state: "up", label: "Без сбоев" },
  { state: "partial", label: "Сбои < 5% времени" },
  { state: "down", label: "Простой ≥ 5%" },
  { state: "none", label: "Нет данных" },
];

function barTitle(day: UptimeDay): string {
  if (day.total === 0) return `${day.label}: проверок не было`;
  return `${day.label}: доступность ${formatPercent(day.percent)}, успешных проверок ${day.up} из ${day.total}${
    day.avgMs !== null ? `, средний отклик ${formatMs(day.avgMs)}` : ""
  }`;
}

export function UptimeBars({
  days,
  showLegend = false,
}: {
  days: UptimeDay[];
  showLegend?: boolean;
}) {
  const withData = days.filter((day) => day.total > 0);
  const fullDays = withData.filter((day) => day.state === "up").length;
  const label =
    withData.length === 0
      ? `История доступности за ${days.length} дней: данных пока нет`
      : `История доступности за ${days.length} дней: ${fullDays} из ${withData.length} дней с проверками прошли без сбоев`;

  return (
    <div>
      <div className="flex h-8 items-stretch gap-px overflow-hidden rounded-md sm:h-9 sm:gap-[2px]" role="img" aria-label={label}>
        {days.map((day) => (
          <span
            key={day.day}
            title={barTitle(day)}
            className={`min-w-[2px] flex-1 rounded-[2px] transition-colors ${BAR_STYLES[day.state]}`}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-500">
        <span>{days[0]?.label ?? ""}</span>
        <span>сегодня</span>
      </div>
      {showLegend ? (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600">
          {LEGEND.map((item) => (
            <li key={item.state} className="inline-flex items-center gap-1.5">
              <span className={`size-2.5 rounded-[3px] ${BAR_STYLES[item.state].split(" ")[0]}`} aria-hidden="true" />
              {item.label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
