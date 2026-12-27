import { describe, expect, it, vi } from "vitest";

import { buildPsiUrl, fetchPageSpeed, parsePsiResponse, PsiError } from "@/lib/psi";

const sampleResponse = {
  lighthouseResult: {
    categories: { performance: { score: 0.87 } },
    audits: {
      "largest-contentful-paint": { numericValue: 2345.6 },
      "cumulative-layout-shift": { numericValue: 0.05678 },
      "total-blocking-time": { numericValue: 180.2 },
      "server-response-time": { numericValue: 412.9 },
    },
  },
  loadingExperience: {
    metrics: {
      INTERACTION_TO_NEXT_PAINT: { percentile: 176.4 },
    },
  },
};

describe("parsePsiResponse", () => {
  it("достаёт оценку Lighthouse, лабораторные метрики и полевой INP", () => {
    expect(parsePsiResponse(sampleResponse)).toEqual({
      performanceScore: 87,
      lcpMs: 2346,
      cls: 0.057,
      inpMs: 176,
      tbtMs: 180,
      ttfbMs: 413,
    });
  });

  it("без полевых данных CrUX возвращает inpMs = null и не падает без TBT/TTFB", () => {
    const minimal = {
      lighthouseResult: {
        categories: { performance: { score: 0.5 } },
        audits: {
          "largest-contentful-paint": { numericValue: 5000 },
          "cumulative-layout-shift": { numericValue: 0.3 },
        },
      },
    };
    expect(parsePsiResponse(minimal)).toEqual({
      performanceScore: 50,
      lcpMs: 5000,
      cls: 0.3,
      inpMs: null,
      tbtMs: 0,
      ttfbMs: 0,
    });
    // Полевой INP берётся из CrUX, когда он есть в ответе.
    expect(parsePsiResponse(sampleResponse).inpMs).toBe(176);
  });

  it("ограничивает экстремальные значения и округляет CLS до тысячных", () => {
    const extreme = {
      lighthouseResult: {
        categories: { performance: { score: 1.4 } },
        audits: {
          "largest-contentful-paint": { numericValue: -10 },
          "cumulative-layout-shift": { numericValue: 0.12349 },
        },
      },
    };
    expect(parsePsiResponse(extreme)).toMatchObject({
      performanceScore: 100,
      lcpMs: 0,
      cls: 0.123,
    });
  });

  it("кидает PsiError invalid_response на неполном ответе", () => {
    expect(() => parsePsiResponse({})).toThrow(PsiError);
    expect(() => parsePsiResponse({ lighthouseResult: { categories: {} } })).toThrow(/без оценки/);
    expect(() => parsePsiResponse(null)).toThrow(PsiError);
  });
});

describe("buildPsiUrl", () => {
  it("кодирует URL и стратегию, добавляет ключ только когда он задан", () => {
    const withoutKey = buildPsiUrl("https://example.com/a?b=1");
    expect(withoutKey).toContain("url=https%3A%2F%2Fexample.com%2Fa%3Fb%3D1");
    expect(withoutKey).toContain("strategy=mobile");
    expect(withoutKey).not.toContain("key=");
    expect(buildPsiUrl("https://example.com", { apiKey: "SECRET" })).toContain("key=SECRET");
  });
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("fetchPageSpeed", () => {
  it("возвращает разобранные метрики при успешном ответе", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, sampleResponse)) as unknown as typeof fetch;
    const metrics = await fetchPageSpeed("https://example.com", { apiKey: "k", fetchImpl });
    expect(metrics.performanceScore).toBe(87);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toContain("key=k");
    expect(init.method).toBe("GET");
  });

  it("на 429 кидает PsiError с кодом quota и понятным текстом про ключ", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(429, { error: { message: "quota exceeded" } })) as unknown as typeof fetch;
    await expect(fetchPageSpeed("https://example.com", { fetchImpl })).rejects.toMatchObject({
      name: "PsiError",
      code: "quota",
    });
    await expect(fetchPageSpeed("https://example.com", { fetchImpl })).rejects.toThrow(/PAGESPEED_API_KEY/);
  });

  it("на 400/404 кидает bad_url, на 500 — upstream", async () => {
    const badFetch = vi.fn(async () => jsonResponse(400, {})) as unknown as typeof fetch;
    await expect(fetchPageSpeed("https://example.com", { fetchImpl: badFetch })).rejects.toMatchObject({ code: "bad_url" });
    const upstreamFetch = vi.fn(async () => jsonResponse(503, {})) as unknown as typeof fetch;
    await expect(fetchPageSpeed("https://example.com", { fetchImpl: upstreamFetch })).rejects.toMatchObject({
      code: "upstream",
    });
  });

  it("на некорректный JSON и сетевой сбой кидает invalid_response / network", async () => {
    const badJson = vi.fn(async () => new Response("<html>oops</html>", { status: 200 })) as unknown as typeof fetch;
    await expect(fetchPageSpeed("https://example.com", { fetchImpl: badJson })).rejects.toMatchObject({
      code: "invalid_response",
    });
    const networkFail = vi.fn(async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    await expect(fetchPageSpeed("https://example.com", { fetchImpl: networkFail })).rejects.toMatchObject({
      code: "network",
    });
  });

  it("на таймаут кидает PsiError с кодом timeout", async () => {
    const hangingFetch = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const error = new Error("aborted");
            error.name = "AbortError";
            reject(error);
          });
        }),
    ) as unknown as typeof fetch;
    await expect(fetchPageSpeed("https://example.com", { fetchImpl: hangingFetch, timeoutMs: 10 })).rejects.toMatchObject({
      code: "timeout",
    });
  });
});
