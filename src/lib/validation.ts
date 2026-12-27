import { z } from "zod";

import { normalizeMonitorUrl } from "@/lib/url";

export const INTERVAL_OPTIONS = [
  { value: 5, label: "каждые 5 минут" },
  { value: 15, label: "каждые 15 минут" },
  { value: 30, label: "каждые 30 минут" },
  { value: 60, label: "каждый час" },
  { value: 360, label: "каждые 6 часов" },
  { value: 1440, label: "раз в сутки" },
] as const;

export const TIMEOUT_OPTIONS = [
  { value: 5000, label: "5 секунд" },
  { value: 10000, label: "10 секунд" },
  { value: 15000, label: "15 секунд" },
  { value: 20000, label: "20 секунд" },
] as const;

export const THRESHOLD_OPTIONS = [1, 2, 3, 4, 5] as const;

export const MAX_MONITORS_PER_USER = 10;

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Введите корректный email" }));

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, { error: "Введите пароль" }).max(72, { error: "Слишком длинный пароль" }),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, { error: "Имя должно быть не короче 2 символов" })
      .max(60, { error: "Имя должно быть не длиннее 60 символов" }),
    email: emailField,
    password: z
      .string()
      .min(8, { error: "Пароль должен быть не короче 8 символов" })
      .max(72, { error: "Пароль должен быть не длиннее 72 символов" })
      .regex(/[A-Za-zА-Яа-я]/, { error: "Пароль должен содержать хотя бы одну букву" })
      .regex(/\d/, { error: "Пароль должен содержать хотя бы одну цифру" }),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Пароли не совпадают",
    path: ["confirmPassword"],
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Имя должно быть не короче 2 символов" })
    .max(60, { error: "Имя должно быть не длиннее 60 символов" }),
});
export type ProfileInput = z.infer<typeof profileSchema>;

const intervalValues = INTERVAL_OPTIONS.map((option) => option.value) as [number, ...number[]];
const timeoutValues = TIMEOUT_OPTIONS.map((option) => option.value) as [number, ...number[]];
const thresholdValues = [...THRESHOLD_OPTIONS] as unknown as [number, ...number[]];

export const monitorFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Название должно быть не короче 2 символов" })
    .max(60, { error: "Название должно быть не длиннее 60 символов" }),
  url: z
    .string()
    .trim()
    .min(1, { error: "Укажите URL сайта" })
    .max(2048, { error: "URL слишком длинный" })
    .superRefine((value, ctx) => {
      const result = normalizeMonitorUrl(value);
      if (!result.ok) ctx.addIssue({ code: "custom", message: result.error });
    }),
  intervalMin: z
    .number({ error: "Выберите интервал" })
    .int()
    .refine((value) => intervalValues.includes(value), { error: "Недопустимый интервал проверки" }),
  timeoutMs: z
    .number({ error: "Выберите таймаут" })
    .int()
    .refine((value) => timeoutValues.includes(value), { error: "Недопустимый таймаут проверки" }),
  failureThreshold: z
    .number({ error: "Выберите порог" })
    .int()
    .refine((value) => thresholdValues.includes(value), { error: "Порог — от 1 до 5 проверок" }),
  keyword: z.string().trim().max(120, { error: "Ключевая фраза должна быть не длиннее 120 символов" }),
  isActive: z.boolean(),
  isPublic: z.boolean(),
  perfEnabled: z.boolean(),
});
export type MonitorFormInput = z.infer<typeof monitorFormSchema>;

export const demoResetSchema = z.object({}).optional();
