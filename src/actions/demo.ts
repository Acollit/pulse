"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/access";
import { applyDemoState } from "@/lib/demo-data";

export type ResetDemoResult = { ok: true } | { ok: false; error: string };

/** Сбрасывает демо-аккаунт к исходному набору демо-мониторов. */
export async function resetDemoAction(): Promise<ResetDemoResult> {
  const user = await requireUser("/app/settings");
  if (!user.isDemo) {
    return { ok: false, error: "Сброс доступен только для демо-аккаунта." };
  }
  const db = getDb();
  const [row] = await db
    .select({ isDemo: users.isDemo })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  if (!row?.isDemo) return { ok: false, error: "Сброс доступен только для демо-аккаунта." };

  try {
    await applyDemoState(db, user.id, new Date());
  } catch (error) {
    console.error("resetDemoAction failed", error);
    return { ok: false, error: "Не удалось сбросить демо-данные. Попробуйте ещё раз." };
  }
  revalidatePath("/app", "layout");
  revalidatePath("/status", "layout");
  revalidatePath("/");
  return { ok: true };
}
