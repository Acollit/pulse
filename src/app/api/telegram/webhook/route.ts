import { NextResponse } from "next/server";

import { getDb } from "@/db";
import { safeEqual } from "@/lib/cron-auth";
import { linkTelegramChat } from "@/lib/telegram-link";
import {
  parseTelegramStartCommand,
  sendTelegramMessage,
  telegramConfig,
} from "@/lib/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface TelegramUpdate {
  message?: {
    text?: unknown;
    chat?: { id?: unknown };
  };
}

const HELP_TEXT =
  "Чтобы подключить чат к «Пульсу», откройте «Настройки» в личном кабинете и нажмите «Подключить Telegram».";

export async function POST(request: Request): Promise<NextResponse> {
  const config = telegramConfig();
  if (!config.token || !config.webhookSecret) {
    return NextResponse.json({ ok: false, error: "Telegram webhook is not configured" }, { status: 503 });
  }

  const provided = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!safeEqual(provided, config.webhookSecret)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const chatId = update.message?.chat?.id;
  if (typeof chatId !== "number") {
    return NextResponse.json({ ok: true });
  }
  const chatIdString = String(chatId);
  const text = typeof update.message?.text === "string" ? update.message.text : "";
  const code = parseTelegramStartCommand(text);
  const reply = async (body: string) => {
    await sendTelegramMessage({ token: config.token, chatId: chatIdString, text: body });
  };

  try {
    if (!code) {
      if (/^\/start(?:@\S+)?(?:\s|$)/i.test(text.trim())) {
        await reply(HELP_TEXT);
      }
      return NextResponse.json({ ok: true });
    }

    const result = await linkTelegramChat(getDb(), code, chatIdString);
    if (result.ok) {
      await reply(
        "✅ Чат подключён к «Пульсу». Сюда будут приходить уведомления о недоступности мониторов и восстановлении.",
      );
    } else if (result.reason === "expired") {
      await reply("Ссылка для подключения устарела. Создайте новую в настройках «Пульса».");
    } else {
      await reply("Код подключения не найден. Создайте новую ссылку в настройках «Пульса».");
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook failed", error);
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }
}
