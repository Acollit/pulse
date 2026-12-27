import { describe, expect, it } from "vitest";

import {
  averageResponseMs,
  buildUptimeDays,
  computeUptime,
  displayStatus,
  overallCwvRating,
  rateCls,
  rateInp,
  rateLcp,
  uptimeDayState,
  uptimeOverDays,
  type DailyStat,
} from "@/lib/metrics";

describe("status helpers", () => {
  it("displayStatus подменяет статус на paused для выключенного монитора", () => {
    expect(displayStatus("up", true)).toBe("up");
    expect(displayStatus("down", false)).toBe("paused");
    expect(displayStatus("pending", false)).toBe("paused");
  });
});

describe("Core Web Vitals thresholds", () => {
  it("LCP: 2,5 с и 4 с — границы good / needs-improvement / poor", () => {
    expect(rateLcp(2500)).toBe("good");
    expect(rateLcp(2501)).toBe("needs-improvement");
    expect(rateLcp(4000)).toBe("needs-improvement");
    expect(rateLcp(4001)).toBe("poor");
    expect(rateLcp(null)).toBe("unknown");
    expect(rateLcp(-1)).toBe("unknown");
  });

  it("INP: 200 мс и 500 мс — границы", () => {
    expect(rateInp(200)).toBe("good");
    expect(rateInp(201)).toBe("needs-improvement");
    expect(rateInp(500)).toBe("needs-improvement");
    expect(rateInp(501)).toBe("poor");
    expect(rateInp(undefined)).toBe("unknown");
  });

  it("CLS: 0,1 и 0,25 — границы", () => {
    expect(rateCls(0.1)).toBe("good");
    expect(rateCls(0.101)).toBe("needs-improvement");
    expect(rateCls(0.25)).toBe("needs-improvement");
    expect(rateCls(0.251)).toBe("poor");
    expect(rateCls(Number.NaN)).toBe("unknown");
  });

  it("overallCwvRating берёт худшую из известных метрик и игнорирует неизвестные", () => {
    expect(overallCwvRating(null)).toBe("unknown");
    expect(overallCwvRating({})).toBe("unknown");
    expect(overallCwvRating({ lcpMs: 1800, cls: 0.05, inpMs: 100 })).toBe("good");
    expect(overallCwvRating({ lcpMs: 3000, cls: 0.05, inpMs: 100 })).toBe("needs-improvement");
    expect(overallCwvRating({ lcpMs: 1800, cls: 0.3, inpMs: 100 })).toBe("poor");
    // INP из поля часто отсутствует: решение принимается по LCP и CLS.
    expect(overallCwvRating({ lcpMs: 2000, cls: 0.04, inpMs: null })).toBe("good");
  });
});

describe("uptime calculations", () => {
  it("computeUptime и averageResponseMs учитывают только успешные отклики", () => {
    const checks = [
      { ok: true, responseMs: 100 },
      { ok: true, responseMs: 300 },
      { ok: false, responseMs: 50 },
      { ok: false, responseMs: null },
    ];
    expect(computeUptime(checks)).toEqual({ total: 4, up: 2, percent: 50 });
    expect(averageResponseMs(checks)).toBe(200);
    expect(computeUptime([])).toEqual({ total: 0, up: 0, percent: null });
    expect(averageResponseMs([{ ok: false, responseMs: 10 }])).toBeNull();
  });

  it("uptimeDayState различает up / partial (≥95%) / down / none", () => {
    expect(uptimeDayState(3, 3)).toBe("up");
    expect(uptimeDayState(19, 20)).toBe("partial");
    expect(uptimeDayState(18, 20)).toBe("down");
    expect(uptimeDayState(0, 0)).toBe("none");
  });

  it("buildUptimeDays строит непрерывную ленту по дням Москвы", () => {
    // 23:30 UTC 10 января = 02:30 МСК 11 января.
    const now = new Date("2026-01-10T23:30:00Z");
    const stats: DailyStat[] = [
      { day: "2026-01-09", total: 10, up: 10, avgMs: 120 },
      { day: "2026-01-11", total: 20, up: 19, avgMs: 200 },
    ];
    const days = buildUptimeDays(stats, 3, now);
    expect(days.map((day) => day.day)).toEqual(["2026-01-09", "2026-01-10", "2026-01-11"]);
    expect(days[0]).toMatchObject({ state: "up", percent: 100, label: "9.01", total: 10 });
    expect(days[1]).toMatchObject({ state: "none", percent: null, total: 0 });
    // 19 из 20 = 95% — порог «частичного» дня; ниже 95% день считается сбойным.
    expect(days[2]).toMatchObject({ state: "partial", percent: 95, label: "11.01", avgMs: 200 });
    expect(uptimeDayState(18, 20)).toBe("down");
  });

  it("uptimeOverDays суммирует только дни внутри окна", () => {
    const now = new Date("2026-01-10T12:00:00Z");
    const daily: DailyStat[] = [
      { day: "2025-12-20", total: 10, up: 0 }, // вне окна 7 дней
      { day: "2026-01-08", total: 10, up: 9 },
      { day: "2026-01-10", total: 10, up: 10 },
    ];
    expect(uptimeOverDays(daily, 7, now)).toEqual({ total: 20, up: 19, percent: 95 });
    expect(uptimeOverDays([], 7, now)).toEqual({ total: 0, up: 0, percent: null });
  });
});
