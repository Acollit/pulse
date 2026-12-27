import { Activity, BellRing, CheckCircle2, Gauge } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:px-8 lg:py-14">
      <div>{children}</div>
      <aside className="band-ink relative order-first overflow-hidden rounded-3xl p-6 text-white sm:p-7 lg:order-last">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
          aria-hidden="true"
        />
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-100 ring-1 ring-white/15 ring-inset">
            <Activity className="size-3.5 text-emerald-300" aria-hidden="true" />
            Мониторинг за пару минут
          </span>
          <h2 className="mt-5 text-2xl font-bold tracking-[-0.025em] text-balance">
            Пульс сайта — в одном дашборде и в Telegram
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Добавьте URL, выберите интервал — «Пульс» начнёт проверять доступность, считать аптайм, следить за
            Core Web Vitals и присылать алерты, когда сайт падает и когда поднимается.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-slate-200">
            {[
              "HTTP-проверки с порогом сбоев и анти-SSRF защитой",
              "Core Web Vitals: LCP, CLS, INP по данным PageSpeed Insights",
              "Инциденты с причиной, длительностью и историей",
              "Публичная статус-страница с 60-дневной лентой аптайма",
              "Алерты в Telegram без дублей: упал → восстановился",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-7 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
              <Gauge className="size-4 text-amber-300" aria-hidden="true" />
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Демо-аккаунт с готовой историей — только чтение и сброс данных.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
              <BellRing className="size-4 text-emerald-300" aria-hidden="true" />
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Telegram подключается в настройках по одноразовой ссылке.
              </p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
