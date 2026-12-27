"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Settings, Siren } from "lucide-react";

const TABS = [
  { href: "/app", label: "Мониторы", icon: LayoutDashboard, match: (path: string) => path === "/app" || path.startsWith("/app/monitors") },
  { href: "/app/incidents", label: "Инциденты", icon: Siren, match: (path: string) => path.startsWith("/app/incidents") },
  { href: "/app/settings", label: "Настройки", icon: Settings, match: (path: string) => path.startsWith("/app/settings") },
];

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Навигация по кабинету" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {TABS.map((tab) => {
        const active = tab.match(pathname);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
              active
                ? "bg-ink text-white"
                : "border border-border bg-surface text-slate-600 hover:border-primary/40 hover:text-primary"
            }`}
          >
            <Icon className="size-4" aria-hidden="true" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
