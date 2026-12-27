import { config } from "dotenv";

import { closeDb } from "../src/db";
import { runDueChecks } from "../src/lib/scheduler";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

async function main(): Promise<void> {
  const summary = await runDueChecks({ limit: 50, concurrency: 4 });
  console.log(
    `Due checks: processed=${summary.processed} up=${summary.up} failed=${summary.failed} alerts=${summary.results.filter((item) => item.alert).length}`,
  );
  for (const item of summary.results) {
    console.log(
      ` - ${item.name}: ${item.ok ? "UP" : "FAIL"} status=${item.status} code=${item.statusCode ?? "-"} ms=${item.responseMs ?? "-"}${item.error ? ` error="${item.error}"` : ""}`,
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
