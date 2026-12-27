import { describe, expect, it } from "vitest";

import {
  loginSchema,
  monitorFormSchema,
  profileSchema,
  registerSchema,
} from "@/lib/validation";

const validMonitor = {
  name: "Основной сайт",
  url: "example.com",
  intervalMin: 15,
  timeoutMs: 10000,
  failureThreshold: 2,
  keyword: "",
  isActive: true,
  isPublic: false,
  perfEnabled: true,
};

describe("loginSchema", () => {
  it("нормализует email и отклоняет пустой пароль", () => {
    expect(loginSchema.parse({ email: "  User@Example.COM ", password: "secret" })).toEqual({
      email: "user@example.com",
      password: "secret",
    });
    expect(loginSchema.safeParse({ email: "user@example.com", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "not-an-email", password: "secret" }).success).toBe(false);
  });
});

describe("registerSchema", () => {
  const valid = {
    name: "Анна",
    email: "anna@example.com",
    password: "password1",
    confirmPassword: "password1",
  };

  it("принимает корректные данные", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("требует совпадения паролей", () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: "password2" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["confirmPassword"]);
      expect(result.error.issues[0]?.message).toBe("Пароли не совпадают");
    }
  });

  it("требует букву и цифру в пароле и имя от 2 символов", () => {
    expect(registerSchema.safeParse({ ...valid, password: "12345678", confirmPassword: "12345678" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: "abcdefgh", confirmPassword: "abcdefgh" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, name: "А" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: "short1", confirmPassword: "short1" }).success).toBe(false);
  });
});

describe("profileSchema", () => {
  it("обрезает пробелы и проверяет длину", () => {
    expect(profileSchema.parse({ name: "  Иван  " })).toEqual({ name: "Иван" });
    expect(profileSchema.safeParse({ name: " " }).success).toBe(false);
    expect(profileSchema.safeParse({ name: "а".repeat(61) }).success).toBe(false);
  });
});

describe("monitorFormSchema", () => {
  it("принимает корректную форму", () => {
    const result = monitorFormSchema.safeParse({
      ...validMonitor,
      name: "  Сайт  ",
      keyword: "  Оплата прошла  ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Сайт");
      expect(result.data.keyword).toBe("Оплата прошла");
    }
  });

  it("отклоняет неизвестный интервал, таймаут и порог", () => {
    expect(monitorFormSchema.safeParse({ ...validMonitor, intervalMin: 7 }).success).toBe(false);
    expect(monitorFormSchema.safeParse({ ...validMonitor, timeoutMs: 1000 }).success).toBe(false);
    expect(monitorFormSchema.safeParse({ ...validMonitor, failureThreshold: 6 }).success).toBe(false);
    expect(monitorFormSchema.safeParse({ ...validMonitor, failureThreshold: 1.5 }).success).toBe(false);
  });

  it("проверяет URL и ключевую фразу", () => {
    const badUrl = monitorFormSchema.safeParse({ ...validMonitor, url: "ftp://example.com" });
    expect(badUrl.success).toBe(false);
    if (!badUrl.success) expect(badUrl.error.issues[0]?.path).toEqual(["url"]);
    expect(monitorFormSchema.safeParse({ ...validMonitor, keyword: "x".repeat(121) }).success).toBe(false);
    expect(monitorFormSchema.safeParse({ ...validMonitor, name: "A" }).success).toBe(false);
    expect(monitorFormSchema.safeParse({ ...validMonitor, isPublic: "yes" }).success).toBe(false);
  });

  it("пропускает локальный URL на уровне формы: приватность проверяет сервер", () => {
    expect(monitorFormSchema.safeParse({ ...validMonitor, url: "http://localhost:3000" }).success).toBe(true);
  });
});
