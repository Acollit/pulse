export interface PerfMetrics {
  performanceScore: number;
  lcpMs: number;
  cls: number;
  inpMs: number | null;
  tbtMs: number;
  ttfbMs: number;
}

export type PsiErrorCode =
  | "quota"
  | "bad_url"
  | "upstream"
  | "invalid_response"
  | "timeout"
  | "network";

export class PsiError extends Error {
  readonly code: PsiErrorCode;

  constructor(code: PsiErrorCode, message: string) {
    super(message);
    this.name = "PsiError";
    this.code = code;
  }
}

export const PSI_ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
export const PSI_TIMEOUT_MS = 45_000;

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Достаёт из ответа PageSpeed Insights оценку Lighthouse и метрики:
 * LCP, CLS и TBT — из лабораторного прогона, INP — из полевых данных CrUX (если они есть).
 */
export function parsePsiResponse(json: unknown): PerfMetrics {
  const root = asRecord(json);
  const lighthouse = asRecord(root?.lighthouseResult);
  const categories = asRecord(lighthouse?.categories);
  const performance = asRecord(categories?.performance);
  const audits = asRecord(lighthouse?.audits);

  const rawScore = asFiniteNumber(performance?.score);
  const lcp = asFiniteNumber(asRecord(audits?.["largest-contentful-paint"])?.numericValue);
  const cls = asFiniteNumber(asRecord(audits?.["cumulative-layout-shift"])?.numericValue);
  if (rawScore === null || lcp === null || cls === null) {
    throw new PsiError("invalid_response", "PageSpeed Insights вернул ответ без оценки производительности, LCP или CLS.");
  }

  const tbt = asFiniteNumber(asRecord(audits?.["total-blocking-time"])?.numericValue) ?? 0;
  const ttfb = asFiniteNumber(asRecord(audits?.["server-response-time"])?.numericValue) ?? 0;

  const fieldMetrics =
    asRecord(asRecord(root?.loadingExperience)?.metrics) ??
    asRecord(asRecord(root?.originLoadingExperience)?.metrics);
  const rawInp = asFiniteNumber(asRecord(fieldMetrics?.["INTERACTION_TO_NEXT_PAINT"])?.percentile);

  return {
    performanceScore: clamp(Math.round(rawScore * 100), 0, 100),
    lcpMs: Math.round(clamp(lcp, 0, 600_000)),
    cls: Math.round(clamp(cls, 0, 10) * 1000) / 1000,
    inpMs: rawInp === null ? null : Math.round(clamp(rawInp, 0, 600_000)),
    tbtMs: Math.round(clamp(tbt, 0, 600_000)),
    ttfbMs: Math.round(clamp(ttfb, 0, 600_000)),
  };
}

export interface PageSpeedOptions {
  apiKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export function buildPsiUrl(url: string, options: { apiKey?: string } = {}): string {
  const params = new URLSearchParams({
    url,
    strategy: "mobile",
    category: "performance",
  });
  if (options.apiKey) params.set("key", options.apiKey);
  return `${PSI_ENDPOINT}?${params.toString()}`;
}

function errorForStatus(status: number): PsiError {
  if (status === 429) {
    return new PsiError(
      "quota",
      "PageSpeed Insights вернул 429: квота запросов исчерпана. Добавьте PAGESPEED_API_KEY на сервере или повторите позже.",
    );
  }
  if (status === 400 || status === 404) {
    return new PsiError("bad_url", "PageSpeed Insights не смог проверить этот URL. Убедитесь, что сайт доступен из интернета.");
  }
  return new PsiError("upstream", `PageSpeed Insights временно недоступен (HTTP ${status}). Попробуйте позже.`);
}

/** Запрашивает мобильный аудит производительности через PageSpeed Insights API. */
export async function fetchPageSpeed(url: string, options: PageSpeedOptions = {}): Promise<PerfMetrics> {
  const apiKey = options.apiKey ?? process.env.PAGESPEED_API_KEY ?? "";
  const timeoutMs = options.timeoutMs ?? PSI_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(buildPsiUrl(url, { apiKey: apiKey || undefined }), {
      method: "GET",
      signal: controller.signal,
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) throw errorForStatus(response.status);
    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new PsiError("invalid_response", "PageSpeed Insights вернул некорректный JSON.");
    }
    return parsePsiResponse(json);
  } catch (error) {
    if (error instanceof PsiError) throw error;
    const name = typeof error === "object" && error !== null ? (error as { name?: string }).name : "";
    if (name === "AbortError" || name === "TimeoutError") {
      throw new PsiError("timeout", `PageSpeed Insights не ответил за ${Math.round(timeoutMs / 1000)} с. Попробуйте позже.`);
    }
    throw new PsiError("network", "Не удалось связаться с PageSpeed Insights. Проверьте соединение и повторите попытку.");
  } finally {
    clearTimeout(timer);
  }
}
