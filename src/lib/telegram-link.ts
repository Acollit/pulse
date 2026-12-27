import { and, eq, gt, ne, isNotNull } from "drizzle-orm";

import type { getDb } from "@/db";
import { users } from "@/db/schema";

type Db = ReturnType<typeof getDb>;

export type TelegramLinkResult =
  | { ok: true; userId: string }
  | { ok: false; reason: "invalid_code" | "expired" };

/**
 * Привязывает Telegram-чат к пользователю по одноразовому коду из /start.
 * Чат отвязывается от прежнего владельца, чтобы не нарушить уникальность.
 */
export async function linkTelegramChat(
  db: Db,
  code: string,
  chatId: string,
  now: Date = new Date(),
): Promise<TelegramLinkResult> {
  return db.transaction(async (tx) => {
    const [user] = await tx
      .select({ id: users.id, expiresAt: users.telegramLinkExpiresAt })
      .from(users)
      .where(eq(users.telegramLinkCode, code))
      .limit(1);
    if (!user) return { ok: false, reason: "invalid_code" } as const;
    if (!user.expiresAt || user.expiresAt.getTime() <= now.getTime()) {
      return { ok: false, reason: "expired" } as const;
    }

    await tx
      .update(users)
      .set({ telegramChatId: null, alertsEnabled: false })
      .where(and(eq(users.telegramChatId, chatId), ne(users.id, user.id), isNotNull(users.telegramChatId)));

    await tx
      .update(users)
      .set({
        telegramChatId: chatId,
        telegramLinkCode: null,
        telegramLinkExpiresAt: null,
        alertsEnabled: true,
      })
      .where(and(eq(users.id, user.id), gt(users.telegramLinkExpiresAt, now)));

    return { ok: true, userId: user.id } as const;
  });
}
