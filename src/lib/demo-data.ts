import { eq } from "drizzle-orm";

import type { getDb } from "@/db";
import { alertDeliveries, checks, incidents, monitors, perfChecks, users } from "@/db/schema";
import { buildDemoSeed } from "@/lib/demo-seed";

type Db = ReturnType<typeof getDb>;

/**
 * Полностью пересоздаёт демо-данные пользователя: три демо-монитора с историей,
 * инцидентами и замерами Core Web Vitals. Реальные мониторы других пользователей не затрагиваются.
 */
export async function applyDemoState(db: Db, userId: string, now: Date = new Date()): Promise<void> {
  const seed = buildDemoSeed(now);

  await db.delete(alertDeliveries).where(eq(alertDeliveries.userId, userId));
  await db.delete(monitors).where(eq(monitors.userId, userId));
  await db
    .update(users)
    .set({
      name: "Демо-пользователь",
      isDemo: true,
      telegramChatId: null,
      telegramLinkCode: null,
      telegramLinkExpiresAt: null,
      alertsEnabled: false,
    })
    .where(eq(users.id, userId));

  for (const monitor of seed) {
    const [row] = await db
      .insert(monitors)
      .values({
        userId,
        name: monitor.name,
        url: monitor.url,
        slug: monitor.slug,
        intervalMin: monitor.intervalMin,
        timeoutMs: monitor.timeoutMs,
        failureThreshold: monitor.failureThreshold,
        keyword: null,
        isActive: monitor.isActive,
        isPublic: monitor.isPublic,
        isDemo: true,
        status: monitor.status,
        consecutiveFailures: monitor.consecutiveFailures,
        lastCheckedAt: monitor.lastCheckedAt,
        lastResponseMs: monitor.lastResponseMs,
        lastStatusCode: monitor.lastStatusCode,
        lastError: monitor.lastError,
        nextCheckAt: monitor.nextCheckAt,
        perfEnabled: monitor.perfEnabled,
        lastPerfAt: monitor.lastPerfAt,
        perfNextAt: monitor.perfNextAt,
        createdAt: monitor.createdAt,
        updatedAt: now,
      })
      .returning({ id: monitors.id });
    if (!row) throw new Error(`Failed to insert demo monitor ${monitor.slug}`);

    if (monitor.checks.length > 0) {
      await db.insert(checks).values(
        monitor.checks.map((check) => ({
          monitorId: row.id,
          checkedAt: check.checkedAt,
          ok: check.ok,
          statusCode: check.statusCode,
          responseMs: check.responseMs,
          error: check.error,
          source: "cron",
          isDemo: true,
        })),
      );
    }

    if (monitor.perf.length > 0) {
      await db.insert(perfChecks).values(
        monitor.perf.map((entry) => ({
          monitorId: row.id,
          checkedAt: entry.checkedAt,
          strategy: "mobile",
          performanceScore: entry.performanceScore,
          lcpMs: entry.lcpMs,
          cls: entry.cls,
          inpMs: entry.inpMs,
          tbtMs: entry.tbtMs,
          ttfbMs: entry.ttfbMs,
          source: "psi",
          isDemo: true,
        })),
      );
    }

    if (monitor.incidents.length > 0) {
      await db.insert(incidents).values(
        monitor.incidents.map((incident) => ({
          monitorId: row.id,
          startedAt: incident.startedAt,
          resolvedAt: incident.resolvedAt,
          cause: incident.cause,
          summary: incident.summary,
          isDemo: true,
          createdAt: incident.startedAt,
        })),
      );
    }
  }
}
