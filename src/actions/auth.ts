"use server";

import { AuthError } from "next-auth";
import { unstable_rethrow } from "next/navigation";
import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";

import { signIn, signOut } from "@/auth";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { isUniqueViolation } from "@/lib/db-errors";
import { safeNextPath } from "@/lib/navigation";
import { loginSchema, registerSchema } from "@/lib/validation";

export interface AuthActionResult {
  error?: string;
}

const INVALID_CREDENTIALS = "Неверный email или пароль";

export async function loginAction(input: unknown): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Проверьте email и пароль" };
  }
  const next = safeNextPath((input as { next?: unknown } | null)?.next, "/app");
  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: next,
    });
    return {};
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AuthError) {
      return { error: INVALID_CREDENTIALS };
    }
    console.error("loginAction failed", error);
    return { error: "Не удалось войти. Попробуйте ещё раз через пару секунд." };
  }
}

export async function registerAction(input: unknown): Promise<AuthActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Проверьте правильность заполнения полей" };
  }
  const { name, email, password } = parsed.data;
  const next = safeNextPath((input as { next?: unknown } | null)?.next, "/app");
  const db = getDb();

  try {
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing) {
      return { error: "Пользователь с таким email уже зарегистрирован" };
    }

    const passwordHash = await hash(password, 10);
    await db.insert(users).values({ name, email, passwordHash, isDemo: false, alertsEnabled: true });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { error: "Пользователь с таким email уже зарегистрирован" };
    }
    console.error("registerAction failed", error);
    return { error: "Не удалось создать аккаунт. Попробуйте ещё раз через пару секунд." };
  }

  try {
    await signIn("credentials", { email, password, redirectTo: next });
    return {};
  } catch (error) {
    unstable_rethrow(error);
    console.error("registerAction sign-in failed", error);
    return { error: "Аккаунт создан, но войти автоматически не получилось. Перейдите на страницу входа." };
  }
}

/** Вход в демо-аккаунт одним нажатием. */
export async function demoLoginAction(): Promise<void> {
  const email = (process.env.SEED_DEMO_EMAIL ?? "demo@pulse.local").trim().toLowerCase();
  const password = process.env.SEED_DEMO_PASSWORD ?? "demo12345";
  try {
    await signIn("credentials", { email, password, redirectTo: "/app" });
  } catch (error) {
    unstable_rethrow(error);
    console.error("demoLoginAction failed", error);
    const { redirect } = await import("next/navigation");
    redirect("/login?demo=failed");
  }
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
