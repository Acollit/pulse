import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { MonitorForm } from "@/components/MonitorForm";
import { requireUser } from "@/lib/access";
import { MAX_MONITORS_PER_USER, type MonitorFormInput } from "@/lib/validation";
import { listMonitorsForUser } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Новый монитор",
  robots: { index: false, follow: false },
};

const DEFAULT_VALUES: MonitorFormInput = {
  name: "",
  url: "",
  intervalMin: 15,
  timeoutMs: 10000,
  failureThreshold: 2,
  keyword: "",
  isActive: true,
  isPublic: false,
  perfEnabled: true,
};

export default async function NewMonitorPage() {
  const user = await requireUser("/app/monitors/new");
  if (user.isDemo) redirect("/app");
  const monitors = await listMonitorsForUser(user.id);
  const limitReached = monitors.length >= MAX_MONITORS_PER_USER;

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/app"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        К мониторам
      </Link>
      <p className="mt-5 font-mono text-xs font-semibold tracking-[0.18em] text-primary uppercase">Новый монитор</p>
      <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.025em] text-foreground sm:text-3xl">
        Что будем наблюдать?
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Укажите адрес и ритм проверок. Монитор начнёт работать сразу после создания: первая плановая проверка
        выполнится при ближайшем запуске cron, а ручная — по кнопке на странице монитора.
      </p>

      {limitReached ? (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-relaxed text-amber-900">
          Достигнут лимит — {MAX_MONITORS_PER_USER} мониторов на аккаунт. Удалите неактуальный монитор в разделе
          «Мониторы», чтобы добавить новый.
        </div>
      ) : (
        <div className="mt-6">
          <MonitorForm mode="create" defaultValues={DEFAULT_VALUES} />
        </div>
      )}
    </div>
  );
}
