"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, RotateCcw, TriangleAlert } from "lucide-react";

import { resetDemoAction } from "@/actions/demo";

/**
 * Плашка демо-режима: объясняет, что аккаунт только для чтения, и даёт сбросить
 * демо-данные к исходному набору.
 */
export function DemoBanner() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const handleReset = () => {
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await resetDemoAction();
        if (result.ok) {
          setMessage({ kind: "ok", text: "Демо-данные сброшены к исходному набору." });
          router.refresh();
        } else {
          setMessage({ kind: "error", text: result.error });
        }
      } catch {
        setMessage({ kind: "error", text: "Не удалось сбросить демо-данные. Попробуйте ещё раз." });
      }
    });
  };

  return (
    <div className="mb-7 rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-500 text-white">
            <Eye className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="flex flex-wrap items-center gap-2 text-lg font-extrabold tracking-[-0.02em] text-foreground">
              Демо-режим «Пульса»
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-amber-800 uppercase ring-1 ring-amber-600/20 ring-inset">
                только чтение
              </span>
            </p>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600">
              Три демо-монитора с синтетической историей показывают, как выглядят аптайм, инциденты и Core Web
              Vitals. Чтобы создавать мониторы, запускать проверки и подключать Telegram, нужен свой аккаунт.
            </p>
            {message ? (
              <p
                role="status"
                className={`mt-3 inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  message.kind === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"
                }`}
              >
                {message.kind === "error" ? <TriangleAlert className="size-3.5" aria-hidden="true" /> : null}
                {message.text}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={pending}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-slate-700 transition hover:border-primary/40 hover:text-primary disabled:opacity-60"
          >
            <RotateCcw className={`size-4 ${pending ? "animate-spin" : ""}`} aria-hidden="true" />
            {pending ? "Сбрасываем…" : "Сбросить демо-данные"}
          </button>
          <Link
            href="/register"
            className="inline-flex h-10 items-center rounded-full bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-hover"
          >
            Создать свой аккаунт
          </Link>
        </div>
      </div>
    </div>
  );
}
