import { and, eq, ne, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { monitors, perfChecks, type MonitorRow, type MonitorStatus } from "@/db/schema";
import { computeNextPerfAt, manualCooldownRemainingMs } from "@/lib/check-state";
import { performMonitorCheck } from "@/lib/check-runner";
import { isUniqueViolation } from "@/lib/db-errors";
import { MAX_MONITORS_PER_USER, monitorFormSchema, type MonitorFormInput } from "@/lib/validation";
import { allowPrivateTargets, validateMonitorUrl } from "@/lib/url";
import { slugify } from "@/lib/navigation";
import { fetchPageSpeed, PsiError, type PerfMetrics } from "@/lib/psi";

type Db = ReturnType<typeof getDb>;

export type ServiceResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };
export type CreateMonitorResult = ServiceResult<{ id: string }>;
export type SimpleResult = ServiceResult;
export type ManualCheckResult = ServiceResult<{
  check: {
    ok: boolean;
    status: MonitorStatus;
    statusCode: number | null;
    responseMs: number | null;
    error: string | null;
    alert: "down" | "up" | null;
  };
}>;
export type ManualPerfResult = ServiceResult<{ metrics: PerfMetrics }>;

const SLUG_ATTEMPTS = 50;

function minutesFromEnv(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

async function uniqueSlug(db: Db, name: string, url: string, excludeId?: string): Promise<string> {
  const host = new URL(url).hostname.replace(/^www\./, "").replace(/[^a-z0-9]+/gi, "-");
  const base = slugify(name) || slugify(host) || "monitor";
  for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt += 1) {
    const suffix = attempt === 0 ? "" : `-${attempt + 1}`;
    const candidate = `${base.slice(0, 48 - suffix.length)}${suffix}`;
    const existing = await db
      .select({ id: monitors.id })
      .from(monitors)
      .where(eq(monitors.slug, candidate))
      .limit(1);
    if (existing.length === 0 || existing[0]?.id === excludeId) return candidate;
  }
  return `${base.slice(0, 40)}-${Date.now().toString(36)}`;
}

export async function createMonitorForUser(
  db: Db,
  userId: string,
  rawInput: unknown,
  now: Date = new Date(),
): Promise<CreateMonitorResult> {
  const parsed = monitorFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Проверьте поля формы." };
  }
  const input: MonitorFormInput = parsed.data;
  const urlResult = validateMonitorUrl(input.url, { allowPrivate: allowPrivateTargets() });
  if (!urlResult.ok) return { ok: false, error: urlResult.error };
  const url = urlResult.url;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(monitors)
    .where(eq(monitors.userId, userId));
  if ((countRow?.count ?? 0) >= MAX_MONITORS_PER_USER) {
    return {
      ok: false,
      error: `Достигнут лимит — ${MAX_MONITORS_PER_USER} мониторов на аккаунт. Удалите лишний монитор, чтобы добавить новый.`,
    };
  }

  const [duplicate] = await db
    .select({ id: monitors.id })
    .from(monitors)
    .where(and(eq(monitors.userId, userId), eq(monitors.url, url)))
    .limit(1);
  if (duplicate) return { ok: false, error: "Этот URL уже есть среди ваших мониторов." };

  const slug = await uniqueSlug(db, input.name, url);
  try {
    const [created] = await db
      .insert(monitors)
      .values({
        userId,
        name: input.name,
        url,
        slug,
        intervalMin: input.intervalMin,
        timeoutMs: input.timeoutMs,
        failureThreshold: input.failureThreshold,
        keyword: input.keyword.trim() ? input.keyword.trim() : null,
        isActive: input.isActive,
        isPublic: input.isPublic,
        perfEnabled: input.perfEnabled,
        nextCheckAt: now,
        perfNextAt: input.perfEnabled ? now : null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: monitors.id });
    if (!created) return { ok: false, error: "Не удалось создать монитор. Попробуйте ещё раз." };
    return { ok: true, id: created.id };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, error: "Такой монитор уже существует. Обновите страницу и попробуйте снова." };
    }
    console.error("createMonitorForUser failed", error);
    return { ok: false, error: "Не удалось создать монитор. Попробуйте ещё раз." };
  }
}

