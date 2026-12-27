"use server";

import { revalidatePath } from "next/cache";

import { getDb } from "@/db";
import { DEMO_READ_ONLY_MESSAGE, requireUser } from "@/lib/access";
import {
  createMonitorForUser,
  deleteMonitorForUser,
  runManualCheckForUser,
  runManualPerformanceForUser,
  setMonitorActiveForUser,
  updateMonitorForUser,
  type CreateMonitorResult,
  type ManualCheckResult,
  type ManualPerfResult,
  type SimpleResult,
} from "@/lib/monitor-service";
import { isUuid } from "@/lib/navigation";

// Типы намеренно не реэкспортируются из "use server"-файла: Turbopack не стирает
// `export type { ... } from` и падает в рантайме с ReferenceError.

function refreshMonitorPages(monitorId?: string) {
  revalidatePath("/app", "layout");
  revalidatePath("/status", "layout");
  revalidatePath("/");
  if (monitorId) revalidatePath(`/app/monitors/${monitorId}`);
}

export async function createMonitorAction(input: unknown): Promise<CreateMonitorResult> {
  const user = await requireUser("/app/monitors/new");
  if (user.isDemo) return { ok: false, error: DEMO_READ_ONLY_MESSAGE };
  const result = await createMonitorForUser(getDb(), user.id, input);
  if (result.ok) refreshMonitorPages(result.id);
  return result;
}

export async function updateMonitorAction(monitorId: string, input: unknown): Promise<SimpleResult> {
  const user = await requireUser(`/app/monitors/${monitorId}/edit`);
  if (user.isDemo) return { ok: false, error: DEMO_READ_ONLY_MESSAGE };
  if (!isUuid(monitorId)) return { ok: false, error: "Монитор не найден." };
  const result = await updateMonitorForUser(getDb(), user.id, monitorId, input);
  if (result.ok) refreshMonitorPages(monitorId);
  return result;
}

export async function deleteMonitorAction(monitorId: string): Promise<SimpleResult> {
  const user = await requireUser(`/app/monitors/${monitorId}`);
  if (user.isDemo) return { ok: false, error: DEMO_READ_ONLY_MESSAGE };
  if (!isUuid(monitorId)) return { ok: false, error: "Монитор не найден." };
  const result = await deleteMonitorForUser(getDb(), user.id, monitorId);
  if (result.ok) refreshMonitorPages();
  return result;
}

export async function setMonitorActiveAction(monitorId: string, active: boolean): Promise<SimpleResult> {
  const user = await requireUser(`/app/monitors/${monitorId}`);
  if (user.isDemo) return { ok: false, error: DEMO_READ_ONLY_MESSAGE };
  if (!isUuid(monitorId)) return { ok: false, error: "Монитор не найден." };
  const result = await setMonitorActiveForUser(getDb(), user.id, monitorId, Boolean(active));
  if (result.ok) refreshMonitorPages(monitorId);
  return result;
}

export async function checkMonitorNowAction(monitorId: string): Promise<ManualCheckResult> {
  const user = await requireUser(`/app/monitors/${monitorId}`);
  if (user.isDemo) return { ok: false, error: DEMO_READ_ONLY_MESSAGE };
  if (!isUuid(monitorId)) return { ok: false, error: "Монитор не найден." };
  const result = await runManualCheckForUser(getDb(), user.id, monitorId);
  if (result.ok) refreshMonitorPages(monitorId);
  return result;
}

export async function checkPerformanceNowAction(monitorId: string): Promise<ManualPerfResult> {
  const user = await requireUser(`/app/monitors/${monitorId}`);
  if (user.isDemo) return { ok: false, error: DEMO_READ_ONLY_MESSAGE };
  if (!isUuid(monitorId)) return { ok: false, error: "Монитор не найден." };
  const result = await runManualPerformanceForUser(getDb(), user.id, monitorId);
  if (result.ok) refreshMonitorPages(monitorId);
  return result;
}
