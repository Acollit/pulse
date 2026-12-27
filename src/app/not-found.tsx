import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ArrowLeft, Radar } from "lucide-react";

export const metadata: Metadata = {
  title: "Страница не найдена",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-20 text-center sm:px-6 lg:py-28">
      <span className="grid size-16 place-items-center rounded-2xl bg-primary-soft text-primary">
        <Radar className="size-8" aria-hidden="true" />
      </span>
      <p className="mt-6 font-mono text-xs font-semibold tracking-[0.18em] text-primary uppercase">404</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.03em] text-foreground sm:text-4xl">
        Страница не найдена
      </h1>
      <p className="mt-3 max-w-lg text-base leading-relaxed text-muted">
        Возможно, ссылка устарела, монитор удалён или владелец скрыл статус-страницу. Загляните в каталог
        публичных статус-страниц — там видно, какие мониторы открыты.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href="/status"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-hover"
        >
          <Activity className="size-4" aria-hidden="true" />
          Открыть статус-страницы
        </Link>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-surface px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-surface-muted"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          На главную
        </Link>
      </div>
    </div>
  );
}
