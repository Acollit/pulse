import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import {
  alertDeliveries,
  checks,
  incidents,
  monitors,
  perfChecks,
  type AlertDeliveryRow,
  type CheckRow,
  type IncidentRow,
  type MonitorRow,
  type PerfCheckRow,
} from "@/db/schema";
import { addDays, mskDayStartUtc } from "@/lib/format";
import {
  buildUptimeDays,
  type DailyStat,
  type UptimeDay,
  type UptimeSummary,
} from "@/lib/metrics";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface MonitorWithStats {
  monitor: MonitorRow;
  uptime24h: UptimeSummary;
  uptime7d: UptimeSummary;
  avgResponse24h: number | null;
  latestPerf: PerfCheckRow | null;
}

export interface MonitorDetail {
  monitor: MonitorRow;
  uptime24h: UptimeSummary;
  uptime7d: UptimeSummary;
  uptime30d: UptimeSummary;
  avgResponse24h: number | null;
  checks: CheckRow[];
  daily: DailyStat[];
  uptimeDays: UptimeDay[];
  perfLatest: PerfCheckRow | null;
  perfHistory: PerfCheckRow[];
  incidents: IncidentRow[];
}

export interface IncidentWithMonitor extends IncidentRow {
  monitorName: string;
  monitorUrl: string;
  monitorIsDemo: boolean;
}

export interface AlertDeliveryWithMonitor extends AlertDeliveryRow {
  monitorName: string | null;
}

function percent(up: number, total: number): number | null {
  return total === 0 ? null : (up / total) * 100;
}

async function loadStats(ids: string[], now: Date): Promise<Map<string, Omit<MonitorWithStats, "monitor" | "latestPerf">>> {
  const map = new Map<string, Omit<MonitorWithStats, "monitor" | "latestPerf">>();
  if (ids.length === 0) return map;
  const db = getDb();
  const since24 = new Date(now.getTime() - DAY_MS);
  const since7 = new Date(now.getTime() - 7 * DAY_MS);
  // Drizzle не сериализует Date внутри сырых sql-шаблонов, поэтому передаём ISO-строки с явным приведением типа.
  const cut24 = sql`${since24.toISOString()}::timestamptz`;
  const cut7 = sql`${since7.toISOString()}::timestamptz`;

  const rows = await db
    .select({
      monitorId: checks.monitorId,
      total24: sql<number>`(count(*) filter (where ${checks.checkedAt} >= ${cut24}))::int`,
      up24: sql<number>`(count(*) filter (where ${checks.checkedAt} >= ${cut24} and ${checks.ok}))::int`,
      avg24: sql<
        number | null
      >`(avg(${checks.responseMs}) filter (where ${checks.checkedAt} >= ${cut24} and ${checks.ok} and ${checks.responseMs} is not null))::float8`,
      total7: sql<number>`(count(*) filter (where ${checks.checkedAt} >= ${cut7}))::int`,
      up7: sql<number>`(count(*) filter (where ${checks.checkedAt} >= ${cut7} and ${checks.ok}))::int`,
    })
    .from(checks)
    .where(and(inArray(checks.monitorId, ids), gte(checks.checkedAt, since7)))
    .groupBy(checks.monitorId);

  for (const row of rows) {
    const total24 = Number(row.total24 ?? 0);
    const up24 = Number(row.up24 ?? 0);
    const total7 = Number(row.total7 ?? 0);
    const up7 = Number(row.up7 ?? 0);
    map.set(row.monitorId, {
      uptime24h: { total: total24, up: up24, percent: percent(up24, total24) },
      uptime7d: { total: total7, up: up7, percent: percent(up7, total7) },
      avgResponse24h: row.avg24 === null || row.avg24 === undefined ? null : Number(row.avg24),
    });
  }
  return map;
}

