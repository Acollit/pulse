import { lookup as dnsLookup } from "node:dns/promises";
import { Agent, fetch as undiciFetch } from "undici";

import { allowPrivateTargets, isIpLiteral, isPrivateIp, normalizeMonitorUrl } from "@/lib/url";

export type CheckErrorCode =
  | "none"
  | "http_status"
  | "keyword"
  | "timeout"
  | "network"
  | "blocked"
  | "invalid_url"
  | "redirect";

export interface CheckOutcome {
  ok: boolean;
  statusCode: number | null;
  responseMs: number | null;
  error: string | null;
  errorCode: CheckErrorCode;
}

export interface HttpCheckOptions {
  timeoutMs: number;
  keyword?: string | null;
  /** По умолчанию берётся из ALLOW_PRIVATE_TARGETS. */
  allowPrivate?: boolean;
  maxRedirects?: number;
  maxBodyBytes?: number;
}

interface ResolvedAddress {
  address: string;
  family: number;
}

const USER_AGENT = "PulseMonitor/1.0 (+https://pulse.acollit.ru; uptime and web vitals monitor)";
const MAX_REDIRECTS_DEFAULT = 5;
const MAX_BODY_BYTES_DEFAULT = 512 * 1024;

function failure(
  errorCode: CheckErrorCode,
  error: string,
  partial: Partial<CheckOutcome> = {},
): CheckOutcome {
  return {
    ok: false,
    statusCode: partial.statusCode ?? null,
    responseMs: partial.responseMs ?? null,
    error: error.length > 300 ? `${error.slice(0, 297)}...` : error,
    errorCode,
  };
}

function errorCodeOf(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const candidate = error as { code?: unknown; cause?: unknown };
  if (typeof candidate.code === "string") return candidate.code;
  if (candidate.cause && candidate.cause !== error) return errorCodeOf(candidate.cause);
  return undefined;
}

function networkError(error: unknown, timeoutMs: number): CheckOutcome {
  const name = typeof error === "object" && error !== null ? (error as { name?: string }).name : "";
  const code = errorCodeOf(error);
  if (name === "AbortError" || name === "TimeoutError" || code === "UND_ERR_HEADERS_TIMEOUT") {
    return failure("timeout", `Превышен таймаут ${timeoutMs} мс`);
  }
  switch (code) {
    case "ENOTFOUND":
      return failure("network", "Домен не найден (ENOTFOUND)");
    case "ECONNREFUSED":
      return failure("network", "Соединение отклонено (ECONNREFUSED)");
    case "ECONNRESET":
      return failure("network", "Соединение сброшено (ECONNRESET)");
    case "ETIMEDOUT":
    case "UND_ERR_CONNECT_TIMEOUT":
      return failure("timeout", `Превышен таймаут ${timeoutMs} мс`);
    case "CERT_HAS_EXPIRED":
    case "DEPTH_ZERO_SELF_SIGNED_CERT":
    case "SELF_SIGNED_CERT_IN_CHAIN":
    case "ERR_TLS_CERT_ALTNAME_INVALID":
    case "UNABLE_TO_VERIFY_LEAF_SIGNATURE":
      return failure("network", `Ошибка TLS-сертификата (${code})`);
    default:
      return failure("network", code ? `Сетевая ошибка (${code})` : "Не удалось подключиться к сайту");
  }
}

type TargetResolution =
  | { ok: true; addresses: ResolvedAddress[] }
  | { ok: false; outcome: CheckOutcome };

async function resolveTarget(url: URL, allowPrivate: boolean): Promise<TargetResolution> {
  if (allowPrivate) return { ok: true, addresses: [] };

  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIpLiteral(host)) {
    if (isPrivateIp(host)) {
      return {
        ok: false,
        outcome: failure("blocked", "Адрес ведёт в локальную или приватную сеть — проверка заблокирована"),
      };
    }
    return { ok: true, addresses: [{ address: host, family: host.includes(":") ? 6 : 4 }] };
  }

  let rows: { address: string; family: number }[];
  try {
    rows = await dnsLookup(host, { all: true, verbatim: true });
  } catch (error) {
    const code = errorCodeOf(error);
    return {
      ok: false,
      outcome: failure("network", `Не удалось найти домен${code ? ` (${code})` : ""}`),
    };
  }
  if (rows.length === 0) {
    return { ok: false, outcome: failure("network", "Домен не найден") };
  }
  if (rows.some((row) => isPrivateIp(row.address))) {
    return {
      ok: false,
      outcome: failure(
        "blocked",
        "Домен указывает на локальный или приватный адрес — проверка заблокирована",
      ),
    };
  }
  return { ok: true, addresses: rows.map((row) => ({ address: row.address, family: row.family })) };
}

/** Прибивает соединение к уже проверенным IP, чтобы DNS-ответ не подменили между проверкой и запросом. */
function createPinnedAgent(addresses: ResolvedAddress[]): Agent {
  const lookup = (
    _hostname: string,
    options: unknown,
    callback: (...args: unknown[]) => void,
  ): void => {
    const opts = (typeof options === "object" && options !== null ? options : {}) as {
      family?: number | string;
      all?: boolean;
    };
    const family = Number(opts.family) || 0;
    const matching = family ? addresses.filter((item) => item.family === family) : addresses;
    const list = matching.length > 0 ? matching : addresses;
    if (opts.all) {
      callback(null, list.map((item) => ({ address: item.address, family: item.family })));
    } else {
      callback(null, list[0]?.address, list[0]?.family);
    }
  };
  return new Agent({ connect: { lookup: lookup as never } });
}

