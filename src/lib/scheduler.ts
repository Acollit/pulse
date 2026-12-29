import { and, asc, eq, isNull, lte, or, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { monitors, perfChecks, type MonitorRow } from "@/db/schema";
import { computeNextPerfAt, type TransitionResult } from "@/lib/check-state";
import { performMonitorCheck } from "@/lib/check-runner";
import type { CheckOutcome } from "@/lib/checker";
import { fetchPageSpeed, PsiError } from "@/lib/psi";

type Db = ReturnType<typeof getDb>;

export interface DueCheckItem {
  monitorId: string;
  name: string;
  ok: boolean;
  status: MonitorRow["status"];
  statusCode: number | null;
  responseMs: number | null;
  error: string | null;
  alert: TransitionResult["alertEvent"];
}

export interface DueChecksSummary {
  processed: number;
  up: number;
  failed: number;
  results: DueCheckItem[];
}

export interface RunDueChecksOptions {
  limit?: number;
  now?: Date;
  concurrency?: number;
  allowPrivate?: boolean;
  db?: Db;
}

/**
 * Проверяет активные реальные мониторы, у которых наступило время nextCheckAt.
 * Демо-мониторы пропускаются: их состояние — иллюстрация для витрины, а не живые данные.
 */
export async function runDueChecks(options: RunDueChecksOptions = {}): Promise<DueChecksSummary> {
  const db = options.db ?? getDb();
  const now = options.now ?? new Date();
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
  const concurrency = Math.min(Math.max(options.concurrency ?? 4, 1), 10);

  const due = await db
    .select()
    .from(monitors)
    .where(
      and(
        eq(monitors.isActive, true),
        eq(monitors.isDemo, false),
        lte(monitors.nextCheckAt, now),
      ),
    )
    .orderBy(asc(monitors.nextCheckAt))
    .limit(limit);

  const results: DueCheckItem[] = [];
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, due.length) }, async () => {
    for (;;) {
      const index = cursor;
      cursor += 1;
      const monitor = due[index];
      if (!monitor) return;
      try {
        const result = await performMonitorCheck(db, monitor, {
          source: "cron",
          now,
          allowPrivate: options.allowPrivate,
        });
        const outcome: CheckOutcome = result.outcome;
        results.push({
          monitorId: monitor.id,
          name: monitor.name,
          ok: outcome.ok,
          status: result.transition.status,
          statusCode: outcome.statusCode,
          responseMs: outcome.responseMs,
          error: outcome.error,
          alert: result.transition.alertEvent,
        });
      } catch (error) {
        console.error(`Scheduled check failed for monitor ${monitor.id}`, error);
        results.push({
          monitorId: monitor.id,
          name: monitor.name,
          ok: false,
          status: monitor.status,
          statusCode: null,
          responseMs: null,
          error: "Внутренняя ошибка проверки",
          alert: null,
        });
      }
    }
  });
  await Promise.all(workers);

  results.sort((a, b) => a.name.localeCompare(b.name, "ru"));
  return {
    processed: results.length,
    up: results.filter((item) => item.ok).length,
    failed: results.filter((item) => !item.ok).length,
    results,
  };
}

export interface DuePerfItem {
  monitorId: string;
  name: string;
  ok: boolean;
  score?: number;
  error?: string;
}

export interface DuePerfSummary {
  processed: number;
  succeeded: number;
  failed: number;
  skipped?: "not_configured";
  results: DuePerfItem[];
}

export interface RunDuePerfOptions {
  limit?: number;
  now?: Date;
  db?: Db;
  apiKey?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Измеряет Core Web Vitals для мониторов, у которых наступило perfNextAt.
 * Автоматические замеры запускаются только при заданном PAGESPEED_API_KEY,
 * чтобы не жечь общую анонимную квоту PageSpeed Insights.
 */
export async function runDuePerfChecks(options: RunDuePerfOptions = {}): Promise<DuePerfSummary> {
  const apiKey = (options.apiKey ?? process.env.PAGESPEED_API_KEY ?? "").trim();
  if (!apiKey) {
    return { processed: 0, succeeded: 0, failed: 0, skipped: "not_configured", results: [] };
  }
  const db = options.db ?? getDb();
  const now = options.now ?? new Date();
  const limit = Math.min(Math.max(options.limit ?? 2, 1), 10);

  const due = await db
    .select()
    .from(monitors)
    .where(
      and(
        eq(monitors.isActive, true),
        eq(monitors.isDemo, false),
        eq(monitors.perfEnabled, true),
        or(isNull(monitors.perfNextAt), lte(monitors.perfNextAt, now)),
      ),
    )
    .orderBy(sql`${monitors.perfNextAt} asc nulls first`)
    .limit(limit);

  const results: DuePerfItem[] = [];
  for (const monitor of due) {
    try {
      const metrics = await fetchPageSpeed(monitor.url, { apiKey, fetchImpl: options.fetchImpl });
      await db.insert(perfChecks).values({
        monitorId: monitor.id,
        checkedAt: now,
        strategy: "mobile",
        performanceScore: metrics.performanceScore,
        lcpMs: metrics.lcpMs,
        cls: metrics.cls,
        inpMs: metrics.inpMs,
        tbtMs: metrics.tbtMs,
        ttfbMs: metrics.ttfbMs,
        source: "psi",
        isDemo: monitor.isDemo,
      });
      await db
        .update(monitors)
        .set({ lastPerfAt: now, perfNextAt: computeNextPerfAt(now, true), updatedAt: now })
        .where(eq(monitors.id, monitor.id));
      results.push({ monitorId: monitor.id, name: monitor.name, ok: true, score: metrics.performanceScore });
    } catch (error) {
      const message = error instanceof PsiError ? error.message : "Не удалось измерить Core Web Vitals";
      if (!(error instanceof PsiError)) console.error(`Performance check failed for monitor ${monitor.id}`, error);
      await db
        .update(monitors)
        .set({ perfNextAt: computeNextPerfAt(now, false), updatedAt: now })
        .where(eq(monitors.id, monitor.id));
      results.push({ monitorId: monitor.id, name: monitor.name, ok: false, error: message });
    }
  }

  return {
    processed: results.length,
    succeeded: results.filter((item) => item.ok).length,
    failed: results.filter((item) => !item.ok).length,
    results,
  };
}
