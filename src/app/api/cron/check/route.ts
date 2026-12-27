import { NextResponse } from "next/server";

import { verifyCronRequest } from "@/lib/cron-auth";
import { runDueChecks } from "@/lib/scheduler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(request: Request): Promise<NextResponse> {
  const auth = verifyCronRequest(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  try {
    const summary = await runDueChecks({ limit: 20, concurrency: 4 });
    return NextResponse.json(
      { ok: true, ...summary, at: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Cron check failed", error);
    return NextResponse.json(
      { ok: false, error: "Cron check failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function GET(request: Request): Promise<NextResponse> {
  return handle(request);
}

export async function POST(request: Request): Promise<NextResponse> {
  return handle(request);
}
