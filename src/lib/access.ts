import { redirect } from "next/navigation";

import { auth } from "@/auth";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  isDemo: boolean;
}

/** Требует авторизованного пользователя; иначе уводит на /login с возвратом. */
export async function requireUser(returnTo = "/app"): Promise<SessionUser> {
  const session = await auth();
  if (!session?.user?.id) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }
  return {
    id: session.user.id,
    name: session.user.name ?? "Пользователь",
    email: session.user.email ?? "",
    isDemo: Boolean(session.user.isDemo),
  };
}

export const DEMO_READ_ONLY_MESSAGE =
  "Демо-аккаунт доступен только для просмотра. Зарегистрируйтесь, чтобы управлять мониторами.";
