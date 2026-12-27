import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { BellRing, CheckCircle2, Clock3, History, TriangleAlert } from "lucide-react";

import { getDb } from "@/db";
import { users } from "@/db/schema";
import { ProfileForm, TelegramPanel } from "@/components/SettingsForms";
import { requireUser } from "@/lib/access";
import { formatMskDateTimeWithYear } from "@/lib/format";
import { getAlertDeliveries } from "@/lib/queries";
import { maskChatId, telegramConfig } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Настройки",
  description: "Профиль, подключение Telegram-бота и журнал доставок алертов.",
  robots: { index: false, follow: false },
};

const EVENT_LABELS: Record<string, string> = {
  down: "Монитор недоступен",
  up: "Монитор восстановлен",
  test: "Тестовое сообщение",
};

export default async function SettingsPage() {
  const sessionUser = await requireUser("/app/settings");
  const now = new Date();
  const db = getDb();
  const [row] = await db
    .select({
      name: users.name,
      email: users.email,
      isDemo: users.isDemo,
      telegramChatId: users.telegramChatId,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, sessionUser.id))
    .limit(1);
  const deliveries = await getAlertDeliveries(sessionUser.id, 20);
  const telegram = telegramConfig();
  const isDemo = Boolean(row?.isDemo ?? sessionUser.isDemo);
  const connected = Boolean(row?.telegramChatId);

  return (
    <div className="mx-auto max-w-4xl">
      <h2 className="text-2xl font-extrabold tracking-[-0.025em] text-foreground">Настройки</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">
        Профиль, уведомления в Telegram и журнал доставок. Секреты бота и cron хранятся только в переменных
        окружения сервера — в базе и в браузере их нет.
      </p>

      <div className="mt-6 space-y-6">
        {isDemo ? (
          <section className="rounded-3xl border border-border bg-surface p-6 shadow-[0_24px_60px_-52px_rgba(8,23,40,0.6)]">
            <h3 className="text-lg font-bold tracking-[-0.02em] text-foreground">Профиль</h3>
            <p className="mt-1 text-sm text-muted">Демо-аккаунт только для чтения — профиль изменить нельзя.</p>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold tracking-[0.08em] text-slate-500 uppercase">Имя</dt>
                <dd className="mt-1 text-sm font-semibold text-foreground">{row?.name ?? sessionUser.name}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-[0.08em] text-slate-500 uppercase">Email</dt>
                <dd className="mt-1 font-mono text-sm text-foreground">{row?.email ?? sessionUser.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-[0.08em] text-slate-500 uppercase">Демо с</dt>
                <dd className="mt-1 text-sm text-slate-600">
                  {row?.createdAt ? `${formatMskDateTimeWithYear(row.createdAt, now)} МСК` : "—"}
                </dd>
              </div>
            </dl>
          </section>
        ) : (
          <ProfileForm initialName={row?.name ?? sessionUser.name} email={row?.email ?? sessionUser.email} />
        )}

        <TelegramPanel
          isDemo={isDemo}
          botConfigured={telegram.configured}
          botUsername={telegram.username || "pulse_bot"}
          connected={connected}
          chatMask={row?.telegramChatId ? maskChatId(row.telegramChatId) : null}
        />

        <section id="alert-log" className="scroll-mt-24 rounded-3xl border border-border bg-surface p-6 shadow-[0_24px_60px_-52px_rgba(8,23,40,0.6)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] text-foreground">
                <History className="size-5 text-primary" aria-hidden="true" />
                Журнал доставок
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Последние 20 попыток отправки: алерты о падении и восстановлении, тестовые сообщения и ошибки
                доставки. Успешная проверка монитора не зависит от того, доставлено ли сообщение.
              </p>
            </div>
          </div>

          {deliveries.length === 0 ? (
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-dashed border-border bg-surface-muted px-4 py-5 text-sm text-muted">
              <BellRing className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden="true" />
              <span>
                Записей пока нет. Отправьте тестовое сообщение после подключения Telegram или дождитесь первого
                инцидента.
              </span>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-border">
              {deliveries.map((delivery) => {
                const sent = delivery.status === "sent";
                return (
                  <li key={delivery.id} className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${
                          sent ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {sent ? (
                          <CheckCircle2 className="size-4" aria-hidden="true" />
                        ) : (
                          <TriangleAlert className="size-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          {EVENT_LABELS[delivery.event] ?? delivery.event}
                          {delivery.monitorName ? (
                            <span className="font-normal text-slate-500"> · {delivery.monitorName}</span>
                          ) : (
                            <span className="font-normal text-slate-500"> · без монитора</span>
                          )}
                        </p>
                        <p className={`mt-0.5 text-xs break-words ${sent ? "text-slate-500" : "text-rose-700"}`}>
                          {sent ? (delivery.detail ?? "Доставлено в Telegram") : (delivery.detail ?? "Ошибка доставки")}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 pl-11 sm:flex-col sm:items-end sm:gap-1 sm:pl-0">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          sent
                            ? "bg-emerald-50 text-emerald-800 ring-emerald-600/20"
                            : "bg-rose-50 text-rose-800 ring-rose-600/20"
                        }`}
                      >
                        {sent ? "отправлено" : "ошибка"}
                      </span>
                      <span className="flex items-center gap-1 font-mono text-[11px] text-slate-500">
                        <Clock3 className="size-3" aria-hidden="true" />
                        {formatMskDateTimeWithYear(delivery.createdAt, now)} МСК
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