async function loadLatestPerf(ids: string[]): Promise<Map<string, PerfCheckRow>> {
  const map = new Map<string, PerfCheckRow>();
  if (ids.length === 0) return map;
  const db = getDb();
  const rows = await Promise.all(
    ids.map((id) =>
      db
        .select()
        .from(perfChecks)
        .where(eq(perfChecks.monitorId, id))
        .orderBy(desc(perfChecks.checkedAt), desc(perfChecks.id))
        .limit(1),
    ),
  );
  rows.forEach((list, index) => {
    const row = list[0];
    const id = ids[index];
    if (row && id) map.set(id, row);
  });
  return map;
}

async function decorate(rows: MonitorRow[], now: Date): Promise<MonitorWithStats[]> {
  const ids = rows.map((row) => row.id);
  const [stats, perf] = await Promise.all([loadStats(ids, now), loadLatestPerf(ids)]);
  return rows.map((monitor) => {
    const stat = stats.get(monitor.id);
    return {
      monitor,
      uptime24h: stat?.uptime24h ?? { total: 0, up: 0, percent: null },
      uptime7d: stat?.uptime7d ?? { total: 0, up: 0, percent: null },
      avgResponse24h: stat?.avgResponse24h ?? null,
      latestPerf: perf.get(monitor.id) ?? null,
    };
  });
}

export async function listMonitorsForUser(userId: string, now: Date = new Date()): Promise<MonitorWithStats[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(monitors)
    .where(eq(monitors.userId, userId))
    .orderBy(desc(monitors.createdAt));
  return decorate(rows, now);
}

export async function listPublicMonitors(now: Date = new Date()): Promise<MonitorWithStats[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(monitors)
    .where(eq(monitors.isPublic, true))
    .orderBy(asc(monitors.isDemo), desc(monitors.createdAt))
    .limit(60);
  return decorate(rows, now);
}

export async function getDemoShowcase(now: Date = new Date()): Promise<MonitorWithStats[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(monitors)
    .where(and(eq(monitors.isDemo, true), eq(monitors.isPublic, true)))
    .orderBy(asc(monitors.createdAt))
    .limit(3);
  return decorate(rows, now);
}

