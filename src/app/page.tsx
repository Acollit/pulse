import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Clock3,
  Gauge,
  Globe2,
  Search,
  ShieldCheck,
  Siren,
  Timer,
} from "lucide-react";

import { EcgLine } from "@/components/landing/EcgLine";
import { LiveDemoStrip } from "@/components/landing/LiveDemoStrip";
import { getDemoShowcase } from "@/lib/queries";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: Activity,
    title: "HTTP-проверки с порогом",
    text: "GET-запрос с таймаутом, редиректами и поиском ключевой фразы. Сбой ниже порога — «есть сбой», после порога — инцидент.",
  },
  {
    icon: Gauge,
    title: "Core Web Vitals",
    text: "Мобильный аудит PageSpeed Insights: LCP, CLS, INP (из поля CrUX, если есть), TBT и TTFB с цветовой оценкой по порогам Web Vitals.",
  },
  {
    icon: BellRing,
    title: "Telegram без дублей",
    text: "Один алерт при падении, один — при восстановлении. Повторные неудачные проверки не спамят чат, журнал доставок виден в кабинете.",
  },
  {
    icon: Siren,
    title: "Инциденты и длительность",
    text: "Каждый инцидент хранит причину, ошибку, время начала и восстановления. В кабинете — единый журнал по всем мониторам.",
  },
  {
    icon: Globe2,
    title: "Публичные статус-страницы",
    text: "Включите публикацию — и монитор получит страницу /status/<slug> с 60-дневной лентой аптайма, графиком отклика и историей инцидентов.",
  },
  {
    icon: ShieldCheck,
    title: "Защита от SSRF",
    text: "Только http/https, без логинов в URL. Приватные, петлевые и служебные адреса блокируются до и во время запроса — соединение идёт на проверенный IP.",
  },
];

const STEPS = [
  {
    icon: Search,
    title: "Добавьте URL",
    text: "Сервис нормализует адрес, проверит домен по DNS и отклонит локальные и приватные диапазоны ещё до сохранения.",
  },
  {
    icon: Timer,
    title: "Выберите ритм",
    text: "Интервал от 5 минут до суток, таймаут, порог сбоев 1–5 и необязательная ключевая фраза в ответе.",
  },
  {
    icon: BellRing,
    title: "Получайте сигнал",
    text: "Плановые проверки запускает cron, ручные — кнопка в кабинете. При падении и восстановлении приходит сообщение в Telegram.",
  },
];

