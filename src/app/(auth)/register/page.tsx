import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { safeNextPath } from "@/lib/navigation";

export const metadata: Metadata = {
  title: "Регистрация",
  description: "Создайте аккаунт «Пульса», чтобы следить за доступностью сайтов и Core Web Vitals.",
  robots: { index: false, follow: true },
};

interface RegisterPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const raw = await searchParams;
  const nextRaw = Array.isArray(raw.next) ? raw.next[0] : raw.next;
  const next = safeNextPath(nextRaw);
  const session = await auth();
  if (session?.user?.id) redirect(next);
  return <RegisterForm next={next} />;
}
