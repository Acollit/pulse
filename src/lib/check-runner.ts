import { and, eq, isNull } from "drizzle-orm";

import { getDb } from "@/db";
import { checks, incidents, monitors, type MonitorRow } from "@/db/schema";
import { dispatchTransitionAlert } from "@/lib/alerts";
import { decideTransition, computeNextCheckAt, type TransitionResult } from "@/lib/check-state";
import { checkHttpUrl, type CheckOutcome } from "@/lib/checker";

type Db = ReturnType<typeof getDb>;

export interface PerformCheckOptions {
  source: "cron" | "manual";
  now?: Date;
  allowPrivate?: boolean;
}

export interface PerformCheckResult {
  monitor: MonitorRow;
  outcome: CheckOutcome;
  transition: TransitionResult;
}

/**
 * Полный цикл проверки одного монитора: HTTP-запрос → машина состояний →
 * обновление монитора, запись проверки, инцидент и Telegram-алерт.
 */
export async function performMonitorCheck(
  db: Db,
  monitor: MonitorRow,
  options: PerformCheckOptions,
): Promise<PerformCheckResult> {
  const now = options.now ?? new Date();
  const outcome = await checkHttpUrl(monitor.url, {
    timeoutMs: monitor.timeoutMs,
    keyword: monitor.keyword,
    allowPrivate: options.allowPrivate,
  });

  const [activeIncident] = await db
    .select()
    .from(incidents)
    .where(and(eq(incidents.monitorId, monitor.id), isNull(incidents.resolvedAt)))
    .limit(1);

  const transition = decideTransition({
    previousStatus: monitor.status,
    previousFailures: monitor.consecutiveFailures,
    threshold: monitor.failureThreshold,
    ok: outcome.ok,
    hasOpenIncident: Boolean(activeIncident),
  });

  const nextCheckAt = computeNextCheckAt(now, monitor.intervalMin);
  const [updated] = await db
    .update(monitors)
    .set({
      status: transition.status,
      consecutiveFailures: transition.consecutiveFailures,
      lastCheckedAt: now,
      lastResponseMs: outcome.responseMs,
      lastStatusCode: outcome.statusCode,
      lastError: outcome.error,
      nextCheckAt,
      updatedAt: now,
    })
    .where(eq(monitors.id, monitor.id))
    .returning();

  await db.insert(checks).values({
    monitorId: monitor.id,
    checkedAt: now,
    ok: outcome.ok,
    statusCode: outcome.statusCode,
    responseMs: outcome.responseMs,
    error: outcome.error,
    source: options.source,
    isDemo: monitor.isDemo,
  });

  if (transition.resolveIncident) {
    await db
      .update(incidents)
      .set({ resolvedAt: now })
      .where(and(eq(incidents.monitorId, monitor.id), isNull(incidents.resolvedAt)));
  }

  if (transition.openIncident) {
    await db
      .insert(incidents)
      .values({
        monitorId: monitor.id,
        startedAt: now,
        cause: outcome.errorCode === "none" ? "unknown" : outcome.errorCode,
        summary: outcome.error ?? `HTTP ${outcome.statusCode ?? "?"}`,
        isDemo: monitor.isDemo,
        createdAt: now,
      })
      .onConflictDoNothing();
  }

  if (transition.alertEvent) {
    const downtimeSeconds = activeIncident
      ? Math.max(0, Math.round((now.getTime() - activeIncident.startedAt.getTime()) / 1000))
      : 0;
    await dispatchTransitionAlert(db, {
      userId: monitor.userId,
      monitor: updated ?? monitor,
      event: transition.alertEvent,
      error: outcome.error,
      downtimeSeconds,
      now,
    });
  }

  return { monitor: updated ?? monitor, outcome, transition };
}

/** Удобная обёртка для скриптов и тестов: выполняет проверку по id, если монитор существует. */
export async function performCheckById(
  monitorId: string,
  options: PerformCheckOptions & { db?: Db },
): Promise<PerformCheckResult | null> {
  const db = options.db ?? getDb();
  const [monitor] = await db.select().from(monitors).where(eq(monitors.id, monitorId)).limit(1);
  if (!monitor) return null;
  return performMonitorCheck(db, monitor, options);
}
