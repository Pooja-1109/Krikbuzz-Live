import bcrypt from "bcrypt";
import { env } from "../config/env.js";
import { disconnectPrisma, getPrismaClient } from "../db/prisma.js";
import { createPrismaRepos } from "../repositories/index.js";

async function run() {
  if (!env.DATABASE_URL) {
    console.error("Cannot seed admin: DATABASE_URL is not configured in .env");
    process.exit(1);
  }
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    console.error(
      "Cannot seed admin: ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env"
    );
    process.exit(1);
  }
  if (env.ADMIN_PASSWORD.length < 8) {
    console.error("ADMIN_PASSWORD must be at least 8 characters long.");
    process.exit(1);
  }

  const email = env.ADMIN_EMAIL.trim().toLowerCase();
  const repos = createPrismaRepos(getPrismaClient());

  const existing = await repos.users.findByEmail(email);
  if (existing) {
    console.log(`Admin account already exists for ${email} (role: ${existing.role}).`);
    return;
  }

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
  const created = await repos.users.create({
    email,
    name: "Admin",
    passwordHash,
    role: "admin",
  });
  console.log(`Seeded admin account: ${created.email} (id: ${created.id})`);
}

run()
  .catch((err) => {
    console.error("Failed to seed admin account:", err);
    process.exitCode = 1;
  })
  .finally(() => disconnectPrisma());
