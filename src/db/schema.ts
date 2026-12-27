import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const monitorStatusEnum = pgEnum("monitor_status", ["pending", "up", "degraded", "down"]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    isDemo: boolean("is_demo").notNull().default(false),
    telegramChatId: text("telegram_chat_id"),
    telegramLinkCode: text("telegram_link_code"),
    telegramLinkExpiresAt: timestamp("telegram_link_expires_at", { withTimezone: true }),
    alertsEnabled: boolean("alerts_enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("users_email_unique").on(table.email),
    uniqueIndex("users_telegram_chat_unique")
      .on(table.telegramChatId)
      .where(sql`${table.telegramChatId} is not null`),
    uniqueIndex("users_telegram_code_unique")
      .on(table.telegramLinkCode)
      .where(sql`${table.telegramLinkCode} is not null`),
  ],
);

export const monitors = pgTable(
  "monitors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    url: text("url").notNull(),
    slug: text("slug").notNull(),
    intervalMin: integer("interval_min").notNull().default(15),
    timeoutMs: integer("timeout_ms").notNull().default(10000),
    failureThreshold: integer("failure_threshold").notNull().default(2),
    keyword: text("keyword"),
    isActive: boolean("is_active").notNull().default(true),
    isPublic: boolean("is_public").notNull().default(false),
    isDemo: boolean("is_demo").notNull().default(false),
    status: monitorStatusEnum("status").notNull().default("pending"),
    consecutiveFailures: integer("consecutive_failures").notNull().default(0),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
    lastResponseMs: integer("last_response_ms"),
    lastStatusCode: integer("last_status_code"),
    lastError: text("last_error"),
    nextCheckAt: timestamp("next_check_at", { withTimezone: true }).notNull().defaultNow(),
    perfEnabled: boolean("perf_enabled").notNull().default(true),
    lastPerfAt: timestamp("last_perf_at", { withTimezone: true }),
    perfNextAt: timestamp("perf_next_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("monitors_slug_unique").on(table.slug),
    uniqueIndex("monitors_user_url_unique").on(table.userId, table.url),
    index("monitors_user_idx").on(table.userId),
    index("monitors_due_idx").on(table.nextCheckAt),
  ],
);

export const checks = pgTable(
  "checks",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    monitorId: uuid("monitor_id")
      .notNull()
      .references(() => monitors.id, { onDelete: "cascade" }),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
    ok: boolean("ok").notNull(),
    statusCode: integer("status_code"),
    responseMs: integer("response_ms"),
    error: text("error"),
    source: text("source").notNull().default("cron"),
    isDemo: boolean("is_demo").notNull().default(false),
  },
  (table) => [index("checks_monitor_checked_idx").on(table.monitorId, table.checkedAt)],
);

export const perfChecks = pgTable(
  "perf_checks",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    monitorId: uuid("monitor_id")
      .notNull()
      .references(() => monitors.id, { onDelete: "cascade" }),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
    strategy: text("strategy").notNull().default("mobile"),
    performanceScore: integer("performance_score").notNull(),
    lcpMs: integer("lcp_ms").notNull(),
    cls: doublePrecision("cls").notNull(),
    inpMs: integer("inp_ms"),
    tbtMs: integer("tbt_ms").notNull(),
    ttfbMs: integer("ttfb_ms").notNull(),
    source: text("source").notNull().default("psi"),
    isDemo: boolean("is_demo").notNull().default(false),
  },
  (table) => [index("perf_checks_monitor_checked_idx").on(table.monitorId, table.checkedAt)],
);

export const incidents = pgTable(
  "incidents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    monitorId: uuid("monitor_id")
      .notNull()
      .references(() => monitors.id, { onDelete: "cascade" }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    cause: text("cause").notNull(),
    summary: text("summary").notNull(),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("incidents_monitor_started_idx").on(table.monitorId, table.startedAt),
    uniqueIndex("incidents_one_active_idx")
      .on(table.monitorId)
      .where(sql`${table.resolvedAt} is null`),
  ],
);

export const alertDeliveries = pgTable(
  "alert_deliveries",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    monitorId: uuid("monitor_id").references(() => monitors.id, { onDelete: "set null" }),
    event: text("event").notNull(),
    status: text("status").notNull(),
    detail: text("detail"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("alert_deliveries_user_created_idx").on(table.userId, table.createdAt)],
);

export type UserRole = "user";
export type MonitorStatus = (typeof monitorStatusEnum.enumValues)[number];
export type UserRow = typeof users.$inferSelect;
export type MonitorRow = typeof monitors.$inferSelect;
export type CheckRow = typeof checks.$inferSelect;
export type PerfCheckRow = typeof perfChecks.$inferSelect;
export type IncidentRow = typeof incidents.$inferSelect;
export type AlertDeliveryRow = typeof alertDeliveries.$inferSelect;
