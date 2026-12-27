"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  Activity,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Siren,
  Settings,
  Signal,
  X,
} from "lucide-react";

import { isActivePath } from "@/lib/navigation";

const PUBLIC_LINKS = [
  { href: "/status", label: "Статус-страницы", icon: Signal },
  { href: "/#features", label: "Возможности", icon: Activity },
];

const USER_LINKS = [
  { href: "/app", label: "Мониторы", icon: LayoutDashboard },
  { href: "/app/incidents", label: "Инциденты", icon: Siren },
  { href: "/app/settings", label: "Настройки", icon: Settings },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { data: session, status, update } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const syncedPathname = useRef<string>(pathname);
  const user = session?.user;

  // После входа/выхода Server Action обновляет cookie, а SessionProvider узнаёт об этом
  // только после смены пути. update() нельзя вызывать на каждом рендере: при статусе
  // "unauthenticated" он навсегда оставляет статус "loading". Поэтому синхронизируем
  // сессию один раз на новый путь.
  useEffect(() => {
    if (status === "unauthenticated" && syncedPathname.current !== pathname) {
      syncedPathname.current = pathname;
      void update();
    }
  }, [pathname, status, update]);

  const navLinks = user ? [...PUBLIC_LINKS, ...USER_LINKS] : PUBLIC_LINKS;

  const handleSignOut = async () => {
    setMobileOpen(false);
    await signOut({ callbackUrl: "/" });
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-900/8 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="Пульс — на главную">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-white shadow-[0_10px_24px_-12px_rgba(11,122,92,0.95)] transition-transform group-hover:-rotate-3">
            <Activity className="size-5" aria-hidden="true" />
          </span>
          <span className="leading-none">
            <span className="block text-[15px] font-extrabold tracking-[-0.02em] text-foreground">Пульс</span>
            <span className="mt-1 block font-mono text-[10px] tracking-[0.18em] text-muted uppercase">
              pulse monitor
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Основная навигация">
          {navLinks.map((link) => {
            const active = !link.href.includes("#") && isActivePath(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-primary-soft text-primary"
                    : "text-slate-600 hover:bg-white hover:text-foreground"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {status === "loading" ? (
            <span className="h-9 w-28 animate-pulse-soft rounded-full bg-slate-200" aria-hidden="true" />
          ) : user ? (
            <>
              <Link
                href="/app"
                className="inline-flex items-center gap-2 rounded-full py-1.5 pr-3 pl-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-white"
              >
                <span className="grid size-7 place-items-center rounded-full bg-ink text-xs font-bold text-emerald-300">
                  {(user.name ?? user.email ?? "П").slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-32 truncate">{user.name ?? "Профиль"}</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-white hover:text-foreground"
              >
                <LogOut className="size-4" aria-hidden="true" />
                Выйти
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-full px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-white hover:text-foreground"
              >
                Войти
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-hover"
              >
                Начать мониторинг
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="grid size-10 place-items-center rounded-xl border border-border bg-surface text-slate-700 lg:hidden"
          onClick={() => setMobileOpen((value) => !value)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          aria-label={mobileOpen ? "Закрыть меню" : "Открыть меню"}
        >
          {mobileOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
        </button>
      </div>

      {mobileOpen ? (
        <div id="mobile-navigation" className="border-t border-border bg-background px-4 pt-3 pb-5 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Мобильная навигация">
            {navLinks.map((link) => {
              const active = !link.href.includes("#") && isActivePath(pathname, link.href);
              const LinkIcon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                    active ? "bg-primary-soft text-primary" : "text-slate-700 hover:bg-white"
                  }`}
                >
                  <LinkIcon className="size-4" aria-hidden="true" />
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-4 border-t border-border pt-4">
            {user ? (
              <div className="flex items-center justify-between gap-3">
                <Link href="/app" onClick={() => setMobileOpen(false)} className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-foreground">{user.name}</span>
                  <span className="block truncate text-xs text-muted">{user.email}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-2 text-sm font-medium text-slate-700"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  Выйти
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-foreground"
                >
                  <LogIn className="size-4" aria-hidden="true" />
                  Войти
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Регистрация
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
