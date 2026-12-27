import { config } from "dotenv";

import { closeDb } from "../src/db";
import { runDuePerfChecks } from "../src/lib/scheduler";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

async function main(): Promise<void> {
  const summary = await runDuePerfChecks({ limit: 2 });
  if (summary.skipped === "not_configured") {
    console.log("Due performance checks skipped: PAGESPEED_API_KEY is not configured");
    return;
  }
  console.log(
    `Due performance checks: processed=${summary.processed} succeeded=${summary.succeeded} failed=${summary.failed}`,
  );
  for (const item of summary.results) {
    console.log(
      ` - ${item.name}: ${item.ok ? `OK score=${item.score ?? "-"}` : `FAIL error="${item.error ?? "unknown"}"`}`,
    );
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
