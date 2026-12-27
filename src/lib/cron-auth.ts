import { timingSafeEqual } from "node:crypto";

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export interface CronAuthResult {
  ok: boolean;
  status: number;
  error?: string;
}

/**
 * Проверяет секрет cron-запроса: `Authorization: Bearer <secret>` или `X-Cron-Secret`.
 * Без CRON_SECRET маршрут открыт только вне production (для локальной отладки).
 */
export function verifyCronRequest(request: Request, env: NodeJS.ProcessEnv = process.env): CronAuthResult {
  const secret = (env.CRON_SECRET ?? "").trim();
  if (!secret) {
    if (env.NODE_ENV !== "production") return { ok: true, status: 200 };
    return { ok: false, status: 503, error: "CRON_SECRET is not configured" };
  }
  const authorization = request.headers.get("authorization") ?? "";
  const bearer = authorization.toLowerCase().startsWith("bearer ") ? authorization.slice(7).trim() : "";
  const provided = bearer || (request.headers.get("x-cron-secret") ?? "").trim();
  if (!provided || !safeEqual(provided, secret)) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  return { ok: true, status: 200 };
}
