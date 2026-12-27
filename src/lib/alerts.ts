import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { alertDeliveries, users, type MonitorRow } from "@/db/schema";
import type { AlertEvent } from "@/lib/check-state";
import {
  formatDownAlert,
  formatTestAlert,
  formatUpAlert,
  sendTelegramMessage,
  telegramConfig,
} from "@/lib/telegram";

type Db = ReturnType<typeof getDb>;

export interface DispatchAlertParams {
  userId: string;
  monitor: Pick<MonitorRow, "id" | "name" | "url">;
  event: AlertEvent;
  error?: string | null;
  downtimeSeconds?: number;
  now: Date;
}

/**
 * Отправляет Telegram-алерт при переходе состояния и пишет результат в журнал доставок.
 * Ошибки Telegram никогда не прерывают проверку монитора.
 */
export async function dispatchTransitionAlert(db: Db, params: DispatchAlertParams): Promise<void> {
  const { userId, monitor, event, now } = params;
  try {
    const config = telegramConfig();
    const [user] = await db
      .select({
        telegramChatId: users.telegramChatId,
        alertsEnabled: users.alertsEnabled,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user?.telegramChatId || !user.alertsEnabled) return;

    if (!config.token) {
      await db.insert(alertDeliveries).values({
        userId,
        monitorId: monitor.id,
        event,
        status: "failed",
        detail: "Токен Telegram-бота не настроен на сервере",
        createdAt: now,
      });
      return;
    }

    const text =
      event === "down"
        ? formatDownAlert({
            monitorName: monitor.name,
            url: monitor.url,
            error: params.error ?? "Неизвестная ошибка",
            at: now,
          })
        : formatUpAlert({
            monitorName: monitor.name,
            url: monitor.url,
            downtimeSeconds: params.downtimeSeconds ?? 0,
            at: now,
          });

    const result = await sendTelegramMessage({ token: config.token, chatId: user.telegramChatId, text });
    await db.insert(alertDeliveries).values({
      userId,
      monitorId: monitor.id,
      event,
      status: result.ok ? "sent" : "failed",
      detail: result.ok ? null : (result.error ?? "Ошибка отправки"),
      createdAt: now,
    });
  } catch (error) {
    console.error("Failed to dispatch Telegram alert", error);
  }
}

export async function sendTestAlert(
  db: Db,
  user: { id: string; telegramChatId: string | null },
  now: Date = new Date(),
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!user.telegramChatId) {
    return { ok: false, error: "Сначала подключите Telegram-бота." };
  }
  const config = telegramConfig();
  if (!config.token) {
    return { ok: false, error: "Telegram-бот не настроен на сервере: не задан TELEGRAM_BOT_TOKEN." };
  }
  const result = await sendTelegramMessage({
    token: config.token,
    chatId: user.telegramChatId,
    text: formatTestAlert(now),
  });
  await db.insert(alertDeliveries).values({
    userId: user.id,
    monitorId: null,
    event: "test",
    status: result.ok ? "sent" : "failed",
    detail: result.ok ? "Тестовое уведомление" : (result.error ?? "Ошибка отправки"),
    createdAt: now,
  });
  if (!result.ok) {
    return { ok: false, error: `Не удалось отправить сообщение: ${result.error ?? "неизвестная ошибка"}` };
  }
  return { ok: true };
}
