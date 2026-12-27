"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Activity, LoaderCircle, LockKeyhole, LogIn, Mail, TriangleAlert } from "lucide-react";
import { useForm } from "react-hook-form";

import { demoLoginAction, loginAction } from "@/actions/auth";
import { PendingButton } from "@/components/PendingButton";
import { useHydrated } from "@/lib/use-hydrated";
import { loginSchema, type LoginInput } from "@/lib/validation";

interface LoginFormProps {
  next: string;
  demoFailed?: boolean;
}

export function LoginForm({ next, demoFailed = false }: LoginFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // До гидратации кнопка неактивна, чтобы отправка не ушла нативным GET-запросом с паролем в URL.
  const hydrated = useHydrated();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      try {
        const result = await loginAction({ ...values, next });
        if (result?.error) setServerError(result.error);
      } catch {
        // Редирект после успешного входа обрабатывается Next.js; сюда попадают только сетевые сбои.
        setServerError("Не удалось выполнить запрос. Проверьте соединение и попробуйте ещё раз.");
      }
    });
  });

  const registerHref = next && next !== "/app" ? `/register?next=${encodeURIComponent(next)}` : "/register";
  const inputClass =
    "h-11 w-full rounded-xl border border-border bg-surface-muted pr-3 pl-10 text-sm text-foreground placeholder:text-slate-400 focus:border-primary/50 focus:bg-white focus:ring-2 focus:ring-primary/15 focus:outline-none aria-[invalid=true]:border-rose-400";

  return (
    <div className="rounded-3xl border border-border bg-surface p-6 shadow-[0_28px_60px_-48px_rgba(8,23,40,0.55)] sm:p-8">
      <p className="font-mono text-xs font-semibold tracking-[0.18em] text-primary uppercase">Вход</p>
      <h1 className="mt-2.5 text-2xl font-bold tracking-[-0.025em] text-foreground sm:text-3xl">
        Войти в аккаунт
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Продолжите следить за доступностью сайтов, историей инцидентов и Core Web Vitals.
      </p>

      {demoFailed ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>Демо-аккаунт временно недоступен. Попробуйте войти позже или создайте свой аккаунт.</p>
        </div>
      ) : null}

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
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Email
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? "login-email-error" : undefined}
              className={inputClass}
              {...register("email")}
            />
          </div>
          {errors.email ? (
            <p id="login-email-error" className="mt-1.5 text-xs font-medium text-rose-700">
              {errors.email.message}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Пароль
          </label>
          <div className="relative">
            <LockKeyhole
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Ваш пароль"
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? "login-password-error" : undefined}
              className={inputClass}
              {...register("password")}
            />
          </div>
          {errors.password ? (
            <p id="login-password-error" className="mt-1.5 text-xs font-medium text-rose-700">
              {errors.password.message}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={pending || !hydrated}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-70"
        >
          {pending ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              Входим…
            </>
          ) : (
            <>
              <LogIn className="size-4" aria-hidden="true" />
              Войти
            </>
          )}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        Нет аккаунта?{" "}
        <Link href={registerHref} className="font-semibold text-primary hover:text-primary-hover">
          Зарегистрироваться
        </Link>
      </p>

      <div className="mt-6 border-t border-border pt-5">
        <p className="text-xs font-semibold tracking-[0.12em] text-slate-500 uppercase">
          Хотите сначала посмотреть?
        </p>
        <form action={demoLoginAction} className="mt-3">
          <PendingButton
            pendingLabel="Входим в демо…"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface-muted px-5 text-sm font-semibold text-slate-800 transition hover:border-primary/40 hover:bg-primary-soft hover:text-primary disabled:opacity-70"
          >
            <Activity className="size-4" aria-hidden="true" />
            Войти в демо-аккаунт
          </PendingButton>
        </form>
        <p className="mt-2 text-center text-xs text-slate-500">
          Демо-аккаунт только для просмотра: три монитора с историей, инцидентами и замерами CWV.
        </p>
      </div>
    </div>
  );
}
