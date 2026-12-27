import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { LoginForm } from "@/components/auth/LoginForm";
import { safeNextPath } from "@/lib/navigation";

export const metadata: Metadata = {
  title: "Вход",
  description: "Войдите в личный кабинет «Пульса», чтобы следить за доступностью сайтов и Core Web Vitals.",
  robots: { index: false, follow: true },
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[]; demo?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const raw = await searchParams;
  const nextRaw = Array.isArray(raw.next) ? raw.next[0] : raw.next;
  const demoRaw = Array.isArray(raw.demo) ? raw.demo[0] : raw.demo;
  const next = safeNextPath(nextRaw);
  const session = await auth();
  if (session?.user?.id) redirect(next);
  return <LoginForm next={next} demoFailed={demoRaw === "failed"} />;
}
