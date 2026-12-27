import Link from "next/link";
import { Eye, Plus } from "lucide-react";

import { AccountNav } from "@/components/AccountNav";
import { DemoBanner } from "@/components/DemoBanner";
import { requireUser } from "@/lib/access";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/app");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      {user.isDemo ? (
        <DemoBanner />
      ) : (
        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs font-semibold tracking-[0.18em] text-primary uppercase">Личный кабинет</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.03em] text-foreground">
              Здравствуйте, {user.name}
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              Здесь — пульс ваших сайтов: статус, аптайм, отклик, инциденты и Core Web Vitals.
            </p>
          </div>
          <Link
            href="/app/monitors/new"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover"
          >
            <Plus className="size-4" aria-hidden="true" />
            Добавить монитор
          </Link>
        </div>
      )}

      <div className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <AccountNav />
        {user.isDemo ? (
          <p className="inline-flex items-center gap-2 text-xs text-amber-800">
            <Eye className="size-3.5" aria-hidden="true" />
            Режим просмотра: создание, проверки и настройки недоступны
          </p>
        ) : (
          <p className="flex items-center gap-2 text-xs text-slate-500">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
            {user.email}
          </p>
        )}
      </div>

      <div className="mt-7">{children}</div>
    </div>
  );
}
