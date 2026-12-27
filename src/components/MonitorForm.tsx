"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Gauge, LoaderCircle, Save, Search, ShieldCheck, TriangleAlert } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";

import { createMonitorAction, updateMonitorAction } from "@/actions/monitors";
import { useHydrated } from "@/lib/use-hydrated";
import {
  INTERVAL_OPTIONS,
  monitorFormSchema,
  THRESHOLD_OPTIONS,
  TIMEOUT_OPTIONS,
  type MonitorFormInput,
} from "@/lib/validation";

export interface MonitorFormProps {
  mode: "create" | "edit";
  monitorId?: string;
  defaultValues: MonitorFormInput;
}

const inputClass =
  "h-11 w-full rounded-xl border border-border bg-surface-muted px-3.5 text-sm text-foreground placeholder:text-slate-400 focus:border-primary/50 focus:bg-white focus:ring-2 focus:ring-primary/15 focus:outline-none aria-[invalid=true]:border-rose-400";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-xs font-medium text-rose-700">
      {message}
    </p>
  );
}

export function MonitorForm({ mode, monitorId, defaultValues }: MonitorFormProps) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<MonitorFormInput>({
    resolver: zodResolver(monitorFormSchema),
    defaultValues,
  });

  const isActive = useWatch({ control, name: "isActive" });
  const isPublic = useWatch({ control, name: "isPublic" });
  const perfEnabled = useWatch({ control, name: "perfEnabled" });
  const keyword = useWatch({ control, name: "keyword" });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      try {
        const result =
          mode === "create"
            ? await createMonitorAction(values)
            : await updateMonitorAction(monitorId ?? "", values);
        if (!result.ok) {
          setServerError(result.error);
          return;
        }
        const targetId = "id" in result ? result.id : (monitorId ?? "");
        router.push(`/app/monitors/${targetId}`);
        router.refresh();
      } catch {
        setServerError("Не удалось сохранить монитор. Проверьте соединение и попробуйте ещё раз.");
      }
    });
  });

  const submitLabel = mode === "create" ? "Создать монитор" : "Сохранить изменения";

  return (
    <form
      onSubmit={onSubmit}
      method="post"
      noValidate
      className="rounded-3xl border border-border bg-surface p-6 shadow-[0_24px_60px_-52px_rgba(8,23,40,0.6)] sm:p-8"
    >
      {serverError ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{serverError}</p>
        </div>
      ) : null}

      <div className="space-y-5">
        <div>
          <label htmlFor="monitor-name" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Название
          </label>
          <input
            id="monitor-name"
            type="text"
            placeholder="Например, Основной сайт или API оплаты"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "monitor-name-error" : "monitor-name-hint"}
            className={inputClass}
            {...register("name")}
          />
          <FieldError id="monitor-name-error" message={errors.name?.message} />
          {!errors.name ? (
            <p id="monitor-name-hint" className="mt-1.5 text-xs text-slate-500">
              От 2 до 60 символов. Из названия получится адрес публичной статус-страницы.
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="monitor-url" className="mb-1.5 block text-sm font-semibold text-slate-700">
            URL для проверки
          </label>
          <input
            id="monitor-url"
            type="url"
            inputMode="url"
            autoComplete="url"
            placeholder="https://example.com или example.com/health"
            aria-invalid={errors.url ? true : undefined}
            aria-describedby={errors.url ? "monitor-url-error" : "monitor-url-hint"}
            className={`${inputClass} font-mono`}
            {...register("url")}
          />
          <FieldError id="monitor-url-error" message={errors.url?.message} />
          {!errors.url ? (
            <p id="monitor-url-hint" className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Можно без https:// — схема добавится сама. Поддерживаются только http:// и https://. Адреса
              localhost, приватных сетей и служебных диапазонов запрещены.
            </p>
          ) : null}
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <label htmlFor="monitor-interval" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Интервал проверки
            </label>
            <select
              id="monitor-interval"
              aria-invalid={errors.intervalMin ? true : undefined}
              aria-describedby={errors.intervalMin ? "monitor-interval-error" : undefined}
              className={inputClass}
              {...register("intervalMin", { valueAsNumber: true })}
            >
              {INTERVAL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <FieldError id="monitor-interval-error" message={errors.intervalMin?.message} />
          </div>

          <div>
            <label htmlFor="monitor-timeout" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Таймаут запроса
            </label>
            <select
              id="monitor-timeout"
              aria-invalid={errors.timeoutMs ? true : undefined}
              aria-describedby={errors.timeoutMs ? "monitor-timeout-error" : undefined}
              className={inputClass}
              {...register("timeoutMs", { valueAsNumber: true })}
            >
              {TIMEOUT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <FieldError id="monitor-timeout-error" message={errors.timeoutMs?.message} />
          </div>

          <div>
            <label htmlFor="monitor-threshold" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Порог сбоев подряд
            </label>
            <select
              id="monitor-threshold"
              aria-invalid={errors.failureThreshold ? true : undefined}
              aria-describedby={errors.failureThreshold ? "monitor-threshold-error" : "monitor-threshold-hint"}
              className={inputClass}
              {...register("failureThreshold", { valueAsNumber: true })}
            >
              {THRESHOLD_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value} {value === 1 ? "сбой" : "сбоя"}
                </option>
              ))}
            </select>
            <FieldError id="monitor-threshold-error" message={errors.failureThreshold?.message} />
            {!errors.failureThreshold ? (
              <p id="monitor-threshold-hint" className="mt-1.5 text-xs text-slate-500">
                Инцидент и алерт — после стольких неудач подряд.
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="monitor-keyword" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Ключевая фраза в ответе <span className="font-normal text-slate-400">(необязательно)</span>
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="monitor-keyword"
              type="text"
              placeholder="Например, «Оплата прошла» или health-check"
              aria-invalid={errors.keyword ? true : undefined}
              aria-describedby={errors.keyword ? "monitor-keyword-error" : "monitor-keyword-hint"}
              className={`${inputClass} pr-16 pl-10`}
              {...register("keyword")}
            />
            <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 font-mono text-[11px] text-slate-400">
              {keyword.trim().length}/120
            </span>
          </div>
          <FieldError id="monitor-keyword-error" message={errors.keyword?.message} />
          {!errors.keyword ? (
            <p id="monitor-keyword-hint" className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Если фразы нет в первых 512 КБ ответа, проверка считается сбойной. Поиск без учёта регистра.
            </p>
          ) : null}
        </div>

        <fieldset className="space-y-2.5 rounded-2xl border border-border bg-surface-muted p-4">
          <legend className="px-1 text-sm font-semibold text-slate-700">Поведение монитора</legend>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-surface p-3 ring-1 ring-border transition has-[:checked]:ring-primary/40">
            <input type="checkbox" className="mt-0.5 size-4 accent-[#0b7a5c]" {...register("isActive")} />
            <span>
              <span className="block text-sm font-semibold text-foreground">Мониторинг активен</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                Снимите галочку, чтобы поставить проверки на паузу. История и инциденты сохранятся.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-surface p-3 ring-1 ring-border transition has-[:checked]:ring-primary/40">
            <input type="checkbox" className="mt-0.5 size-4 accent-[#0b7a5c]" {...register("isPublic")} />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                Публичная статус-страница
                <span className="rounded-full bg-primary-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-primary uppercase">
                  {isPublic ? "/status" : "скрыта"}
                </span>
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                Монитор появится в каталоге /status и получит страницу /status/&lt;slug&gt;. Реальный URL сайта
                станет публичным.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-surface p-3 ring-1 ring-border transition has-[:checked]:ring-primary/40">
            <input type="checkbox" className="mt-0.5 size-4 accent-[#0b7a5c]" {...register("perfEnabled")} />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Gauge className="size-4 text-primary" aria-hidden="true" />
                Измерять Core Web Vitals
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600 uppercase">
                  {perfEnabled ? "включено" : "выключено"}
                </span>
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                Мобильный аудит PageSpeed Insights: LCP, CLS, INP, TBT, TTFB. Автоматические замеры раз в сутки
                работают, только когда на сервере задан PAGESPEED_API_KEY; ручной замер доступен всегда.
              </span>
            </span>
          </label>
        </fieldset>

        {!isActive ? (
          <p className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Монитор будет сохранён на паузе: плановые и ручные проверки не запустятся, пока вы не возобновите
            мониторинг.
          </p>
        ) : null}
      </div>

      <div className="mt-7 flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href={mode === "edit" && monitorId ? `/app/monitors/${monitorId}` : "/app"}
          className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-surface px-5 text-sm font-semibold text-slate-700 transition hover:border-primary/40 hover:text-primary"
        >
          Отмена
        </Link>
        <button
          type="submit"
          disabled={pending || !hydrated}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-70"
        >
          {pending ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              Сохраняем…
            </>
          ) : (
            <>
              <Save className="size-4" aria-hidden="true" />
              {submitLabel}
            </>
          )}
        </button>
      </div>

      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
        Сервер повторно проверяет URL, лимит мониторов и права владельца при каждом сохранении — клиентской
        валидации недостаточно для безопасности.
      </p>
    </form>
  );
}
