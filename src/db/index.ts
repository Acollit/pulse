import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

type Database = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  __pulseSql?: ReturnType<typeof postgres>;
  __pulseDb?: Database;
};

function connectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured");
  }
  return url;
}

/**
 * Lazy singleton: importing this module never requires a database connection,
 * which keeps `next build` and unit tests working without a running Postgres.
 */
export function getDb(): Database {
  if (!globalForDb.__pulseDb) {
    const sql = postgres(connectionString(), {
      max: process.env.NODE_ENV === "production" ? 5 : 10,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
    });
    globalForDb.__pulseSql = sql;
    globalForDb.__pulseDb = drizzle(sql, { schema });
  }
  return globalForDb.__pulseDb;
}

export function getSql(): ReturnType<typeof postgres> {
  getDb();
  return globalForDb.__pulseSql as ReturnType<typeof postgres>;
}

export async function closeDb(): Promise<void> {
  if (globalForDb.__pulseSql) {
    await globalForDb.__pulseSql.end({ timeout: 5 });
    globalForDb.__pulseSql = undefined;
    globalForDb.__pulseDb = undefined;
  }
}
