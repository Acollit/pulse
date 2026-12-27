import type { MonitorStatus } from "@/db/schema";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export interface DemoCheckSeed {
  checkedAt: Date;
  ok: boolean;
  statusCode: number | null;
  responseMs: number | null;
  error: string | null;
}

export interface DemoPerfSeed {
  checkedAt: Date;
  performanceScore: number;
  lcpMs: number;
  cls: number;
  inpMs: number;
  tbtMs: number;
  ttfbMs: number;
}

export interface DemoIncidentSeed {
  startedAt: Date;
  resolvedAt: Date | null;
  cause: string;
  summary: string;
}

export interface DemoMonitorSeed {
  name: string;
  url: string;
  slug: string;
  intervalMin: number;
  timeoutMs: number;
  failureThreshold: number;
  perfEnabled: boolean;
  isActive: boolean;
  isPublic: boolean;
  status: MonitorStatus;
  consecutiveFailures: number;
  lastCheckedAt: Date;
  lastResponseMs: number | null;
  lastStatusCode: number | null;
  lastError: string | null;
  nextCheckAt: Date;
  lastPerfAt: Date | null;
  perfNextAt: Date | null;
  createdAt: Date;
  checks: DemoCheckSeed[];
  perf: DemoPerfSeed[];
  incidents: DemoIncidentSeed[];
}

interface DemoConfig {
  name: string;
  url: string;
  slug: string;
  intervalMin: number;
  timeoutMs: number;
  seed: number;
  baseMs: number;
  createdDaysAgo: number;
  failureKind: "timeout" | "http";
  failureStatus: number;
  failureSummary: string;
  incident: { startsDaysAgo: number; extraHoursAgo: number; durationMin: number; active?: boolean };
  perf?: {
    score: number;
    lcpMs: number;
    cls: number;
    inpMs: number;
    tbtMs: number;
    ttfbMs: number;
  };
}

const DEMO_CONFIGS: DemoConfig[] = [
  {
    name: "Демо-магазин",
    url: "https://demo-shop.example/",
    slug: "demo-shop",
    intervalMin: 15,
    timeoutMs: 10000,
    seed: 101,
    baseMs: 240,
    createdDaysAgo: 40,
    failureKind: "timeout",
    failureStatus: 0,
    failureSummary: "Превышен таймаут 10000 мс",
    incident: { startsDaysAgo: 12, extraHoursAgo: 2, durationMin: 38 },
    perf: { score: 96, lcpMs: 1900, cls: 0.03, inpMs: 140, tbtMs: 90, ttfbMs: 410 },
  },
  {
    name: "Демо-блог",
    url: "https://demo-blog.example/",
    slug: "demo-blog",
    intervalMin: 30,
    timeoutMs: 10000,
    seed: 202,
    baseMs: 420,
    createdDaysAgo: 20,
    failureKind: "http",
    failureStatus: 502,
    failureSummary: "Сайт ответил HTTP 502",
    incident: { startsDaysAgo: 4, extraHoursAgo: 5, durationMin: 72 },
    perf: { score: 78, lcpMs: 3100, cls: 0.12, inpMs: 240, tbtMs: 380, ttfbMs: 620 },
  },
  {
    name: "Демо-API",
    url: "https://api.demo-service.example/health",
    slug: "demo-api",
    intervalMin: 5,
    timeoutMs: 5000,
    seed: 303,
    baseMs: 180,
    createdDaysAgo: 10,
    failureKind: "http",
    failureStatus: 503,
    failureSummary: "Сайт ответил HTTP 503",
    incident: { startsDaysAgo: 0, extraHoursAgo: 0, durationMin: 35, active: true },
  },
];

function mulberry32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function incidentWindow(config: DemoConfig, now: Date): { start: Date; end: Date | null } {
  if (config.incident.active) {
    return { start: new Date(now.getTime() - config.incident.durationMin * MINUTE), end: null };
  }
  const start = new Date(
    now.getTime() - config.incident.startsDaysAgo * DAY - config.incident.extraHoursAgo * HOUR,
  );
  return { start, end: new Date(start.getTime() + config.incident.durationMin * MINUTE) };
}

