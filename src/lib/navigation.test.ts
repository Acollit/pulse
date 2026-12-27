import { describe, expect, it } from "vitest";

import { isActivePath, isUuid, safeNextPath, slugify } from "@/lib/navigation";

describe("safeNextPath", () => {
  it("пропускает только относительные пути внутри сайта", () => {
    expect(safeNextPath("/app/incidents")).toBe("/app/incidents");
    expect(safeNextPath("  /app/settings  ")).toBe("/app/settings");
    expect(safeNextPath("/app/monitors/abc/edit")).toBe("/app/monitors/abc/edit");
  });

  it("подменяет внешние URL, protocol-relative и обратные слэши на fallback", () => {
    expect(safeNextPath("https://evil.example/phish")).toBe("/app");
    expect(safeNextPath("//evil.example")).toBe("/app");
    expect(safeNextPath("/\\evil.example")).toBe("/app");
    expect(safeNextPath("javascript:alert(1)")).toBe("/app");
    expect(safeNextPath("/app\nLocation: https://evil.example")).toBe("/app");
    expect(safeNextPath(undefined)).toBe("/app");
    expect(safeNextPath(42)).toBe("/app");
    expect(safeNextPath("", "/status")).toBe("/status");
  });
});

describe("isActivePath", () => {
  it("подсвечивает раздел и его вложенные страницы, но не похожие префиксы", () => {
    expect(isActivePath("/app", "/app")).toBe(true);
    expect(isActivePath("/app/monitors/123", "/app")).toBe(true);
    expect(isActivePath("/application", "/app")).toBe(false);
    expect(isActivePath("/status/demo-shop", "/status")).toBe(true);
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/status", "/")).toBe(false);
  });
});

describe("slugify", () => {
  it("транслитерирует кириллицу и делает url-safe slug", () => {
    expect(slugify("Демо-магазин")).toBe("demo-magazin");
    expect(slugify("  Мой сайт — Ёлка и Щука!  ")).toBe("moy-sayt-elka-i-schuka");
    expect(slugify("E2E Health 1735")).toBe("e2e-health-1735");
    expect(slugify("!!!")).toBe("");
  });

  it("ограничивает длину и не оставляет дефис в конце", () => {
    const slug = slugify("a".repeat(60));
    expect(slug).toHaveLength(48);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("isUuid", () => {
  it("принимает UUID v1–v8 и отклоняет мусор", () => {
    expect(isUuid("3f1c2a4e-9b7d-4c1a-8f2e-1a2b3c4d5e6f")).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("")).toBe(false);
    expect(isUuid("../../etc/passwd")).toBe(false);
  });
});