export async function getMonitorForUser(userId: string, monitorId: string): Promise<MonitorRow | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(monitors)
    .where(and(eq(monitors.id, monitorId), eq(monitors.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function getPublicMonitorBySlug(slug: string): Promise<MonitorRow | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(monitors)
    .where(and(eq(monitors.slug, slug), eq(monitors.isPublic, true)))
    .limit(1);
  return row ?? null;
}

export async function getMonitorDetail(monitor: MonitorRow, now: Date = new Date()): Promise<MonitorDetail> {
  const db = getDb();
  const since24 = new Date(now.getTime() - DAY_MS);
  const since7 = new Date(now.getTime() - 7 * DAY_MS);
  const since30 = new Date(now.getTime() - 30 * DAY_MS);
  const since60Days = addDays(mskDayStartUtc(now), -59);
  const cut24 = sql`${since24.toISOString()}::timestamptz`;
  const cut7 = sql`${since7.toISOString()}::timestamptz`;
  const cut30 = sql`${since30.toISOString()}::timestamptz`;

  const [aggregateRows, recentChecks, perfHistory, incidentRows, dailyRows] = await Promise.all([
    db
      .select({
        total24: sql<number>`(count(*) filter (where ${checks.checkedAt} >= ${cut24}))::int`,
        up24: sql<number>`(count(*) filter (where ${checks.checkedAt} >= ${cut24} and ${checks.ok}))::int`,
        total7: sql<number>`(count(*) filter (where ${checks.checkedAt} >= ${cut7}))::int`,
        up7: sql<number>`(count(*) filter (where ${checks.checkedAt} >= ${cut7} and ${checks.ok}))::int`,
        total30: sql<number>`(count(*) filter (where ${checks.checkedAt} >= ${cut30}))::int`,
        up30: sql<number>`(count(*) filter (where ${checks.checkedAt} >= ${cut30} and ${checks.ok}))::int`,
        avg24: sql<
          number | null
        >`(avg(${checks.responseMs}) filter (where ${checks.checkedAt} >= ${cut24} and ${checks.ok} and ${checks.responseMs} is not null))::float8`,
      })
      .from(checks)
      .where(eq(checks.monitorId, monitor.id)),
    db
      .select()
      .from(checks)
      .where(eq(checks.monitorId, monitor.id))
      .orderBy(desc(checks.checkedAt), desc(checks.id))
      .limit(60),
    db
      .select()
      .from(perfChecks)
      .where(eq(perfChecks.monitorId, monitor.id))
      .orderBy(desc(perfChecks.checkedAt), desc(perfChecks.id))
      .limit(12),
    db
      .select()
      .from(incidents)
      .where(eq(incidents.monitorId, monitor.id))
      .orderBy(desc(incidents.startedAt))
      .limit(20),
    db.execute(sql`
      select
        to_char((checked_at at time zone 'Europe/Moscow')::date, 'YYYY-MM-DD') as day,
        count(*)::int as total,
        (count(*) filter (where ok))::int as up,
        (avg(response_ms) filter (where ok and response_ms is not null))::float8 as avg_ms
      from checks
      where monitor_id = ${monitor.id} and checked_at >= ${since60Days.toISOString()}::timestamptz
      group by 1
      order by 1
    `),
  ]);

  const aggregate = aggregateRows[0];
  const total24 = Number(aggregate?.total24 ?? 0);
  const up24 = Number(aggregate?.up24 ?? 0);
  const total7 = Number(aggregate?.total7 ?? 0);
  const up7 = Number(aggregate?.up7 ?? 0);
  const total30 = Number(aggregate?.total30 ?? 0);
  const up30 = Number(aggregate?.up30 ?? 0);

  const daily: DailyStat[] = (dailyRows as unknown as { day: string; total: number; up: number; avg_ms: number | null }[]).map(
    (row) => ({
      day: row.day,
      total: Number(row.total ?? 0),
      up: Number(row.up ?? 0),
      avgMs: row.avg_ms === null || row.avg_ms === undefined ? null : Number(row.avg_ms),
    }),
  );

  return {
    monitor,
    uptime24h: { total: total24, up: up24, percent: percent(up24, total24) },
    uptime7d: { total: total7, up: up7, percent: percent(up7, total7) },
    uptime30d: { total: total30, up: up30, percent: percent(up30, total30) },
    avgResponse24h: aggregate?.avg24 === null || aggregate?.avg24 === undefined ? null : Number(aggregate.avg24),
    checks: [...recentChecks].reverse(),
    daily,
    uptimeDays: buildUptimeDays(daily, 60, now),
    perfLatest: perfHistory[0] ?? null,
    perfHistory,
    incidents: incidentRows,
  };
}

export async function listIncidentsForUser(userId: string, limit = 50): Promise<IncidentWithMonitor[]> {
  const db = getDb();
  return db
    .select({
      id: incidents.id,
      monitorId: incidents.monitorId,
      startedAt: incidents.startedAt,
      resolvedAt: incidents.resolvedAt,
      cause: incidents.cause,
      summary: incidents.summary,
      isDemo: incidents.isDemo,
      createdAt: incidents.createdAt,
      monitorName: monitors.name,
      monitorUrl: monitors.url,
      monitorIsDemo: monitors.isDemo,
    })
    .from(incidents)
    .innerJoin(monitors, eq(incidents.monitorId, monitors.id))
    .where(eq(monitors.userId, userId))
    .orderBy(desc(incidents.startedAt))
    .limit(limit);
}

export async function getAlertDeliveries(userId: string, limit = 10): Promise<AlertDeliveryWithMonitor[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: alertDeliveries.id,
      userId: alertDeliveries.userId,
      monitorId: alertDeliveries.monitorId,
      event: alertDeliveries.event,
      status: alertDeliveries.status,
      detail: alertDeliveries.detail,
      createdAt: alertDeliveries.createdAt,
      monitorName: monitors.name,
    })
    .from(alertDeliveries)
    .leftJoin(monitors, eq(alertDeliveries.monitorId, monitors.id))
    .where(eq(alertDeliveries.userId, userId))
    .orderBy(desc(alertDeliveries.createdAt), desc(alertDeliveries.id))
    .limit(limit);
  return rows;
}
