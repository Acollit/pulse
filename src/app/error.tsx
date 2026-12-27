"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Home, RotateCcw, TriangleAlert } from "lucide-react";

export default function ErrorPage({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error("Route error", error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-20 text-center sm:px-6 lg:py-28">
      <span className="grid size-16 place-items-center rounded-2xl bg-rose-50 text-rose-700 ring-1 ring-rose-600/20 ring-inset">
        <TriangleAlert className="size-8" aria-hidden="true" />
      </span>
      <p className="mt-6 font-mono text-xs font-semibold tracking-[0.18em] text-primary uppercase">Ошибка</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.03em] text-foreground sm:text-4xl">
        Пульс сбился
      </h1>
      <p className="mt-3 max-w-lg text-base leading-relaxed text-muted">
        Не удалось загрузить этот раздел. Попробуйте обновить страницу — если ошибка повторяется, вернитесь на
        главную или загляните чуть позже.
      </p>
      {error.digest ? (
        <p className="mt-4 rounded-full bg-slate-100 px-3 py-1 font-mono text-[11px] text-slate-500">
          код ошибки: {error.digest}
        </p>
      ) : null}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => unstable_retry()}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-hover"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Попробовать снова
        </button>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-surface px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-surface-muted"
        >
          <Home className="size-4" aria-hidden="true" />
          На главную
        </Link>
      </div>
    </div>
  );
}