export async function updateMonitorForUser(
  db: Db,
  userId: string,
  monitorId: string,
  rawInput: unknown,
  now: Date = new Date(),
): Promise<SimpleResult> {
  const parsed = monitorFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Проверьте поля формы." };
  }
  const input = parsed.data;
  const urlResult = validateMonitorUrl(input.url, { allowPrivate: allowPrivateTargets() });
  if (!urlResult.ok) return { ok: false, error: urlResult.error };
  const url = urlResult.url;

  const [existing] = await db
    .select()
    .from(monitors)
    .where(and(eq(monitors.id, monitorId), eq(monitors.userId, userId)))
    .limit(1);
  if (!existing) return { ok: false, error: "Монитор не найден." };

  const [duplicate] = await db
    .select({ id: monitors.id })
    .from(monitors)
    .where(and(eq(monitors.userId, userId), eq(monitors.url, url), ne(monitors.id, monitorId)))
    .limit(1);
  if (duplicate) return { ok: false, error: "Этот URL уже есть среди ваших мониторов." };

  const urlChanged = existing.url !== url;
  let nextCheckAt = existing.nextCheckAt;
  if (!existing.isActive && input.isActive) nextCheckAt = now;
  else if (urlChanged || existing.intervalMin !== input.intervalMin) {
    nextCheckAt = new Date(now.getTime() + input.intervalMin * 60 * 1000);
  }

  let perfNextAt = existing.perfNextAt;
  if (!input.perfEnabled) perfNextAt = null;
  else if (!existing.perfEnabled || urlChanged) perfNextAt = now;

  try {
    await db
      .update(monitors)
      .set({
        name: input.name,
        url,
        intervalMin: input.intervalMin,
        timeoutMs: input.timeoutMs,
        failureThreshold: input.failureThreshold,
        keyword: input.keyword.trim() ? input.keyword.trim() : null,
        isActive: input.isActive,
        isPublic: input.isPublic,
        perfEnabled: input.perfEnabled,
        nextCheckAt,
        perfNextAt,
        updatedAt: now,
      })
      .where(and(eq(monitors.id, monitorId), eq(monitors.userId, userId)));
    return { ok: true };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, error: "Такой монитор уже существует." };
    }
    console.error("updateMonitorForUser failed", error);
    return { ok: false, error: "Не удалось сохранить изменения. Попробуйте ещё раз." };
  }
}

export async function deleteMonitorForUser(db: Db, userId: string, monitorId: string): Promise<SimpleResult> {
  const deleted = await db
    .delete(monitors)
    .where(and(eq(monitors.id, monitorId), eq(monitors.userId, userId)))
    .returning({ id: monitors.id });
  if (deleted.length === 0) return { ok: false, error: "Монитор не найден." };
  return { ok: true };
}

export async function setMonitorActiveForUser(
  db: Db,
  userId: string,
  monitorId: string,
  active: boolean,
  now: Date = new Date(),
): Promise<SimpleResult> {
  const updated = await db
    .update(monitors)
    .set({
      isActive: active,
      nextCheckAt: active ? now : sql`${monitors.nextCheckAt}`,
      updatedAt: now,
    })
    .where(and(eq(monitors.id, monitorId), eq(monitors.userId, userId)))
    .returning({ id: monitors.id });
  if (updated.length === 0) return { ok: false, error: "Монитор не найден." };
  return { ok: true };
}

export async function runManualCheckForUser(
  db: Db,
  userId: string,
  monitorId: string,
  now: Date = new Date(),
): Promise<ManualCheckResult> {
  const [monitor] = await db
    .select()
    .from(monitors)
    .where(and(eq(monitors.id, monitorId), eq(monitors.userId, userId)))
    .limit(1);
  if (!monitor) return { ok: false, error: "Монитор не найден." };
  if (monitor.isDemo) {
    return { ok: false, error: "Демо-монитор: проверки запускаются только для реальных сайтов." };
  }

  const cooldownMs = minutesFromEnv("MANUAL_CHECK_COOLDOWN_MS", 30_000);
  const remaining = manualCooldownRemainingMs({
    lastCheckedAt: monitor.lastCheckedAt,
    now,
    cooldownMs,
  });
  if (remaining > 0) {
    return {
      ok: false,
      error: `Проверка уже выполнялась только что. Повторите через ${Math.ceil(remaining / 1000)} с.`,
    };
  }

  const result = await performMonitorCheck(db, monitor, { source: "manual", now });
  return {
    ok: true,
    check: {
      ok: result.outcome.ok,
      status: result.transition.status,
      statusCode: result.outcome.statusCode,
      responseMs: result.outcome.responseMs,
      error: result.outcome.error,
      alert: result.transition.alertEvent,
    },
  };
}

export async function runManualPerformanceForUser(
  db: Db,
  userId: string,
  monitorId: string,
  now: Date = new Date(),
  fetchImpl?: typeof fetch,
): Promise<ManualPerfResult> {
  const [monitor] = await db
    .select()
    .from(monitors)
    .where(and(eq(monitors.id, monitorId), eq(monitors.userId, userId)))
    .limit(1);
  if (!monitor) return { ok: false, error: "Монитор не найден." };
  if (monitor.isDemo) {
    return { ok: false, error: "Демо-монитор: замеры Core Web Vitals выполняются только для реальных сайтов." };
  }
  if (!monitor.perfEnabled) {
    return { ok: false, error: "Измерение Core Web Vitals отключено в настройках монитора." };
  }

  const cooldownMs = minutesFromEnv("PERF_MANUAL_COOLDOWN_MS", 5 * 60 * 1000);
  const remaining = manualCooldownRemainingMs({ lastCheckedAt: monitor.lastPerfAt, now, cooldownMs });
  if (remaining > 0) {
    return {
      ok: false,
      error: `Замер Core Web Vitals уже выполнялся только что. Повторите через ${Math.ceil(remaining / 60)} мин.`,
    };
  }

  let metrics: PerfMetrics;
  try {
    metrics = await fetchPageSpeed(monitor.url, { fetchImpl });
  } catch (error) {
    if (error instanceof PsiError) return { ok: false, error: error.message };
    console.error("Performance check failed", error);
    return { ok: false, error: "Не удалось измерить Core Web Vitals. Попробуйте позже." };
  }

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
    .where(and(eq(monitors.id, monitor.id), eq(monitors.userId, userId)));

  return { ok: true, metrics };
}

export type { MonitorRow };
