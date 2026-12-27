import Link from "next/link";
import { Activity } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-900/10 bg-surface-muted">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-white">
              <Activity className="size-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-extrabold tracking-[-0.02em] text-foreground">Пульс</span>
          </Link>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
            Мониторинг доступности и Core Web Vitals: HTTP-проверки, история отклика, инциденты, публичные
            статус-страницы и алерты в Telegram. Пет-проект портфолио — с открытым кодом и честными метриками.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-slate-500 uppercase">Продукт</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li>
              <Link href="/#features" className="hover:text-primary">
                Возможности
              </Link>
            </li>
            <li>
              <Link href="/status" className="hover:text-primary">
                Статус-страницы
              </Link>
            </li>
            <li>
              <Link href="/status/demo-shop" className="hover:text-primary">
                Демо-статус магазина
              </Link>
            </li>
            <li>
              <Link href="/register" className="hover:text-primary">
                Регистрация
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-slate-500 uppercase">Кабинет</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li>
              <Link href="/login" className="hover:text-primary">
                Вход
              </Link>
            </li>
            <li>
              <Link href="/app" className="hover:text-primary">
                Мониторы
              </Link>
            </li>
            <li>
              <Link href="/app/incidents" className="hover:text-primary">
                Инциденты
              </Link>
            </li>
            <li>
              <Link href="/api/health" className="hover:text-primary">
                Статус сервиса
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Пульс. Демо-данные на сайте помечены и созданы для примера.</p>
          <p>Next.js 16 · React 19 · PostgreSQL · Drizzle ORM</p>
        </div>
      </div>
    </footer>
  );
}
