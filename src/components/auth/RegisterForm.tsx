"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, LockKeyhole, Mail, TriangleAlert, UserPlus, UserRound } from "lucide-react";
import { useForm } from "react-hook-form";

import { registerAction } from "@/actions/auth";
import { useHydrated } from "@/lib/use-hydrated";
import { registerSchema, type RegisterInput } from "@/lib/validation";

interface RegisterFormProps {
  next: string;
}

export function RegisterForm({ next }: RegisterFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // До гидратации кнопка неактивна, чтобы отправка не ушла нативным GET-запросом с паролем в URL.
  const hydrated = useHydrated();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      try {
        const result = await registerAction({ ...values, next });
        if (result?.error) setServerError(result.error);
      } catch {
        setServerError("Не удалось выполнить запрос. Проверьте соединение и попробуйте ещё раз.");
      }
    });
  });

  const loginHref = next && next !== "/app" ? `/login?next=${encodeURIComponent(next)}` : "/login";
  const inputClass =
    "h-11 w-full rounded-xl border border-border bg-surface-muted pr-3 pl-10 text-sm text-foreground placeholder:text-slate-400 focus:border-primary/50 focus:bg-white focus:ring-2 focus:ring-primary/15 focus:outline-none aria-[invalid=true]:border-rose-400";

  return (
    <div className="rounded-3xl border border-border bg-surface p-6 shadow-[0_28px_60px_-48px_rgba(8,23,40,0.55)] sm:p-8">
      <p className="font-mono text-xs font-semibold tracking-[0.18em] text-primary uppercase">Регистрация</p>
      <h1 className="mt-2.5 text-2xl font-bold tracking-[-0.025em] text-foreground sm:text-3xl">
        Создать аккаунт
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Аккаунт нужен, чтобы хранить мониторы, историю проверок, инциденты и настройки Telegram-алертов.
      </p>

      <form onSubmit={onSubmit} method="post" noValidate className="mt-6 space-y-4">
        {serverError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{serverError}</p>
          </div>
        ) : null}

        <div>
          <label htmlFor="register-name" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Имя
          </label>
          <div className="relative">
            <UserRound
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              placeholder="Как к вам обращаться"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "register-name-error" : undefined}
              className={inputClass}
              {...register("name")}
            />
          </div>
          {errors.name ? (
            <p id="register-name-error" className="mt-1.5 text-xs font-medium text-rose-700">
              {errors.name.message}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="register-email" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Email
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? "register-email-error" : undefined}
              className={inputClass}
              {...register("email")}
            />
          </div>
          {errors.email ? (
            <p id="register-email-error" className="mt-1.5 text-xs font-medium text-rose-700">
              {errors.email.message}
            </p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="register-password" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Пароль
            </label>
            <div className="relative">
              <LockKeyhole
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                placeholder="Минимум 8 символов"
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={
                  errors.password ? "register-password-error" : "register-password-hint"
                }
                className={inputClass}
                {...register("password")}
              />
            </div>
            {errors.password ? (
              <p id="register-password-error" className="mt-1.5 text-xs font-medium text-rose-700">
                {errors.password.message}
              </p>
            ) : (
              <p id="register-password-hint" className="mt-1.5 text-xs text-slate-500">
                8+ символов, хотя бы одна буква и цифра
              </p>
            )}
          </div>

          <div>
            <label htmlFor="register-confirm" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Повторите пароль
            </label>
            <div className="relative">
              <LockKeyhole
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="register-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="Ещё раз"
                aria-invalid={errors.confirmPassword ? true : undefined}
                aria-describedby={errors.confirmPassword ? "register-confirm-error" : undefined}
                className={inputClass}
                {...register("confirmPassword")}
              />
            </div>
            {errors.confirmPassword ? (
              <p id="register-confirm-error" className="mt-1.5 text-xs font-medium text-rose-700">
                {errors.confirmPassword.message}
              </p>
            ) : null}
          </div>
        </div>

        <button
          type="submit"
          disabled={pending || !hydrated}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-70"
        >
          {pending ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              Создаём аккаунт…
            </>
          ) : (
            <>
              <UserPlus className="size-4" aria-hidden="true" />
              Создать аккаунт
            </>
          )}
        </button>
        <p className="text-center text-xs leading-relaxed text-slate-500">
          «Пульс» — учебный pet-проект. Данные аккаунта используются только для работы личного кабинета и
          мониторинга.
        </p>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        Уже есть аккаунт?{" "}
        <Link href={loginHref} className="font-semibold text-primary hover:text-primary-hover">
          Войти
        </Link>
      </p>
    </div>
  );
}
