"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Gauge,
  LoaderCircle,
  Pause,
  Play,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import {
  checkMonitorNowAction,
  checkPerformanceNowAction,
  deleteMonitorAction,
  setMonitorActiveAction,
} from "@/actions/monitors";
import { formatMs } from "@/lib/format";

interface MonitorActionsProps {
  monitorId: string;
  isActive: boolean;
  perfEnabled: boolean;
}

type Busy = "check" | "perf" | "toggle" | "delete" | null;

export function MonitorActions({ monitorId, isActive, perfEnabled }: MonitorActionsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<Busy>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error" | "info"; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const run = (kind: Exclude<Busy, null>, task: () => Promise<void>) => {
    setNotice(null);
    setBusy(kind);
    startTransition(async () => {
      try {
        await task();
      } catch {
        setNotice({ kind: "error", text: "Не удалось выполнить действие. Проверьте соединение и попробуйте ещё раз." });
      } finally {
        setBusy(null);
      }
    });
  };

  const handleCheck = () =>
    run("check", async () => {
      const result = await checkMonitorNowAction(monitorId);
      if (!result.ok) {
        setNotice({ kind: "error", text: result.error });
        return;
      }
      const { check } = result;
      if (check.ok) {
        setNotice({
          kind: "ok",
          text: `Проверка успешна: HTTP ${check.statusCode ?? "—"}, отклик ${formatMs(check.responseMs)}. Статус — «${statusWord(check.status)}».`,
        });
      } else {
        setNotice({
          kind: "error",
          text: `Проверка не прошла: ${check.error ?? `HTTP ${check.statusCode ?? "—"}`}. Статус — «${statusWord(check.status)}»${check.alert === "down" ? ", создан инцидент и отправлен алерт" : ""}.`,
        });
      }
      router.refresh();
    });

  const handlePerf = () =>
    run("perf", async () => {
      const result = await checkPerformanceNowAction(monitorId);
      if (!result.ok) {
        setNotice({ kind: "error", text: result.error });
        return;
      }
      setNotice({
        kind: "ok",
        text: `Core Web Vitals измерены: LCP ${formatMs(result.metrics.lcpMs)}, CLS ${result.metrics.cls.toFixed(3).replace(".", ",")}, оценка Lighthouse ${result.metrics.performanceScore}/100.`,
      });
      router.refresh();
    });

  const handleToggle = () =>
    run("toggle", async () => {
      const result = await setMonitorActiveAction(monitorId, !isActive);
      if (!result.ok) {
        setNotice({ kind: "error", text: result.error });
        return;
      }
      setNotice({
        kind: "info",
        text: isActive
          ? "Монитор поставлен на паузу: плановые проверки приостановлены."
          : "Монитор возобновлён: ближайшая проверка выполнится при следующем запуске cron или вручную.",
      });
      router.refresh();
    });

  const handleDelete = () =>
    run("delete", async () => {
      const result = await deleteMonitorAction(monitorId);
      if (!result.ok) {
        setNotice({ kind: "error", text: result.error });
        setConfirmDelete(false);
        return;
      }
      router.push("/app");
      router.refresh();
    });

  const disabled = pending;

  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCheck}
          disabled={disabled || !isActive}
          title={!isActive ? "Монитор на паузе — сначала возобновите проверки" : undefined}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60"
        >
          {busy === "check" ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Activity className="size-4" aria-hidden="true" />
          )}
          {busy === "check" ? "Проверяем…" : "Проверить сейчас"}
        </button>

        {perfEnabled ? (
          <button
            type="button"
            onClick={handlePerf}
            disabled={disabled}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-slate-700 transition hover:border-primary/40 hover:text-primary disabled:opacity-60"
          >
            {busy === "perf" ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Gauge className="size-4" aria-hidden="true" />
            )}
            {busy === "perf" ? "Измеряем… (до 45 с)" : "Измерить Core Web Vitals"}
          </button>
        ) : null}

        <button
          type="button"
          onClick={handleToggle}
          disabled={disabled}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-slate-700 transition hover:border-primary/40 hover:text-primary disabled:opacity-60"
        >
          {busy === "toggle" ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : isActive ? (
            <Pause className="size-4" aria-hidden="true" />
          ) : (
            <Play className="size-4" aria-hidden="true" />
          )}
          {isActive ? "Поставить на паузу" : "Возобновить"}
        </button>

        <span className="flex-1" />

        {confirmDelete ? (
          <span className="inline-flex flex-wrap items-center gap-2 rounded-full bg-rose-50 py-1 pr-1 pl-3 text-xs font-medium text-rose-900 ring-1 ring-rose-200 ring-inset">
            Удалить монитор и всю его историю?
            <button
              type="button"
              onClick={handleDelete}
              disabled={disabled}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-rose-600 px-3 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
            >
              {busy === "delete" ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" /> : null}
              Да, удалить
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              disabled={disabled}
              className="inline-flex h-8 items-center rounded-full bg-white px-3 text-xs font-semibold text-slate-700 ring-1 ring-border ring-inset transition hover:text-foreground"
            >
              Отмена
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setConfirmDelete(true);
            }}
            disabled={disabled}
            className="inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Удалить
          </button>
        )}
      </div>

      {notice ? (
        <p
          role={notice.kind === "error" ? "alert" : "status"}
          className={`mt-3 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
            notice.kind === "ok"
              ? "bg-emerald-50 text-emerald-900"
              : notice.kind === "error"
                ? "bg-rose-50 text-rose-900"
                : "bg-slate-100 text-slate-700"
          }`}
        >
          {notice.kind === "error" ? (
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : null}
          {notice.text}
        </p>
      ) : null}
    </div>
  );
}

function statusWord(status: string): string {
  switch (status) {
    case "up":
      return "Работает";
    case "down":
      return "Недоступен";
    case "degraded":
      return "Есть сбой";
    default:
      return "Ожидает проверки";
  }
}
