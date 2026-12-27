import { NextResponse } from "next/server";

import { getSql } from "@/db";
import { telegramConfig } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function GET() {
  const telegram = telegramConfig();
  const capabilities = {
    pagespeed: Boolean((process.env.PAGESPEED_API_KEY ?? "").trim()),
    telegram: telegram.configured,
    cron: Boolean((process.env.CRON_SECRET ?? "").trim()),
  };
  try {
    await getSql()`select 1`;
    return NextResponse.json(
      {
        status: "ok",
        service: "pulse-monitor",
        database: "up",
        capabilities,
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Health check failed", error);
    return NextResponse.json(
      {
        status: "degraded",
        service: "pulse-monitor",
        database: "down",
        capabilities,
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
