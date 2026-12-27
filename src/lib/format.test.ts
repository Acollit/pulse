import { describe, expect, it } from "vitest";

import {
  formatCls,
  formatDuration,
  formatInteger,
  formatMs,
  formatMskDate,
  formatMskDateTime,
  formatMskTime,
  formatPercent,
  formatRelative,
  formatScore,
  mskDateKey,
  mskDayStartUtc,
  pluralRu,
} from "@/lib/format";

describe("московское время", () => {
  const date = new Date("2026-03-01T22:05:00Z"); // 01:05 МСК 2 марта

  it("форматирует дату и время со сдвигом UTC+3", () => {
    expect(formatMskTime(date)).toBe("01:05");
    expect(formatMskDate(date)).toBe("2 мар.");
    expect(formatMskDate(date, { withYear: true })).toBe("2 мар. 2026");
    expect(formatMskDateTime(date)).toBe("2 мар., 01:05");
    expect(mskDateKey(date)).toBe("2026-03-02");
  });

  it("mskDayStartUtc возвращает полночь по Москве в UTC", () => {
    // Полночь 2 марта по Москве = 21:00 UTC 1 марта.
    expect(mskDayStartUtc(date).toISOString()).toBe("2026-03-01T21:00:00.000Z");
  });
});

describe("formatRelative", () => {
  const now = new Date("2026-03-01T12:00:00Z");

  it("описывает прошедшее и будущее время", () => {
    expect(formatRelative(new Date(now.getTime() - 4_000), now)).toBe("только что");
    expect(formatRelative(new Date(now.getTime() - 45_000), now)).toBe("45 секунд назад");
    expect(formatRelative(new Date(now.getTime() - 5 * 60_000), now)).toBe("5 минут назад");
    expect(formatRelative(new Date(now.getTime() - 2 * 3_600_000), now)).toBe("2 часа назад");
    expect(formatRelative(new Date(now.getTime() - 3 * 86_400_000), now)).toBe("3 дня назад");
    expect(formatRelative(new Date(now.getTime() + 10 * 60_000), now)).toBe("через 10 минут");
    expect(formatRelative(new Date(now.getTime() + 4 * 3_600_000), now)).toBe("через 4 часа");
  });
});

describe("formatDuration", () => {
  it.each([
    [45, "45 с"],
    [60, "1 мин"],
    [125, "2 мин"],
    [3600, "1 ч"],
    [3660, "1 ч 1 мин"],
    [86400, "1 дн"],
    [90000, "1 дн 1 ч"],
  ])("%i секунд → %s", (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe("числовые форматы", () => {
  it("formatMs переводит большие значения в секунды с запятой", () => {
    expect(formatMs(875)).toBe("875 мс");
    expect(formatMs(1500)).toBe("1,50 с");
    expect(formatMs(null)).toBe("—");
    expect(formatMs(Number.NaN)).toBe("—");
  });

  it("formatPercent, formatScore, formatCls, formatInteger", () => {
    expect(formatPercent(99.876)).toBe("99,9%");
    expect(formatPercent(100)).toBe("100%");
    expect(formatPercent(null)).toBe("—");
    expect(formatScore(94.6)).toBe("95/100");
    expect(formatScore(null)).toBe("—");
    expect(formatCls(0.125)).toBe("0,125");
    expect(formatInteger(1234567)).toBe("1\u00a0234\u00a0567");
  });

  it("pluralRu выбирает форму по русским правилам", () => {
    const forms: [string, string, string] = ["день", "дня", "дней"];
    expect([1, 2, 5, 11, 21, 22, 25, 111, 112].map((n) => pluralRu(n, forms))).toEqual([
      "день",
      "дня",
      "дней",
      "дней",
      "день",
      "дня",
      "дней",
      "дней",
      "дней",
    ]);
  });
});
