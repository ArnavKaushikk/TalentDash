import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set.");
}

type PrismaGlobal = typeof globalThis & {
  talentDashPool?: Pool;
  talentDashPrisma?: PrismaClient;
};

const globalForPrisma = globalThis as PrismaGlobal;

const pool =
  globalForPrisma.talentDashPool ??
  new Pool({
    connectionString,
  });

const prisma =
  globalForPrisma.talentDashPrisma ??
  new PrismaClient({
    adapter: new PrismaPg(pool),
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.talentDashPool = pool;
  globalForPrisma.talentDashPrisma = prisma;
}

export { pool, prisma };
