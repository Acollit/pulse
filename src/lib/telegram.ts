import { formatDuration, formatMskDateTime } from "@/lib/format";

export interface TelegramConfig {
  token: string;
  username: string;
  webhookSecret: string;
  /** Бот готов принимать команды и отправлять сообщения. */
  configured: boolean;
}

export function telegramConfig(env: NodeJS.ProcessEnv = process.env): TelegramConfig {
  const token = (env.TELEGRAM_BOT_TOKEN ?? "").trim();
  const username = (env.TELEGRAM_BOT_USERNAME ?? "").trim().replace(/^@/, "");
  const webhookSecret = (env.TELEGRAM_WEBHOOK_SECRET ?? "").trim();
  return { token, username, webhookSecret, configured: Boolean(token && username) };
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function formatDownAlert(input: {
  monitorName: string;
  url: string;
  error: string;
  at: Date;
}): string {
  return [
    `🔴 <b>${escapeHtml(clip(input.monitorName, 80))} недоступен</b>`,
    `<code>${escapeHtml(clip(input.url, 300))}</code>`,
    "",
    `Ошибка: ${escapeHtml(clip(input.error, 240))}`,
    `Время: ${formatMskDateTime(input.at)} МСК`,
    "",
    "Проверьте сайт. Когда он восстановится, «Пульс» пришлёт ещё одно сообщение.",
  ].join("\n");
}

export function formatUpAlert(input: {
  monitorName: string;
  url: string;
  downtimeSeconds: number;
  at: Date;
}): string {
  return [
    `🟢 <b>${escapeHtml(clip(input.monitorName, 80))} снова доступен</b>`,
    `<code>${escapeHtml(clip(input.url, 300))}</code>`,
    "",
    `Простой: ${formatDuration(input.downtimeSeconds)}`,
    `Восстановлен: ${formatMskDateTime(input.at)} МСК`,
  ].join("\n");
}

export function formatTestAlert(at: Date): string {
  return [
    "✅ <b>Пульс на связи</b>",
    "Это тестовое уведомление. Когда монитор упадёт или восстановится, сообщение придёт сюда.",
    `Время: ${formatMskDateTime(at)} МСК`,
  ].join("\n");
}

export function parseTelegramStartCommand(text: string | null | undefined): string | null {
  if (!text) return null;
  const [command, code] = text.trim().split(/\s+/);
  if (!command || !/^\/start(?:@[A-Za-z0-9_]+)?$/i.test(command)) return null;
  if (!code || !/^[a-f0-9]{16,64}$/i.test(code)) return null;
  return code.toLowerCase();
}

export function telegramDeepLink(username: string, code: string): string {
  return `https://t.me/${encodeURIComponent(username.replace(/^@/, ""))}?start=${encodeURIComponent(code)}`;
}

export function maskChatId(chatId: string): string {
  if (chatId.length <= 4) return "••••";
  return `••••${chatId.slice(-4)}`;
}

export interface SendTelegramInput {
  token: string;
  chatId: string;
  text: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface SendTelegramResult {
  ok: boolean;
  error?: string;
}

/** Отправляет сообщение через Bot API. Никогда не возвращает и не логирует токен бота. */
export async function sendTelegramMessage(input: SendTelegramInput): Promise<SendTelegramResult> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), input.timeoutMs ?? 8000);
  try {
    const response = await fetchImpl(`https://api.telegram.org/bot${input.token}/sendMessage`, {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: input.chatId,
        text: clip(input.text, 4000),
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    const record = typeof payload === "object" && payload !== null ? (payload as { ok?: unknown; description?: unknown }) : null;
    if (response.ok && record?.ok === true) return { ok: true };
    const description = typeof record?.description === "string" ? clip(record.description, 200) : `HTTP ${response.status}`;
    return { ok: false, error: `Telegram API: ${description}` };
  } catch (error) {
    const name = typeof error === "object" && error !== null ? (error as { name?: string }).name : "";
    if (name === "AbortError" || name === "TimeoutError") {
      return { ok: false, error: "Telegram API не ответил вовремя" };
    }
    return { ok: false, error: "Не удалось связаться с Telegram API" };
  } finally {
    clearTimeout(timer);
  }
}