function buildMonitor(config: DemoConfig, now: Date): DemoMonitorSeed {
  const random = mulberry32(config.seed);
  const window = incidentWindow(config, now);

  const timestamps = new Set<number>();
  for (let t = now.getTime() - 60 * DAY; t <= now.getTime(); t += 6 * HOUR) {
    timestamps.add(Math.floor(t / MINUTE));
  }
  for (let t = now.getTime() - DAY; t <= now.getTime(); t += config.intervalMin * MINUTE) {
    timestamps.add(Math.floor(t / MINUTE));
  }
  // Внутри окна инцидента проверяем с обычным интервалом, чтобы в истории были видны сбойные проверки.
  const windowEnd = Math.min(window.end ? window.end.getTime() : now.getTime(), now.getTime());
  for (let t = window.start.getTime(); t < windowEnd; t += config.intervalMin * MINUTE) {
    timestamps.add(Math.floor(t / MINUTE));
  }
  const times = [...timestamps].sort((a, b) => a - b);

  const checks: DemoCheckSeed[] = times.map((minute) => {
    const checkedAt = new Date(minute * MINUTE);
    const failed = checkedAt >= window.start && (window.end === null || checkedAt < window.end);
    const wave = Math.sin(checkedAt.getTime() / (HOUR * 3.7) + config.seed) * config.baseMs * 0.12;
    const noise = (random() - 0.5) * config.baseMs * 0.25;
    const responseMs = Math.max(35, Math.round(config.baseMs + wave + noise));

    if (!failed) {
      return { checkedAt, ok: true, statusCode: 200, responseMs, error: null };
    }
    if (config.failureKind === "timeout") {
      return { checkedAt, ok: false, statusCode: null, responseMs: null, error: config.failureSummary };
    }
    return {
      checkedAt,
      ok: false,
      statusCode: config.failureStatus,
      responseMs: Math.round(responseMs * 0.8),
      error: config.failureSummary,
    };
  });

  let consecutiveFailures = 0;
  for (let i = checks.length - 1; i >= 0; i -= 1) {
    const check = checks[i];
    if (!check || check.ok) break;
    consecutiveFailures += 1;
  }

  const last = checks[checks.length - 1];
  const status: MonitorStatus = consecutiveFailures > 0 && config.incident.active ? "down" : "up";

  const incidents: DemoIncidentSeed[] = [
    {
      startedAt: window.start,
      resolvedAt: window.end,
      cause: config.failureKind === "timeout" ? "timeout" : "http_status",
      summary: config.failureSummary,
    },
  ];

  const perf: DemoPerfSeed[] = [];
  if (config.perf) {
    const base = config.perf;
    for (const daysAgo of [28, 24, 20, 16, 12, 8, 4, 0]) {
      perf.push({
        checkedAt: new Date(now.getTime() - daysAgo * DAY),
        performanceScore: clamp(base.score - Math.round(daysAgo / 4), 0, 100),
        lcpMs: base.lcpMs + daysAgo * 12,
        cls: round3(base.cls + daysAgo * 0.002),
        inpMs: base.inpMs + daysAgo * 4,
        tbtMs: base.tbtMs + daysAgo * 8,
        ttfbMs: base.ttfbMs + daysAgo * 2,
      });
    }
  }
  const latestPerf = perf[perf.length - 1];

  return {
    name: config.name,
    url: config.url,
    slug: config.slug,
    intervalMin: config.intervalMin,
    timeoutMs: config.timeoutMs,
    failureThreshold: 2,
    perfEnabled: Boolean(config.perf),
    isActive: true,
    isPublic: true,
    status,
    consecutiveFailures,
    lastCheckedAt: last?.checkedAt ?? now,
    lastResponseMs: last?.responseMs ?? null,
    lastStatusCode: last?.statusCode ?? null,
    lastError: last?.ok ? null : (last?.error ?? null),
    nextCheckAt: new Date(now.getTime() + config.intervalMin * MINUTE),
    lastPerfAt: latestPerf?.checkedAt ?? null,
    perfNextAt: config.perf ? new Date(now.getTime() + DAY) : null,
    createdAt: new Date(now.getTime() - config.createdDaysAgo * DAY),
    checks,
    perf,
    incidents,
  };
}

/**
 * Детерминированный набор демо-данных относительно `now`.
 * Все записи помечаются isDemo и не выдаются за реальные измерения.
 */
export function buildDemoSeed(now: Date = new Date()): DemoMonitorSeed[] {
  return DEMO_CONFIGS.map((config) => buildMonitor(config, now));
}
