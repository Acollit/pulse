import { describe, expect, it } from "vitest";

import {
  allowPrivateTargets,
  isIpLiteral,
  isLocalHostname,
  isPrivateIp,
  normalizeMonitorUrl,
  validateMonitorUrl,
} from "@/lib/url";

describe("normalizeMonitorUrl", () => {
  it("добавляет https:// к адресу без схемы и убирает hash", () => {
    expect(normalizeMonitorUrl("example.com/path#section")).toEqual({
      ok: true,
      url: "https://example.com/path",
    });
  });

  it("сохраняет http:// и путь как есть", () => {
    expect(normalizeMonitorUrl(" http://example.com/health?q=1 ")).toEqual({
      ok: true,
      url: "http://example.com/health?q=1",
    });
  });

  it("отклоняет неподдерживаемые схемы", () => {
    const result = normalizeMonitorUrl("ftp://example.com/file");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("http");
  });

  it("отклоняет логин и пароль в URL", () => {
    const result = normalizeMonitorUrl("https://user:pass@example.com/");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("логин");
  });

  it("отклоняет пробелы, пустую строку и слишком длинный URL", () => {
    expect(normalizeMonitorUrl("")).toEqual({ ok: false, error: "Укажите URL сайта" });
    expect(normalizeMonitorUrl("https://example.com/a b").ok).toBe(false);
    expect(normalizeMonitorUrl(`https://example.com/${"a".repeat(2050)}`).ok).toBe(false);
  });

  it("отклоняет мусор вместо домена", () => {
    expect(normalizeMonitorUrl("https://").ok).toBe(false);
    expect(normalizeMonitorUrl("not a url").ok).toBe(false);
  });
});

describe("isPrivateIp", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.5",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.10",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "192.0.2.10",
    "198.18.0.1",
    "203.0.113.7",
  ])("считает %s приватным/служебным", (ip) => {
    expect(isPrivateIp(ip)).toBe(true);
  });

  it.each(["8.8.8.8", "1.1.1.1", "93.184.216.34", "172.32.0.1", "100.63.255.255"])(
    "считает %s публичным",
    (ip) => {
      expect(isPrivateIp(ip)).toBe(false);
    },
  );

  it.each([
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "fd12:3456:789a::1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "2001:db8::1",
    "ff02::1",
  ])("считает IPv6 %s приватным/служебным", (ip) => {
    expect(isPrivateIp(ip)).toBe(true);
  });

  it("считает публичный IPv6 и IPv4-mapped публичный адрес публичными", () => {
    expect(isPrivateIp("2606:4700:4700::1111")).toBe(false);
    expect(isPrivateIp("::ffff:8.8.8.8")).toBe(false);
    expect(isPrivateIp("2001:4860:4860::8888")).toBe(false);
  });

  it("считает некорректную строку приватной", () => {
    expect(isPrivateIp("999.1.1.1")).toBe(true);
    expect(isPrivateIp("")).toBe(true);
  });
});

describe("isLocalHostname / isIpLiteral", () => {
  it("распознаёт локальные имена и односоставные хосты", () => {
    expect(isLocalHostname("localhost")).toBe(true);
    expect(isLocalHostname("api.localhost")).toBe(true);
    expect(isLocalHostname("printer.local")).toBe(true);
    expect(isLocalHostname("metadata.google.internal")).toBe(true);
    expect(isLocalHostname("intranet")).toBe(true);
    expect(isLocalHostname("example.com")).toBe(false);
    expect(isLocalHostname("example.com.")).toBe(false);
  });

  it("различает IP-литералы и домены", () => {
    expect(isIpLiteral("127.0.0.1")).toBe(true);
    expect(isIpLiteral("[::1]")).toBe(true);
    expect(isIpLiteral("example.com")).toBe(false);
  });
});

describe("validateMonitorUrl", () => {
  const strict = { allowPrivate: false };

  it("запрещает localhost, приватные IP и .local в строгом режиме", () => {
    expect(validateMonitorUrl("http://localhost:3000", strict).ok).toBe(false);
    expect(validateMonitorUrl("http://127.0.0.1/", strict).ok).toBe(false);
    expect(validateMonitorUrl("http://[::1]/", strict).ok).toBe(false);
    expect(validateMonitorUrl("http://192.168.1.1/", strict).ok).toBe(false);
    expect(validateMonitorUrl("http://router.local/", strict).ok).toBe(false);
  });

  it("пропускает публичные домены и нормализует адрес", () => {
    expect(validateMonitorUrl("example.com/health", strict)).toEqual({
      ok: true,
      url: "https://example.com/health",
    });
  });

  it("разрешает приватные адреса только при явном allowPrivate", () => {
    expect(validateMonitorUrl("http://127.0.0.1:3000/api/health", { allowPrivate: true })).toEqual({
      ok: true,
      url: "http://127.0.0.1:3000/api/health",
    });
  });

  it("allowPrivateTargets читает только точное значение true", () => {
    expect(allowPrivateTargets({ ALLOW_PRIVATE_TARGETS: "true" } as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(allowPrivateTargets({ ALLOW_PRIVATE_TARGETS: "1" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(allowPrivateTargets({} as unknown as NodeJS.ProcessEnv)).toBe(false);
  });
});
