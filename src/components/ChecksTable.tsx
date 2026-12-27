import type { CheckRow } from "@/db/schema";
import { formatMs, formatMskDateTimeWithYear } from "@/lib/format";

const SOURCE_LABELS: Record<string, string> = {
  cron: "по расписанию",
  manual: "вручную",
};

export function ChecksTable({ checks, now, isDemo = false }: { checks: CheckRow[]; now: Date; isDemo?: boolean }) {
  if (checks.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface-muted px-4 py-8 text-center text-sm text-muted">
        Проверок пока не было. Первая плановая проверка выполнится в ближайший запуск cron, ручная — по кнопке
        «Проверить сейчас».
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <caption className="sr-only">Последние HTTP-проверки монитора</caption>
        <thead>
          <tr className="border-b border-border text-[11px] font-semibold tracking-[0.08em] text-slate-500 uppercase">
            <th className="py-2 pr-4 font-semibold">Время (МСК)</th>
            <th className="py-2 pr-4 font-semibold">Итог</th>
            <th className="py-2 pr-4 font-semibold">Код</th>
            <th className="py-2 pr-4 font-semibold">Отклик</th>
            <th className="py-2 pr-4 font-semibold">Запуск</th>
            <th className="py-2 font-semibold">Ошибка</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((check) => (
            <tr key={check.id} className="border-b border-border/70 last:border-0">
              <td className="py-2.5 pr-4 font-mono text-xs whitespace-nowrap text-slate-600">
                {formatMskDateTimeWithYear(check.checkedAt, now)}
              </td>
              <td className="py-2.5 pr-4">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                    check.ok
                      ? "bg-emerald-50 text-emerald-800 ring-emerald-600/20"
                      : "bg-rose-50 text-rose-800 ring-rose-600/20"
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${check.ok ? "bg-emerald-500" : "bg-rose-500"}`}
                    aria-hidden="true"
                  />
                  {check.ok ? "Успех" : "Сбой"}
                </span>
              </td>
              <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">{check.statusCode ?? "—"}</td>
              <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">{formatMs(check.responseMs)}</td>
              <td className="py-2.5 pr-4 text-xs whitespace-nowrap text-slate-500">
                {SOURCE_LABELS[check.source] ?? check.source}
                {check.isDemo || isDemo ? (
                  <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                    демо
                  </span>
                ) : null}
              </td>
              <td className="max-w-[280px] py-2.5 text-xs break-words text-slate-600">{check.error ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
