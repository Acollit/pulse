import { config } from "dotenv";
import { hash } from "bcryptjs";

import { closeDb, getDb } from "../src/db";
import { users } from "../src/db/schema";
import { applyDemoState } from "../src/lib/demo-data";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

const BCRYPT_ROUNDS = 10;

async function main(): Promise<void> {
  const demoEmail = (process.env.SEED_DEMO_EMAIL ?? "demo@pulse.local").trim().toLowerCase();
  const demoPassword = process.env.SEED_DEMO_PASSWORD ?? "demo12345";
  if (demoPassword.length < 8) {
    throw new Error("SEED_DEMO_PASSWORD must be at least 8 characters long");
  }

  const db = getDb();
  const passwordHash = await hash(demoPassword, BCRYPT_ROUNDS);
  const [demo] = await db
    .insert(users)
    .values({
      name: "Демо-пользователь",
      email: demoEmail,
      passwordHash,
      isDemo: true,
      alertsEnabled: false,
    })
    .onConflictDoUpdate({
      target: users.email,
      set: { passwordHash, isDemo: true, alertsEnabled: false },
    })
    .returning({ id: users.id });
  if (!demo) throw new Error("Failed to upsert demo user");

  await applyDemoState(db, demo.id, new Date());
  console.log(`Demo account ready: ${demoEmail} (3 demo monitors with history, incidents and CWV samples)`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
