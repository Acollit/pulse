import { describe, expect, it } from "vitest";

import {
  computeNextCheckAt,
  computeNextPerfAt,
  decideTransition,
  isDue,
  manualCooldownRemainingMs,
  type TransitionInput,
} from "@/lib/check-state";

const base: TransitionInput = {
  previousStatus: "up",
  previousFailures: 0,
  threshold: 3,
  ok: true,
  hasOpenIncident: false,
};

describe("decideTransition", () => {
  it("успешная проверка поднимает статус до up и не шлёт алерт без инцидента", () => {
    expect(decideTransition({ ...base, previousStatus: "degraded", previousFailures: 2 })).toEqual({
      status: "up",
      consecutiveFailures: 0,
      openIncident: false,
      resolveIncident: false,
      alertEvent: null,
    });
  });

  it("успех при открытом инциденте закрывает его и даёт ровно один алерт about recovery", () => {
    expect(
      decideTransition({ ...base, previousStatus: "down", previousFailures: 5, hasOpenIncident: true }),
    ).toEqual({
      status: "up",
      consecutiveFailures: 0,
      openIncident: false,
      resolveIncident: true,
      alertEvent: "up",
    });
  });

  it("первый сбой при пороге 3 переводит up в degraded без инцидента", () => {
    const result = decideTransition({ ...base, ok: false });
    expect(result).toEqual({
      status: "degraded",
      consecutiveFailures: 1,
      openIncident: false,
      resolveIncident: false,
      alertEvent: null,
    });
  });

  it("pending + сбой ниже порога остаётся pending, но счётчик растёт", () => {
    const result = decideTransition({ ...base, previousStatus: "pending", ok: false, threshold: 2 });
    expect(result.status).toBe("pending");
    expect(result.consecutiveFailures).toBe(1);
    expect(result.alertEvent).toBeNull();
  });

  it("достижение порога открывает инцидент и отправляет алерт down", () => {
    const result = decideTransition({
      ...base,
      previousStatus: "degraded",
      previousFailures: 2,
      threshold: 3,
      ok: false,
    });
    expect(result).toEqual({
      status: "down",
      consecutiveFailures: 3,
      openIncident: true,
      resolveIncident: false,
      alertEvent: "down",
    });
  });

  it("порог 1 означает инцидент и алерт уже на первом сбое", () => {
    const result = decideTransition({ ...base, threshold: 1, ok: false });
    expect(result.status).toBe("down");
    expect(result.openIncident).toBe(true);
    expect(result.alertEvent).toBe("down");
  });

  it("повторные сбои при down не создают новый инцидент и не шлют повторный алерт", () => {
    const result = decideTransition({
      ...base,
      previousStatus: "down",
      previousFailures: 4,
      hasOpenIncident: true,
      ok: false,
    });
    expect(result).toEqual({
      status: "down",
      consecutiveFailures: 5,
      openIncident: false,
      resolveIncident: false,
      alertEvent: null,
    });
  });

  it("защищается от некорректного порога (0, NaN, дробь)", () => {
    expect(decideTransition({ ...base, threshold: 0, ok: false }).status).toBe("down");
    expect(decideTransition({ ...base, threshold: Number.NaN, ok: false }).status).toBe("down");
    expect(
      decideTransition({ ...base, previousFailures: 1, threshold: 2.9, ok: false }).status,
    ).toBe("down");
  });
});

describe("расписание и cooldown", () => {
  const now = new Date("2026-03-01T12:00:00Z");

  it("computeNextCheckAt прибавляет интервал и подставляет 15 минут для мусора", () => {
    expect(computeNextCheckAt(now, 5).toISOString()).toBe("2026-03-01T12:05:00.000Z");
    expect(computeNextCheckAt(now, 0).toISOString()).toBe("2026-03-01T12:15:00.000Z");
    expect(computeNextCheckAt(now, Number.NaN).toISOString()).toBe("2026-03-01T12:15:00.000Z");
  });

  it("computeNextPerfAt: успех — через сутки, ошибка — через час", () => {
    expect(computeNextPerfAt(now, true).toISOString()).toBe("2026-03-02T12:00:00.000Z");
    expect(computeNextPerfAt(now, false).toISOString()).toBe("2026-03-01T13:00:00.000Z");
  });

  it("isDue: null считается готовым к запуску, прошедшее время — тоже", () => {
    expect(isDue(null, now)).toBe(true);
    expect(isDue(undefined, now)).toBe(true);
    expect(isDue(new Date(now.getTime() - 1), now)).toBe(true);
    expect(isDue(now, now)).toBe(true);
    expect(isDue(new Date(now.getTime() + 1), now)).toBe(false);
  });

  it("manualCooldownRemainingMs возвращает остаток паузы или 0", () => {
    expect(manualCooldownRemainingMs({ lastCheckedAt: null, now, cooldownMs: 30_000 })).toBe(0);
    expect(
      manualCooldownRemainingMs({ lastCheckedAt: new Date(now.getTime() - 10_000), now, cooldownMs: 30_000 }),
    ).toBe(20_000);
    expect(
      manualCooldownRemainingMs({ lastCheckedAt: new Date(now.getTime() - 40_000), now, cooldownMs: 30_000 }),
    ).toBe(0);
    expect(
      manualCooldownRemainingMs({ lastCheckedAt: now, now, cooldownMs: 0 }),
    ).toBe(0);
  });
});
