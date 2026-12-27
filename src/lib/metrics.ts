import type { MonitorStatus } from "@/db/schema";
import { MSK_OFFSET_MS } from "@/lib/format";

/* --------------------------------- Status --------------------------------- */

export type DisplayStatus = MonitorStatus | "paused";

export const STATUS_LABELS: Record<DisplayStatus, string> = {
  pending: "Ожидает проверки",
  up: "Работает",
  degraded: "Есть сбой",
  down: "Недоступен",
  paused: "На паузе",
};

export const STATUS_HINTS: Record<DisplayStatus, string> = {
  pending: "Монитор создан, но проверок ещё не было.",
  up: "Последняя проверка прошла успешно.",
  degraded: "Последняя проверка не прошла, но порог инцидента ещё не достигнут.",
  down: "Недоступность подтверждена: создан инцидент.",
  paused: "Проверки по расписанию приостановлены.",
};

export function displayStatus(status: MonitorStatus, isActive: boolean): DisplayStatus {
  return isActive ? status : "paused";
}

/* -------------------------------- Core Web Vitals -------------------------------- */

export type CwvRating = "good" | "needs-improvement" | "poor" | "unknown";

export const CWV_LABELS: Record<CwvRating, string> = {
  good: "Хорошо",
  "needs-improvement": "Требует улучшения",
  poor: "Плохо",
  unknown: "Нет данных",
};

const RATING_RANK: Record<CwvRating, number> = {
  good: 0,
  "needs-improvement": 1,
  poor: 2,
  unknown: -1,
};

/** Пороги Web Vitals: LCP — 2,5 с / 4 с; INP — 200 / 500 мс; CLS — 0,1 / 0,25. */
export function rateLcp(ms: number | null | undefined): CwvRating {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return "unknown";
  if (ms <= 2500) return "good";
  if (ms <= 4000) return "needs-improvement";
  return "poor";
}

export function rateInp(ms: number | null | undefined): CwvRating {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return "unknown";
  if (ms <= 200) return "good";
  if (ms <= 500) return "needs-improvement";
  return "poor";
}

export function rateCls(value: number | null | undefined): CwvRating {
  if (value === null || value === undefined || !Number.isFinite(value) || value < 0) return "unknown";
  if (value <= 0.1) return "good";
  if (value <= 0.25) return "needs-improvement";
  return "poor";
}

export interface CwvSnapshot {
  lcpMs?: number | null;
  inpMs?: number | null;
  cls?: number | null;
}

/** Итоговая оценка CWV — худшая из известных метрик; неизвестные метрики не учитываются. */
export function overallCwvRating(snapshot: CwvSnapshot | null | undefined): CwvRating {
  if (!snapshot) return "unknown";
  const ratings = [rateLcp(snapshot.lcpMs), rateInp(snapshot.inpMs), rateCls(snapshot.cls)].filter(
    (rating) => rating !== "unknown",
  );
  if (ratings.length === 0) return "unknown";
  return ratings.reduce<CwvRating>(
    (worst, rating) => (RATING_RANK[rating] > RATING_RANK[worst] ? rating : worst),
    "good",
  );
}

/* --------------------------------- Uptime --------------------------------- */

export interface CheckLike {
  ok: boolean;
  responseMs?: number | null;
}

export interface UptimeSummary {
  total: number;
  up: number;
  percent: number | null;
}

export function computeUptime(checks: CheckLike[]): UptimeSummary {
  const total = checks.length;
  const up = checks.filter((check) => check.ok).length;
  return { total, up, percent: total === 0 ? null : (up / total) * 100 };
}

export function averageResponseMs(checks: CheckLike[]): number | null {
  const values = checks
    .filter((check) => check.ok && typeof check.responseMs === "number" && Number.isFinite(check.responseMs))
    .map((check) => check.responseMs as number);
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export interface DailyStat {
  day: string;
  total: number;
  up: number;
  avgMs?: number | null;
}

export type UptimeDayState = "up" | "partial" | "down" | "none";

export interface UptimeDay {
  day: string;
  label: string;
  total: number;
  up: number;
  percent: number | null;
  state: UptimeDayState;
  avgMs: number | null;
}

export function uptimeDayState(up: number, total: number): UptimeDayState {
  if (total === 0) return "none";
  if (up === total) return "up";
  return (up / total) * 100 >= 95 ? "partial" : "down";
}

function dayKeyFromShiftedMs(shiftedMs: number): string {
  const d = new Date(shiftedMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Собирает непрерывную ленту из `count` дней (от старых к сегодняшнему дню по Москве). */
export function buildUptimeDays(stats: DailyStat[], count: number, now: Date): UptimeDay[] {
  const byDay = new Map(stats.map((row) => [row.day, row]));
  const shiftedNow = now.getTime() + MSK_OFFSET_MS;
  const DAY = 24 * 60 * 60 * 1000;
  const days: UptimeDay[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const key = dayKeyFromShiftedMs(shiftedNow - offset * DAY);
    const [, month, dayOfMonth] = key.split("-");
    const row = byDay.get(key);
    const total = row?.total ?? 0;
    const up = row?.up ?? 0;
    days.push({
      day: key,
      label: `${Number(dayOfMonth)}.${month}`,
      total,
      up,
      percent: total === 0 ? null : (up / total) * 100,
      state: uptimeDayState(up, total),
      avgMs: row?.avgMs ?? null,
    });
  }
  return days;
}

/** Суммарная доступность за последние `days` дней по уже загруженным дневным статистикам. */
export function uptimeOverDays(daily: DailyStat[], days: number, now: Date): UptimeSummary {
  const keys = new Set(buildUptimeDays(daily, days, now).map((day) => day.day));
  let total = 0;
  let up = 0;
  for (const row of daily) {
    if (keys.has(row.day)) {
      total += row.total;
      up += row.up;
    }
  }
  return { total, up, percent: total === 0 ? null : (up / total) * 100 };
}
