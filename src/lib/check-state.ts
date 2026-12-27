import type { MonitorStatus } from "@/db/schema";

export type AlertEvent = "down" | "up";

export interface TransitionInput {
  previousStatus: MonitorStatus;
  previousFailures: number;
  threshold: number;
  ok: boolean;
  hasOpenIncident: boolean;
}

export interface TransitionResult {
  status: MonitorStatus;
  consecutiveFailures: number;
  /** Открыть новый инцидент. */
  openIncident: boolean;
  /** Закрыть активный инцидент. */
  resolveIncident: boolean;
  /** Событие для Telegram-алерта; null — уведомление не отправляется. */
  alertEvent: AlertEvent | null;
}

/**
 * Чистая машина состояний монитора.
 *
 * - pending + ошибка ниже порога → pending;
 * - up/degraded + ошибка ниже порога → degraded;
 * - ошибок >= порога → down + инцидент + алерт (ровно один раз);
 * - down + ошибка → down без повторного инцидента и алерта;
 * - успех при открытом инциденте → up + закрытие инцидента + алерт о восстановлении.
 */
export function decideTransition(input: TransitionInput): TransitionResult {
  const { previousStatus, previousFailures, threshold, ok, hasOpenIncident } = input;
  const safeThreshold = Math.max(1, Math.floor(threshold) || 1);

  if (ok) {
    const recovering = hasOpenIncident || previousStatus === "down";
    return {
      status: "up",
      consecutiveFailures: 0,
      openIncident: false,
      resolveIncident: recovering,
      alertEvent: recovering ? "up" : null,
    };
  }

  const failures = Math.max(0, previousFailures) + 1;

  if (previousStatus === "down" || hasOpenIncident) {
    return {
      status: "down",
      consecutiveFailures: failures,
      openIncident: false,
      resolveIncident: false,
      alertEvent: null,
    };
  }

  if (failures >= safeThreshold) {
    return {
      status: "down",
      consecutiveFailures: failures,
      openIncident: true,
      resolveIncident: false,
      alertEvent: "down",
    };
  }

  return {
    status: previousStatus === "up" || previousStatus === "degraded" ? "degraded" : "pending",
    consecutiveFailures: failures,
    openIncident: false,
    resolveIncident: false,
    alertEvent: null,
  };
}

export function computeNextCheckAt(now: Date, intervalMin: number): Date {
  const minutes = Number.isFinite(intervalMin) && intervalMin > 0 ? intervalMin : 15;
  return new Date(now.getTime() + minutes * 60 * 1000);
}

export function computeNextPerfAt(now: Date, success: boolean): Date {
  return new Date(now.getTime() + (success ? 24 * 60 * 60 * 1000 : 60 * 60 * 1000));
}

export function isDue(nextAt: Date | null | undefined, now: Date): boolean {
  if (!nextAt) return true;
  return nextAt.getTime() <= now.getTime();
}

export function manualCooldownRemainingMs(options: {
  lastCheckedAt: Date | null;
  now: Date;
  cooldownMs: number;
}): number {
  const { lastCheckedAt, now, cooldownMs } = options;
  if (!lastCheckedAt || cooldownMs <= 0) return 0;
  const remaining = lastCheckedAt.getTime() + cooldownMs - now.getTime();
  return remaining > 0 ? remaining : 0;
}