export default async function HomePage() {
  const now = new Date();
  const demoItems = await getDemoShowcase(now).catch(() => []);

  return (
    <>
      {/* ------------------------------- Hero ------------------------------- */}
      <section className="hero-surface relative overflow-hidden text-white">
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <EcgLine className="pointer-events-none absolute inset-x-0 top-1/2 hidden h-44 w-full -translate-y-1/2 opacity-60 lg:block" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 pt-16 pb-20 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-10 lg:px-8 lg:pt-24 lg:pb-28">
          <div>
            <span className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-1.5 text-xs font-medium text-emerald-200">
              <Activity className="size-3.5" aria-hidden="true" />
              Uptime + Core Web Vitals в одном пульсе
            </span>
            <h1 className="animate-fade-up animate-delay-1 mt-6 text-4xl leading-[1.05] font-extrabold tracking-[-0.035em] text-balance sm:text-5xl lg:text-6xl">
              Пульс сайта —<br />
              <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-sky-300 bg-clip-text text-transparent">
                видно, когда упал
              </span>{" "}
              и почему медленно
            </h1>
            <p className="animate-fade-up animate-delay-2 mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              «Пульс» проверяет доступность ваших сайтов по расписанию, ведёт историю отклика и инцидентов,
              измеряет Core Web Vitals и присылает алерты в Telegram. Публичной статус-страницей можно
              поделиться с клиентами и командой.
            </p>
            <div className="animate-fade-up animate-delay-2 mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-emerald-400 px-6 text-sm font-bold text-ink shadow-[0_18px_40px_-18px_rgba(52,211,153,0.9)] transition hover:bg-emerald-300"
              >
                Начать мониторинг
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/status"
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-6 text-sm font-semibold text-white transition hover:border-white/35 hover:bg-white/10"
              >
                Открыть статус-страницы
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
              {["Демо-аккаунт без регистрации", "До 10 мониторов на аккаунт", "Публичные статус-страницы"].map(
                (item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 text-emerald-400" aria-hidden="true" />
                    {item}
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="relative">
            <div className="mb-4 rounded-2xl border border-white/12 bg-ink-soft/80 p-4 backdrop-blur-xl sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold tracking-[0.14em] text-slate-400 uppercase">Сейчас в демо</p>
                <span className="font-mono text-[11px] text-slate-500">pulse · msk</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Ниже — реальные строки из базы демо-аккаунта: статус, аптайм за 24 часа, средний отклик и
                оценка Core Web Vitals. Данные синтетические и помечены как «Демо».
              </p>
            </div>
            {demoItems.length > 0 ? (
              <LiveDemoStrip items={demoItems} now={now} />
            ) : (
              <div className="rounded-3xl border border-white/12 bg-white/[0.055] p-6 text-sm text-slate-300">
                Демо-данные ещё не засеяны. Запустите{" "}
                <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-emerald-200">npm run db:seed</code>{" "}
                и обновите страницу.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ----------------------------- Metrics band ----------------------------- */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:grid-cols-3 sm:px-6 lg:px-8">
          {[
            { icon: Clock3, title: "5 минут", text: "минимальный интервал проверки — реакция на падение без долгого ожидания" },
            { icon: Gauge, title: "LCP · CLS · INP", text: "метрики Web Vitals с оценкой «хорошо / требует улучшения / плохо»" },
            { icon: Siren, title: "60 дней", text: "лента доступности на публичной статус-странице и в кабинете" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-lg font-extrabold tracking-[-0.02em] text-foreground">{item.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">{item.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------- Features ------------------------------- */}
      <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold tracking-[0.18em] text-primary uppercase">Возможности</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-foreground sm:text-4xl">
            Всё, что нужно знать о самочувствии сайта
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            Без лишних панелей: мониторы, история, инциденты, Core Web Vitals и уведомления. Каждая цифра на
            экране — результат реальной проверки или явно помеченный демо-пример.
          </p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="group rounded-2xl border border-border bg-surface p-6 shadow-[0_20px_50px_-42px_rgba(8,23,40,0.5)] transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_28px_60px_-40px_rgba(11,122,92,0.45)]"
              >
                <span className="grid size-11 place-items-center rounded-xl bg-ink text-emerald-300 transition group-hover:bg-primary group-hover:text-white">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-bold tracking-[-0.02em] text-foreground">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{feature.text}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* ------------------------------- How it works ------------------------------ */}
      <section className="border-y border-border bg-surface-muted">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
            <div>
              <p className="font-mono text-xs font-semibold tracking-[0.18em] text-primary uppercase">Как это работает</p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-foreground sm:text-4xl">
                Три шага от URL до первого алерта
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted">
                Плановые проверки идут через защищённые cron-эндпоинты: их дёргает GitHub Actions по
                расписанию. Вы можете запустить проверку и вручную из кабинета.
              </p>
              <div className="mt-6 rounded-2xl border border-border bg-surface p-4 font-mono text-xs leading-relaxed text-slate-600">
                <p className="text-slate-400"># локальный запуск проверок</p>
                <p>
                  <span className="text-primary">npm run</span> cron:check
                </p>
                <p>
                  <span className="text-primary">npm run</span> cron:perf
                </p>
                <p className="mt-2 text-slate-400"># в продакшене — GET /api/cron/check с секретом</p>
              </div>
            </div>
            <ol className="relative space-y-4">
              {STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li key={step.title} className="flex gap-4 rounded-2xl border border-border bg-surface p-5">
                    <div className="flex flex-col items-center">
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-white">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="mt-2 font-mono text-[11px] font-semibold text-slate-400">
                        0{index + 1}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-foreground">{step.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.text}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* ------------------------------- CWV section ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="band-ink relative overflow-hidden rounded-3xl px-6 py-10 text-white sm:px-10 lg:px-14 lg:py-14">
          <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <p className="font-mono text-xs font-semibold tracking-[0.18em] text-emerald-300 uppercase">
                Core Web Vitals
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-balance sm:text-4xl">
                Скорость загрузки — такая же часть доступности
              </h2>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">
                «Пульс» запрашивает мобильный аудит через PageSpeed Insights API: LCP и CLS из лабораторного
                прогона, INP — из реальных полевых данных, если они уже накоплены. Сайт может отвечать 200, но
                быть медленным — теперь это видно на графике вместе с аптаймом.
              </p>
              <p className="mt-4 max-w-xl rounded-2xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-sm leading-relaxed text-amber-100">
                Честно об ограничениях: без серверного ключа PAGESPEED_API_KEY Google быстро упирает анонимные
                запросы в 429. Автоматические замеры по расписанию тогда пропускаются, а ручной замер покажет
                понятное сообщение об исчерпанной квоте.
              </p>
            </div>
            <dl className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {[
                { metric: "LCP", label: "Largest Contentful Paint", good: "≤ 2,5 с", bad: "> 4 с" },
                { metric: "INP", label: "Interaction to Next Paint", good: "≤ 200 мс", bad: "> 500 мс" },
                { metric: "CLS", label: "Cumulative Layout Shift", good: "≤ 0,1", bad: "> 0,25" },
              ].map((row) => (
                <div
                  key={row.metric}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3.5 lg:grid lg:grid-cols-[72px_1fr_auto] lg:items-center"
                >
                  <dt className="font-mono text-lg font-bold text-emerald-300">{row.metric}</dt>
                  <dd className="text-sm text-slate-300">{row.label}</dd>
                  <dd className="text-right font-mono text-xs text-slate-400">
                    <span className="text-emerald-300">{row.good}</span> · плохо {row.bad}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* --------------------------------- CTA --------------------------------- */}
      <section className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div>
            <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-foreground sm:text-3xl">
              Посмотрите на демо или подключите свой сайт
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              Демо-аккаунт открывается в один клик и доступен только для чтения — его данные можно сбросить.
              Для реальных проверок зарегистрируйте аккаунт: до 10 мониторов, ручные проверки и Telegram-алерты.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover"
            >
              Войти в демо
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/register"
              className="inline-flex h-11 items-center rounded-full border border-border bg-surface px-5 text-sm font-semibold text-foreground transition hover:border-primary/40 hover:text-primary"
            >
              Создать аккаунт
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
