"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function AutoRefresh({
  intervalMs = 60_000,
  label,
}: {
  intervalMs?: number;
  label?: string;
}) {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs, router]);

  const seconds = Math.round(intervalMs / 1000);
  return (
    <span className="inline-flex items-center gap-2 text-xs text-muted" title="Страница сама обновляет данные, пока открыта во вкладке">
      <span className="relative flex size-2" aria-hidden="true">
        <span className="absolute inline-flex size-full rounded-full bg-emerald-400 opacity-60 motion-safe:animate-ping" />
        <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
      </span>
      {label ?? `Автообновление раз в ${seconds} с`}
    </span>
  );
}