async function readBodyLimited(
  response: { body: { getReader(): ReadableStreamDefaultReader<Uint8Array> } | null },
  maxBytes: number,
): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder("utf-8");
  let text = "";
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        const allowed = value.subarray(0, value.byteLength - (total - maxBytes));
        text += decoder.decode(allowed, { stream: true });
        await reader.cancel().catch(() => undefined);
        break;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } catch {
    // Обрыв соединения при чтении тела: уже полученные байты всё равно проверяем на ключевую фразу.
    text += decoder.decode();
  }
  return text;
}

interface HopResult {
  kind: "response" | "redirect" | "failure";
  outcome?: CheckOutcome;
  location?: string;
  statusCode?: number;
  responseMs?: number;
}

async function fetchHop(
  url: URL,
  options: {
    timeoutMs: number;
    deadline: number;
    allowPrivate: boolean;
    keyword: string | null;
    maxBodyBytes: number;
  },
): Promise<HopResult> {
  const resolved = await resolveTarget(url, options.allowPrivate);
  if (!resolved.ok) return { kind: "failure", outcome: resolved.outcome };

  const remaining = options.deadline - performance.now();
  if (remaining <= 0) {
    return { kind: "failure", outcome: failure("timeout", `Превышен таймаут ${options.timeoutMs} мс`) };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), remaining);
  const started = performance.now();
  let agent: Agent | undefined;

  try {
    if (!options.allowPrivate && resolved.addresses.length > 0) {
      agent = createPinnedAgent(resolved.addresses);
    }
    const response = await undiciFetch(url.toString(), {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
      dispatcher: agent,
      headers: {
        "user-agent": USER_AGENT,
        accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "accept-language": "ru-RU,ru;q=0.9,en;q=0.8",
        "cache-control": "no-cache",
      },
    });
    const statusCode = response.status;
    const location = response.headers.get("location");

    if (location && [301, 302, 303, 307, 308].includes(statusCode)) {
      await response.body?.cancel().catch(() => undefined);
      return { kind: "redirect", location, statusCode };
    }

    const responseMs = Math.max(1, Math.round(performance.now() - started));

    if (statusCode < 200 || statusCode > 399) {
      await response.body?.cancel().catch(() => undefined);
      return {
        kind: "response",
        outcome: failure("http_status", `Сайт ответил HTTP ${statusCode}`, { statusCode, responseMs }),
      };
    }

    if (options.keyword) {
      const body = await readBodyLimited(response, options.maxBodyBytes);
      if (controller.signal.aborted) {
        return {
          kind: "failure",
          outcome: failure("timeout", `Превышен таймаут ${options.timeoutMs} мс`, { statusCode }),
        };
      }
      if (!body.toLowerCase().includes(options.keyword.toLowerCase())) {
        return {
          kind: "response",
          outcome: failure("keyword", `Ключевая фраза «${options.keyword}» не найдена на странице`, {
            statusCode,
            responseMs,
          }),
        };
      }
    } else {
      await response.body?.cancel().catch(() => undefined);
    }

    return {
      kind: "response",
      outcome: { ok: true, statusCode, responseMs, error: null, errorCode: "none" },
    };
  } catch (error) {
    return { kind: "failure", outcome: networkError(error, options.timeoutMs) };
  } finally {
    clearTimeout(timer);
    if (agent) {
      await agent.close().catch(() => undefined);
    }
  }
}

/**
 * Выполняет HTTP-проверку: следует за редиректами (до 5), проверяет статус 2xx/3xx,
 * при необходимости ищет ключевую фразу в первых 512 КБ ответа и защищается от SSRF.
 */
export async function checkHttpUrl(rawUrl: string, options: HttpCheckOptions): Promise<CheckOutcome> {
  const normalized = normalizeMonitorUrl(rawUrl);
  if (!normalized.ok) return failure("invalid_url", normalized.error);

  const timeoutMs = options.timeoutMs;
  const allowPrivate = options.allowPrivate ?? allowPrivateTargets();
  const keyword = options.keyword?.trim() ? options.keyword.trim() : null;
  const maxRedirects = options.maxRedirects ?? MAX_REDIRECTS_DEFAULT;
  const maxBodyBytes = options.maxBodyBytes ?? MAX_BODY_BYTES_DEFAULT;
  const deadline = performance.now() + timeoutMs;

  let current = new URL(normalized.url);
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const result = await fetchHop(current, {
      timeoutMs,
      deadline,
      allowPrivate,
      keyword,
      maxBodyBytes,
    });

    if (result.kind === "response" && result.outcome) return result.outcome;
    if (result.kind === "failure" && result.outcome) return result.outcome;

    if (result.kind === "redirect" && result.location) {
      if (hop === maxRedirects) {
        return failure("redirect", `Слишком много перенаправлений (больше ${maxRedirects})`, {
          statusCode: result.statusCode ?? null,
        });
      }
      let next: URL;
      try {
        next = new URL(result.location, current);
      } catch {
        return failure("redirect", "Сайт вернул некорректный адрес перенаправления", {
          statusCode: result.statusCode ?? null,
        });
      }
      const normalizedNext = normalizeMonitorUrl(next.toString());
      if (!normalizedNext.ok) {
        return failure("redirect", "Перенаправление ведёт на неподдерживаемый адрес", {
          statusCode: result.statusCode ?? null,
        });
      }
      current = new URL(normalizedNext.url);
      continue;
    }

    return failure("network", "Не удалось выполнить проверку");
  }

  return failure("redirect", `Слишком много перенаправлений (больше ${maxRedirects})`);
}
