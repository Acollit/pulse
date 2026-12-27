import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { MonitorForm } from "@/components/MonitorForm";
import { requireUser } from "@/lib/access";
import { isUuid } from "@/lib/navigation";
import { getMonitorForUser } from "@/lib/queries";
import type { MonitorFormInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Редактирование монитора",
  robots: { index: false, follow: false },
};

interface EditMonitorPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditMonitorPage({ params }: EditMonitorPageProps) {
  const { id } = await params;
  const user = await requireUser(`/app/monitors/${id}/edit`);
  if (!isUuid(id)) notFound();
  const monitor = await getMonitorForUser(user.id, id);
  if (!monitor) notFound();
  if (monitor.isDemo || user.isDemo) redirect(`/app/monitors/${monitor.id}`);

  const defaultValues: MonitorFormInput = {
    name: monitor.name,
    url: monitor.url,
    intervalMin: monitor.intervalMin,
    timeoutMs: monitor.timeoutMs,
    failureThreshold: monitor.failureThreshold,
    keyword: monitor.keyword ?? "",
    isActive: monitor.isActive,
    isPublic: monitor.isPublic,
    perfEnabled: monitor.perfEnabled,
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={`/app/monitors/${monitor.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        К монитору «{monitor.name}»
      </Link>
      <p className="mt-5 font-mono text-xs font-semibold tracking-[0.18em] text-primary uppercase">
        Настройки монитора
      </p>
      <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.025em] text-foreground sm:text-3xl">
        Редактирование: {monitor.name}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Изменения применяются сразу. Если сменить URL или интервал, следующая плановая проверка будет
        пересчитана от момента сохранения. Уже накопленная история и инциденты сохраняются.
      </p>

      <div className="mt-6">
        <MonitorForm mode="edit" monitorId={monitor.id} defaultValues={defaultValues} />
      </div>
    </div>
  );
}
