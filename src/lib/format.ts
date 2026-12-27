/** Москва живёт в UTC+3 круглый год — фиксированный сдвиг упрощает серверное форматирование. */
export const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const MONTHS_SHORT = [
  "янв.", "февр.", "мар.", "апр.", "мая", "июн.", "июл.", "авг.", "сент.", "окт.", "нояб.", "дек.",
];

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function shifted(date: Date): Date {
  return new Date(date.getTime() + MSK_OFFSET_MS);
}

export function mskDateKey(date: Date): string {
  const d = shifted(date);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function mskDayStartUtc(date: Date): Date {
  const d = shifted(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - MSK_OFFSET_MS);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

export function formatMskTime(date: Date): string {
  const d = shifted(date);
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

export function formatMskDate(date: Date, options: { withYear?: boolean } = {}): string {
  const d = shifted(date);
  const base = `${d.getUTCDate()} ${MONTHS_SHORT[d.getUTCMonth()]}`;
  return options.withYear ? `${base} ${d.getUTCFullYear()}` : base;
}

export function formatMskDateTime(date: Date, options: { withYear?: boolean } = {}): string {
  return `${formatMskDate(date, options)}, ${formatMskTime(date)}`;
}

export function formatMskDateTimeWithYear(date: Date, now: Date): string {
  return formatMskDateTime(date, { withYear: shifted(date).getUTCFullYear() !== shifted(now).getUTCFullYear() });
}

export function pluralRu(value: number, forms: [string, string, string]): string {
  const abs = Math.abs(value) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

export function formatRelative(date: Date, now: Date): string {
  const diffSec = Math.round((now.getTime() - date.getTime()) / 1000);
  const future = diffSec < 0;
  const abs = Math.abs(diffSec);
  const build = (n: number, unit: string) => (future ? `через ${n} ${unit}` : `${n} ${unit} назад`);
  if (abs < 10) return "только что";
  if (abs < 60) return build(abs, pluralRu(abs, ["секунду", "секунды", "секунд"]));
  if (abs < 3600) {
    const n = Math.round(abs / 60);
    return build(n, pluralRu(n, ["минуту", "минуты", "минут"]));
  }
  if (abs < 86400) {
    const n = Math.round(abs / 3600);
    return build(n, pluralRu(n, ["час", "часа", "часов"]));
  }
  const n = Math.round(abs / 86400);
  return build(n, pluralRu(n, ["день", "дня", "дней"]));
}

export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < 60) return `${seconds} с`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.floor(minutes / 60);
  const restMinutes = minutes % 60;
  if (hours < 24) return restMinutes > 0 ? `${hours} ч ${restMinutes} мин` : `${hours} ч`;
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  return restHours > 0 ? `${days} дн ${restHours} ч` : `${days} дн`;
}

export function formatMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return "—";
  if (ms >= 1000) return `${(ms / 1000).toFixed(2).replace(".", ",")} с`;
  return `${Math.max(0, Math.round(ms))} мс`;
}

export function formatPercent(value: number | null | undefined, fractionDigits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  if (value >= 100) return "100%";
  return `${value.toFixed(fractionDigits).replace(".", ",")}%`;
}

export function formatScore(score: number | null | undefined): string {
  if (score === null || score === undefined) return "—";
  return `${Math.round(score)}/100`;
}

export function formatCls(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(3).replace(".", ",");
}

export function formatInteger(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
}
