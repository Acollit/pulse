"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  BellRing,
  CheckCircle2,
  ExternalLink,
  Link2,
  LoaderCircle,
  Send,
  TriangleAlert,
  Unlink,
} from "lucide-react";
import { useForm } from "react-hook-form";

import {
  createTelegramLinkAction,
  disconnectTelegramAction,
  sendTestAlertAction,
  updateProfileAction,
} from "@/actions/settings";
import { profileSchema, type ProfileInput } from "@/lib/validation";

interface Feedback {
  kind: "ok" | "error";
  text: string;
}

function FeedbackLine({ feedback }: { feedback: Feedback | null }) {
  if (!feedback) return null;
  return (
    <p
      role={feedback.kind === "error" ? "alert" : "status"}
      className={`mt-3 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
        feedback.kind === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"
      }`}
    >
      {feedback.kind === "error" ? (
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      )}
      {feedback.text}
    </p>
  );
}

/* ------------------------------- Profile form ------------------------------ */

export function ProfileForm({ initialName, email }: { initialName: string; email: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: initialName },
  });

  const onSubmit = handleSubmit((values) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await updateProfileAction(values);
        if (result.ok) {
          setFeedback({ kind: "ok", text: result.message });
          router.refresh();
        } else {
          setFeedback({ kind: "error", text: result.error });
        }
      } catch {
        setFeedback({ kind: "error", text: "Не удалось сохранить имя. Попробуйте ещё раз." });
      }
    });
  });

  return (
    <form
      onSubmit={onSubmit}
      method="post"
      noValidate
      className="rounded-3xl border border-border bg-surface p-6 shadow-[0_24px_60px_-52px_rgba(8,23,40,0.6)]"
    >
      <h2 className="text-lg font-bold tracking-[-0.02em] text-foreground">Профиль</h2>
      <p className="mt-1 text-sm text-muted">Имя показывается в шапке кабинета и в подписи к алертам.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="profile-name" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Имя
          </label>
          <input
            id="profile-name"
            type="text"
            autoComplete="name"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "profile-name-error" : undefined}
            className="h-11 w-full rounded-xl border border-border bg-surface-muted px-3.5 text-sm text-foreground focus:border-primary/50 focus:bg-white focus:ring-2 focus:ring-primary/15 focus:outline-none aria-[invalid=true]:border-rose-400"
            {...register("name")}
          />
          {errors.name ? (
            <p id="profile-name-error" className="mt-1.5 text-xs font-medium text-rose-700">
              {errors.name.message}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor="profile-email" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Email
          </label>
          <input
            id="profile-email"
            type="email"
            value={email}
            readOnly
            disabled
            className="h-11 w-full cursor-not-allowed rounded-xl border border-border bg-slate-100 px-3.5 text-sm text-slate-500"
          />
          <p className="mt-1.5 text-xs text-slate-500">Email входа изменить нельзя — он идентифицирует аккаунт.</p>
        </div>
      </div>
      <FeedbackLine feedback={feedback} />
      <button
        type="submit"
        disabled={pending}
        className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60"
      >
        {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
        {pending ? "Сохраняем…" : "Сохранить имя"}
      </button>
    </form>
  );
}

/* ------------------------------ Telegram panel ----------------------------- */

interface TelegramPanelProps {
  isDemo: boolean;
  botConfigured: boolean;
  botUsername: string;
  connected: boolean;
  /** Маска chat id, чтобы не раскрывать его целиком. */
  chatMask: string | null;
}

interface LinkState {
  deepLink: string;
  botUsername: string;
  code: string;
}

export function TelegramPanel({
  isDemo,
  botConfigured,
  botUsername,
  connected,
  chatMask,
}: TelegramPanelProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"link" | "test" | "disconnect" | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [link, setLink] = useState<LinkState | null>(null);

  // После привязки чата в Telegram вебхук обновляет БД без участия браузера — периодически обновляем страницу,
  // пока ссылка ждёт подтверждения. Как только чат привязан, ссылка перестаёт показываться.
  const pendingLink = connected ? null : link;
  useEffect(() => {
    if (!pendingLink) return;
    const timer = window.setInterval(() => router.refresh(), 5000);
    return () => window.clearInterval(timer);
  }, [pendingLink, router]);

  const handleCreateLink = () => {
    setFeedback(null);
    setBusy("link");
    startTransition(async () => {
      try {
        const result = await createTelegramLinkAction();
        if (result.ok) {
          setLink({ deepLink: result.deepLink, botUsername: result.botUsername, code: result.code });
        } else {
          setFeedback({ kind: "error", text: result.error });
        }
      } catch {
        setFeedback({ kind: "error", text: "Не удалось создать ссылку подключения. Попробуйте ещё раз." });
      } finally {
        setBusy(null);
      }
    });
  };

  const handleTest = () => {
    setFeedback(null);
    setBusy("test");
    startTransition(async () => {
      try {
        const result = await sendTestAlertAction();
        if (result.ok) {
          setFeedback({ kind: "ok", text: result.message });
        } else {
          setFeedback({ kind: "error", text: result.error });
        }
        router.refresh();
      } catch {
        setFeedback({ kind: "error", text: "Не удалось отправить тестовое сообщение." });
      } finally {
        setBusy(null);
      }
    });
  };

  const handleDisconnect = () => {
    setFeedback(null);
    setLink(null);
    setBusy("disconnect");
    startTransition(async () => {
      try {
        const result = await disconnectTelegramAction();
        if (result.ok) {
          setFeedback({ kind: "ok", text: result.message });
        } else {
          setFeedback({ kind: "error", text: result.error });
        }
        router.refresh();
      } catch {
        setFeedback({ kind: "error", text: "Не удалось отключить Telegram." });
      } finally {
        setBusy(null);
      }
    });
  };

  const disabled = pending || isDemo;

  return (
    <section className="rounded-3xl border border-border bg-surface p-6 shadow-[0_24px_60px_-52px_rgba(8,23,40,0.6)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-foreground">
            <BellRing className="size-5 text-primary" aria-hidden="true" />
            Telegram-уведомления
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
            «Пульс» присылает одно сообщение, когда монитор переходит в статус «Недоступен», и одно — когда он
            восстанавливается. Повторные сбои внутри инцидента не спамят чат.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
            connected
              ? "bg-emerald-50 text-emerald-800 ring-emerald-600/20"
              : "bg-slate-100 text-slate-600 ring-slate-500/15"
          }`}
        >
          {connected ? "подключён" : "не подключён"}
        </span>
      </div>

      {isDemo ? (
        <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
          Демо-аккаунт только для чтения: Telegram нельзя подключить, чтобы демо-доступом нельзя было рассылать
          сообщения. Зарегистрируйте аккаунт — и привяжите чат за пару кликов.
        </p>
      ) : !botConfigured ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-surface-muted px-4 py-3.5 text-sm leading-relaxed text-slate-600">
          <p className="font-semibold text-foreground">Бот на сервере не настроен</p>
          <p className="mt-1">
            Чтобы включить уведомления, владелец инсталляции должен задать переменные окружения{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-slate-700 ring-1 ring-border ring-inset">
              TELEGRAM_BOT_TOKEN
            </code>
            ,{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-slate-700 ring-1 ring-border ring-inset">
              TELEGRAM_BOT_USERNAME
            </code>{" "}
            и{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-slate-700 ring-1 ring-border ring-inset">
              TELEGRAM_WEBHOOK_SECRET
            </code>
            , а затем зарегистрировать вебхук на{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-slate-700 ring-1 ring-border ring-inset">
              /api/telegram/webhook
            </code>
            . Порядок описан в README.
          </p>
        </div>
      ) : connected ? (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                Чат привязан
              </p>
              <p className="mt-0.5 text-xs text-emerald-800/80">
                Chat ID: <span className="font-mono">{chatMask ?? "••••"}</span> · бот @{botUsername}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleTest}
                disabled={disabled}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60"
              >
                {busy === "test" ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                {busy === "test" ? "Отправляем…" : "Отправить тестовое сообщение"}
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={disabled}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-slate-700 transition hover:border-rose-300 hover:text-rose-700 disabled:opacity-60"
              >
                {busy === "disconnect" ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Unlink className="size-4" aria-hidden="true" />
                )}
                Отключить
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <ol className="grid gap-2 text-sm text-slate-600 sm:grid-cols-3">
            {[
              "Нажмите «Подключить Telegram» — появится одноразовая ссылка на бота (действует 15 минут).",
              "Откройте ссылку и нажмите в Telegram «Start» — бот привяжет этот чат к аккаунту.",
              "Вернитесь сюда и отправьте тестовое сообщение, чтобы проверить доставку.",
            ].map((step, index) => (
              <li key={step} className="rounded-2xl bg-surface-muted p-3.5 text-xs leading-relaxed ring-1 ring-border ring-inset">
                <span className="mb-1 block font-mono text-[11px] font-bold text-primary">Шаг {index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={handleCreateLink}
            disabled={disabled}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60"
          >
            {busy === "link" ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Link2 className="size-4" aria-hidden="true" />
            )}
            {busy === "link" ? "Создаём ссылку…" : "Подключить Telegram"}
          </button>

          {pendingLink ? (
            <div className="rounded-2xl border border-primary/25 bg-primary-soft/60 p-4">
              <p className="text-sm font-semibold text-foreground">
                Ссылка для бота @{pendingLink.botUsername} готова
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Одноразовый код действует 15 минут. Откройте ссылку на устройстве, где установлен Telegram, и
                нажмите «Start». Эта страница сама обновится, когда чат привяжется.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a
                  href={pendingLink.deepLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white transition hover:bg-primary"
                >
                  Открыть бота в Telegram
                  <ExternalLink className="size-4" aria-hidden="true" />
                </a>
                <code className="max-w-full truncate rounded-lg bg-surface px-2.5 py-2 font-mono text-[11px] text-slate-600 ring-1 ring-border ring-inset">
                  {pendingLink.deepLink}
                </code>
              </div>
              <p className="mt-2 font-mono text-[11px] text-slate-500">Код: {pendingLink.code}</p>
            </div>
          ) : null}
        </div>
      )}

      <FeedbackLine feedback={feedback} />

      {!isDemo ? (
        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          Нужен свой бот? Создайте его через @BotFather и передайте токен владельцу инсталляции.{" "}
          <Link href="/app/settings#alert-log" className="font-semibold text-primary hover:text-primary-hover">
            Журнал доставок — ниже на этой странице.
          </Link>
        </p>
      ) : null}
    </section>
  );
}
