import { describe, expect, it } from "vitest";

import { buildDemoSeed } from "@/lib/demo-seed";

const NOW = new Date("2026-03-01T12:00:00Z");

describe("buildDemoSeed", () => {
  it("создаёт три демо-монитора с ожидаемыми статусами и пометкой «Демо»", () => {
    const seed = buildDemoSeed(NOW);
    expect(seed.map((m) => m.slug)).toEqual(["demo-shop", "demo-blog", "demo-api"]);
    expect(seed.map((m) => m.name)).toEqual(["Демо-магазин", "Демо-блог", "Демо-API"]);
    expect(seed.map((m) => m.status)).toEqual(["up", "up", "down"]);
    expect(seed.every((m) => m.url.endsWith(".example/") || m.url.includes(".example/"))).toBe(true);
    expect(seed.every((m) => m.isPublic && m.isActive)).toBe(true);
  });

  it("детерминирован: два вызова с одним now дают одинаковые данные", () => {
    expect(JSON.stringify(buildDemoSeed(NOW))).toBe(JSON.stringify(buildDemoSeed(NOW)));
  });

  it("у Демо-API открытый инцидент, у остальных — закрытые", () => {
    const [shop, blog, api] = buildDemoSeed(NOW);
    expect(shop!.incidents).toHaveLength(1);
    expect(shop!.incidents[0]!.resolvedAt).toBeInstanceOf(Date);
    expect(blog!.incidents[0]!.resolvedAt).toBeInstanceOf(Date);
    expect(api!.incidents).toHaveLength(1);
    expect(api!.incidents[0]!.resolvedAt).toBeNull();
    expect(api!.consecutiveFailures).toBeGreaterThan(0);
    expect(api!.lastError).toContain("503");
  });

  it("история за 60 дней содержит сбои только внутри окна инцидента", () => {
    const [shop] = buildDemoSeed(NOW);
    const incident = shop!.incidents[0]!;
    expect(incident.startedAt.getTime()).toBeLessThan(NOW.getTime());
    expect(shop!.checks.length).toBeGreaterThan(90);
    const failures = shop!.checks.filter((check) => !check.ok);
    expect(failures.length).toBeGreaterThan(0);
    for (const failure of failures) {
      expect(failure.checkedAt.getTime()).toBeGreaterThanOrEqual(incident.startedAt.getTime());
      expect(failure.checkedAt.getTime()).toBeLessThan(incident.resolvedAt!.getTime());
    }
    // Последняя проверка успешна, поэтому магазин снова работает.
    expect(shop!.checks[shop!.checks.length - 1]!.ok).toBe(true);
  });

  it("Core Web Vitals есть у магазина и блога, у API замеры отключены", () => {
    const [shop, blog, api] = buildDemoSeed(NOW);
    expect(shop!.perfEnabled).toBe(true);
    expect(blog!.perfEnabled).toBe(true);
    expect(api!.perfEnabled).toBe(false);
    expect(shop!.perf.at(-1)).toMatchObject({ performanceScore: 96 });
    expect(blog!.perf.at(-1)).toMatchObject({ performanceScore: 78, lcpMs: 3100, cls: 0.12 });
    expect(api!.perf).toHaveLength(0);
    const shopRatings = shop!.perf.map((entry) => entry.lcpMs);
    // LCP улучшается к сегодняшнему дню.
    expect(shopRatings[0]).toBeGreaterThan(shopRatings[shopRatings.length - 1]!);
  });

  it("все проверки не старше 60 дней и не из будущего относительно now", () => {
    const seed = buildDemoSeed(NOW);
    const min = NOW.getTime() - 60 * 24 * 60 * 60 * 1000;
    for (const monitor of seed) {
      for (const check of monitor.checks) {
        expect(check.checkedAt.getTime()).toBeGreaterThanOrEqual(min);
        expect(check.checkedAt.getTime()).toBeLessThanOrEqual(NOW.getTime());
      }
      expect(monitor.nextCheckAt.getTime()).toBeGreaterThan(NOW.getTime());
    }
  });
});
