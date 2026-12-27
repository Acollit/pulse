// @vitest-environment node
import { describe, expect, it } from "vitest";

import { safeEqual, verifyCronRequest } from "@/lib/cron-auth";

function request(headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/cron/check", { headers });
}

describe("safeEqual", () => {
  it("сравнивает строки и false при разной длине", () => {
    expect(safeEqual("secret", "secret")).toBe(true);
    expect(safeEqual("secret", "secreT")).toBe(false);
    expect(safeEqual("secret", "secret1")).toBe(false);
    expect(safeEqual("", "")).toBe(true);
  });
});

describe("verifyCronRequest", () => {
  const env = { CRON_SECRET: "top-secret", NODE_ENV: "production" } as NodeJS.ProcessEnv;

  it("принимает Authorization: Bearer и X-Cron-Secret", () => {
    expect(verifyCronRequest(request({ authorization: "Bearer top-secret" }), env)).toEqual({ ok: true, status: 200 });
    expect(verifyCronRequest(request({ authorization: "bearer top-secret" }), env)).toEqual({ ok: true, status: 200 });
    expect(verifyCronRequest(request({ "x-cron-secret": "top-secret" }), env)).toEqual({ ok: true, status: 200 });
  });

  it("отклоняет неверный или отсутствующий секрет с 401", () => {
    expect(verifyCronRequest(request({ authorization: "Bearer nope" }), env)).toEqual({
      ok: false,
      status: 401,
      error: "Unauthorized",
    });
    expect(verifyCronRequest(request(), env)).toEqual({ ok: false, status: 401, error: "Unauthorized" });
  });

  it("без CRON_SECRET в production закрывает маршрут с 503, а вне production пропускает", () => {
    const noSecretProd = { NODE_ENV: "production" } as NodeJS.ProcessEnv;
    expect(verifyCronRequest(request(), noSecretProd)).toEqual({
      ok: false,
      status: 503,
      error: "CRON_SECRET is not configured",
    });
    const noSecretDev = { NODE_ENV: "development" } as NodeJS.ProcessEnv;
    expect(verifyCronRequest(request(), noSecretDev)).toEqual({ ok: true, status: 200 });
  });
});
