import crypto from "node:crypto";
import bcrypt from "bcrypt";
import "../src/config/env.js";
import { disconnectPrisma, getPrismaClient } from "../src/db/prisma.js";

/**
 * Idempotent seed for clearly labeled Demo Fan accounts + scored demo predictions
 * so the Live Demo Leaderboard showcases a rich 12-fan podium & table.
 *
 * Safe to run repeatedly: never duplicates accounts or predictions.
 * All accounts use the @demo.krikbuzz.local domain and "(Demo)" suffix so they
 * are never confused with real registered users.
 */
const DEMO_FANS = [
  { name: "Aarav Mehta (Demo)", slug: "aarav", scores: [10, 10, 10, 10, 3, 10, 10, 3] },
  { name: "Priya Nair (Demo)", slug: "priya", scores: [10, 10, 3, 10, 10, 10, 3, 0] },
  { name: "Kabir Verma (Demo)", slug: "kabir", scores: [10, 3, 10, 10, 3, 10, 0, 10] },
  { name: "Ananya Iyer (Demo)", slug: "ananya", scores: [10, 10, 3, 3, 10, 0, 10, 3] },
  { name: "Rohan Joshi (Demo)", slug: "rohan", scores: [3, 10, 10, 10, 0, 3, 10, 0] },
  { name: "Sneha Patel (Demo)", slug: "sneha", scores: [10, 3, 3, 10, 10, 3, 0, 3] },
  { name: "Vikram Rao (Demo)", slug: "vikram", scores: [3, 10, 0, 10, 3, 10, 0, 3] },
  { name: "Meera Kulkarni (Demo)", slug: "meera", scores: [10, 0, 10, 3, 3, 0, 10, 0] },
  { name: "Siddharth Das (Demo)", slug: "siddharth", scores: [3, 3, 10, 0, 3, 10, 3, 0] },
  { name: "Neha Sharma (Demo)", slug: "neha", scores: [0, 10, 3, 3, 0, 10, 0, 3] },
  { name: "Dev Kapoor (Demo)", slug: "dev", scores: [3, 0, 3, 10, 0, 3, 3, 0] },
  { name: "Ishita Roy (Demo)", slug: "ishita", scores: [0, 3, 0, 3, 10, 0, 3, 0] },
];

const BUCKET_BY_PTS = {
  10: "6-10",
  3: "0-5",
  0: "11+",
};

async function run() {
  const prisma = getPrismaClient();

  await prisma.match.upsert({
    where: { id: "demo" },
    create: {
      id: "demo",
      teamA: "India",
      teamB: "Australia",
      oversLimit: 20,
      cycle: 1,
      status: "live",
      lastSeq: 0,
    },
    update: {},
  });

  const baseTime = Date.now() - 3600_000;
  let createdUsers = 0;
  let createdPredictions = 0;

  for (let uIdx = 0; uIdx < DEMO_FANS.length; uIdx += 1) {
    const fan = DEMO_FANS[uIdx];
    const email = `${fan.slug}@demo.krikbuzz.local`;

    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      const randomPassword = crypto.randomBytes(24).toString("hex");
      const passwordHash = await bcrypt.hash(randomPassword, 10);
      user = await prisma.user.create({
        data: {
          email,
          name: fan.name,
          passwordHash,
          role: "fan",
        },
      });
      createdUsers += 1;
    }

    // Use historical cycle 0 so demo seed predictions never block live cycle overs
    for (let oIdx = 0; oIdx < fan.scores.length; oIdx += 1) {
      const pts = fan.scores[oIdx];
      const existing = await prisma.prediction.findUnique({
        where: {
          userId_matchId_cycle_innings_over: {
            userId: user.id,
            matchId: "demo",
            cycle: 0,
            innings: 1,
            over: oIdx,
          },
        },
      });
      if (!existing) {
        await prisma.prediction.create({
          data: {
            userId: user.id,
            matchId: "demo",
            cycle: 0,
            innings: 1,
            over: oIdx,
            bucket: BUCKET_BY_PTS[pts] || "0-5",
            points: pts,
            scoredAt: new Date(baseTime + (oIdx * 60 + uIdx * 3) * 1000),
          },
        });
        createdPredictions += 1;
      }
    }
  }

  console.log(
    JSON.stringify({
      ok: true,
      createdUsers,
      createdPredictions,
      totalDemoFans: DEMO_FANS.length,
    })
  );
  await disconnectPrisma();
}

run().catch((err) => {
  console.error("Seed demo fans failed:", err?.message || err);
  process.exit(1);
});
