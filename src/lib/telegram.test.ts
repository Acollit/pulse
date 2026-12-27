import { describe, expect, it, vi } from "vitest";

import {
  escapeHtml,
  formatDownAlert,
  formatTestAlert,
  formatUpAlert,
  maskChatId,
  parseTelegramStartCommand,
  sendTelegramMessage,
  telegramConfig,
  telegramDeepLink,
} from "@/lib/telegram";

describe("telegramConfig", () => {
  it("считает бота настроенным только при наличии токена и username", () => {
    expect(
      telegramConfig({
        TELEGRAM_BOT_TOKEN: "123:abc",
        TELEGRAM_BOT_USERNAME: "@pulse_bot",
        TELEGRAM_WEBHOOK_SECRET: "s",
      } as unknown as NodeJS.ProcessEnv),
    ).toEqual({ token: "123:abc", username: "pulse_bot", webhookSecret: "s", configured: true });
    expect(telegramConfig({ TELEGRAM_BOT_TOKEN: "123:abc" } as unknown as NodeJS.ProcessEnv).configured).toBe(false);
    expect(telegramConfig({} as unknown as NodeJS.ProcessEnv)).toEqual({
      token: "",
      username: "",
      webhookSecret: "",
      configured: false,
    });
  });
});

describe("escapeHtml и шаблоны сообщений", () => {
  it("экранирует &, < и >", () => {
    expect(escapeHtml('<b>A & B</b>')).toBe("&lt;b&gt;A &amp; B&lt;/b&gt;");
  });

  it("алерт о падении экранирует название, URL и ошибку", () => {
    const text = formatDownAlert({
      monitorName: "Магазин <script>",
      url: "https://example.com/?a=1&b=2",
      error: "HTTP 500 <b>",
      at: new Date("2026-03-01T09:05:00Z"),
    });
    expect(text).toContain("🔴 <b>Магазин &lt;script&gt; недоступен</b>");
    expect(text).toContain("<code>https://example.com/?a=1&amp;b=2</code>");
    expect(text).toContain("Ошибка: HTTP 500 &lt;b&gt;");
    expect(text).toContain("Время: 1 мар., 12:05 МСК");
    expect(text).not.toContain("<script>");
  });

  it("алерт о восстановлении показывает длительность простоя", () => {
    const text = formatUpAlert({
      monitorName: "API",
      url: "https://api.example.com/health",
      downtimeSeconds: 570,
      at: new Date("2026-03-01T09:05:00Z"),
    });
    expect(text).toContain("🟢 <b>API снова доступен</b>");
    expect(text).toContain("Простой: 9 мин");
    expect(text).toContain("Восстановлен: 1 мар., 12:05 МСК");
  });

  it("тестовое сообщение содержит время", () => {
    expect(formatTestAlert(new Date("2026-03-01T09:05:00Z"))).toContain("Пульс на связи");
    expect(formatTestAlert(new Date("2026-03-01T09:05:00Z"))).toContain("12:05 МСК");
  });
});

describe("parseTelegramStartCommand", () => {
  const code = "0123456789abcdef0123456789abcdef";

  it("достаёт hex-код из /start и /start@bot", () => {
    expect(parseTelegramStartCommand(`/start ${code}`)).toBe(code);
    expect(parseTelegramStartCommand(`  /start@pulse_bot ${code.toUpperCase()}  `)).toBe(code);
  });

  it("отклоняет команду без кода, чужой код и не-hex", () => {
    expect(parseTelegramStartCommand("/start")).toBeNull();
    expect(parseTelegramStartCommand(`/help ${code}`)).toBeNull();
    expect(parseTelegramStartCommand("/start short")).toBeNull();
    expect(parseTelegramStartCommand(`/start ${"z".repeat(32)}`)).toBeNull();
    expect(parseTelegramStartCommand(null)).toBeNull();
    expect(parseTelegramStartCommand("")).toBeNull();
  });
});

describe("deep link и маска chat id", () => {
  it("строит ссылку t.me с закодированным кодом и без @ в имени бота", () => {
    expect(telegramDeepLink("@pulse_bot", "abc123")).toBe("https://t.me/pulse_bot?start=abc123");
  });

  it("маскирует chat id, оставляя последние 4 символа", () => {
    expect(maskChatId("123456789")).toBe("••••6789");
    expect(maskChatId("1234")).toBe("••••");
  });
});

describe("sendTelegramMessage", () => {
  it("отправляет POST в Bot API с HTML-разметкой и возвращает ok", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 })) as unknown as typeof fetch;
    const result = await sendTelegramMessage({
      token: "123:secret-token",
      chatId: "42",
      text: "<b>Привет</b>",
      fetchImpl,
    });
    expect(result).toEqual({ ok: true });
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.telegram.org/bot123:secret-token/sendMessage");
    expect(JSON.parse(String(init.body))).toEqual({
      chat_id: "42",
      text: "<b>Привет</b>",
      parse_mode: "HTML",
      disable_web_page_preview: true,
    });
  });

  it("возвращает ошибку с описанием Telegram, не раскрывая токен", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ ok: false, description: "Bad Request: chat not found" }), { status: 400 }),
    ) as unknown as typeof fetch;
    const result = await sendTelegramMessage({ token: "123:secret-token", chatId: "42", text: "x", fetchImpl });
    expect(result).toEqual({ ok: false, error: "Telegram API: Bad Request: chat not found" });
    expect(JSON.stringify(result)).not.toContain("secret-token");
  });

  it("обрабатывает HTTP-ошибку без JSON и сетевой сбой", async () => {
    const noJson = vi.fn(async () => new Response("Bad Gateway", { status: 502 })) as unknown as typeof fetch;
    await expect(sendTelegramMessage({ token: "t", chatId: "1", text: "x", fetchImpl: noJson })).resolves.toEqual({
      ok: false,
      error: "Telegram API: HTTP 502",
    });
    const networkFail = vi.fn(async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    await expect(sendTelegramMessage({ token: "t", chatId: "1", text: "x", fetchImpl: networkFail })).resolves.toEqual({
      ok: false,
      error: "Не удалось связаться с Telegram API",
    });
  });
});
