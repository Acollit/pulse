"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { users } from "@/db/schema";
import { DEMO_READ_ONLY_MESSAGE, requireUser } from "@/lib/access";
import { sendTestAlert } from "@/lib/alerts";
import { telegramConfig, telegramDeepLink } from "@/lib/telegram";
import { profileSchema } from "@/lib/validation";

export type SettingsActionResult = { ok: true; message: string } | { ok: false; error: string };

export type TelegramLinkResult =
  | { ok: true; code: string; deepLink: string; botUsername: string; expiresAt: string }
  | { ok: false; error: string };

const TELEGRAM_LINK_TTL_MS = 15 * 60 * 1000;

export async function updateProfileAction(input: unknown): Promise<SettingsActionResult> {
  const user = await requireUser("/app/settings");
  if (user.isDemo) return { ok: false, error: DEMO_READ_ONLY_MESSAGE };
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Проверьте имя." };
  }
  await getDb().update(users).set({ name: parsed.data.name }).where(eq(users.id, user.id));
  revalidatePath("/app", "layout");
  return { ok: true, message: "Имя сохранено." };
}

export async function createTelegramLinkAction(): Promise<TelegramLinkResult> {
  const user = await requireUser("/app/settings");
  if (user.isDemo) return { ok: false, error: DEMO_READ_ONLY_MESSAGE };
  const config = telegramConfig();
  if (!config.configured) {
    return {
      ok: false,
      error: "Telegram-бот не настроен на сервере: задайте TELEGRAM_BOT_TOKEN и TELEGRAM_BOT_USERNAME.",
    };
  }
  const code = randomBytes(16).toString("hex");
  const expiresAt = new Date(Date.now() + TELEGRAM_LINK_TTL_MS);
  await getDb()
    .update(users)
    .set({ telegramLinkCode: code, telegramLinkExpiresAt: expiresAt })
    .where(eq(users.id, user.id));
  revalidatePath("/app/settings");
  return {
    ok: true,
    code,
    deepLink: telegramDeepLink(config.username, code),
    botUsername: config.username,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function disconnectTelegramAction(): Promise<SettingsActionResult> {
  const user = await requireUser("/app/settings");
  if (user.isDemo) return { ok: false, error: DEMO_READ_ONLY_MESSAGE };
  await getDb()
    .update(users)
    .set({
      telegramChatId: null,
      telegramLinkCode: null,
      telegramLinkExpiresAt: null,
      alertsEnabled: false,
    })
    .where(eq(users.id, user.id));
  revalidatePath("/app/settings");
  return { ok: true, message: "Telegram отключён. Уведомления больше не отправляются." };
}

export async function sendTestAlertAction(): Promise<SettingsActionResult> {
  const user = await requireUser("/app/settings");
  if (user.isDemo) return { ok: false, error: DEMO_READ_ONLY_MESSAGE };
  const db = getDb();
  const [row] = await db
    .select({ telegramChatId: users.telegramChatId })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  if (!row?.telegramChatId) {
    return { ok: false, error: "Сначала подключите Telegram-бота." };
  }
  const result = await sendTestAlert(db, { id: user.id, telegramChatId: row.telegramChatId }, new Date());
  revalidatePath("/app/settings");
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, message: "Тестовое сообщение отправлено — проверьте Telegram." };
}
