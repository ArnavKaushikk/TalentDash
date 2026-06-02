import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Currency, Level, PrismaClient, Source } from "@prisma/client";
import { Pool } from "pg";
import slugify from "slugify";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set.");
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const companyCatalog: Record<
  string,
  { display: string; industry: string; headquarters: string; variants: string[] }
> = {
  google: {
    display: "Google India",
    industry: "Technology",
    headquarters: "Mountain View",
    variants: ["Google India", "GOOGLE", "google"],
  },
  amazon: {
    display: "Amazon",
    industry: "E-commerce",
    headquarters: "Seattle",
    variants: ["Amazon", "amazon.com", "Amazon Web Services"],
  },
  meta: {
    display: "Meta",
    industry: "Technology",
    headquarters: "Menlo Park",
    variants: ["Meta", "Facebook Meta"],
  },
  microsoft: {
    display: "Microsoft",
    industry: "Technology",
    headquarters: "Redmond",
    variants: ["Microsoft"],
  },
  flipkart: {
    display: "Flipkart",
    industry: "E-commerce",
    headquarters: "Bengaluru",
    variants: ["Flipkart", "Flipkart Internet Pvt Ltd"],
  },
  meesho: {
    display: "Meesho",
    industry: "E-commerce",
    headquarters: "Bengaluru",
    variants: ["Meesho"],
  },
  nvidia: {
    display: "NVIDIA",
    industry: "Semiconductors",
    headquarters: "Santa Clara",
    variants: ["NVIDIA", "Nvidia Corporation"],
  },
  tcs: {
    display: "Tata Consultancy Services",
    industry: "IT Services",
    headquarters: "Mumbai",
    variants: ["Tata Consultancy Services", "TCS Ltd.", "Tata Consultancy"],
  },
  infosys: {
    display: "Infosys",
    industry: "IT Services",
    headquarters: "Bengaluru",
    variants: ["Infosys", "Infosys BPO"],
  },
  wipro: {
    display: "Wipro",
    industry: "IT Services",
    headquarters: "Bengaluru",
    variants: ["Wipro", "Wipro Technologies"],
  },
  razorpay: {
    display: "Razorpay",
    industry: "FinTech",
    headquarters: "Bengaluru",
    variants: ["Razorpay"],
  },
  zepto: {
    display: "Zepto",
    industry: "Quick Commerce",
    headquarters: "Mumbai",
    variants: ["Zepto"],
  },
};

const aliasMap: Record<string, string> = {
  "google india": "google",
  google: "google",
  "amazon web services": "amazon",
  "facebook meta": "meta",
  "amazon com": "amazon",
  "tata consultancy services": "tcs",
  "tata consultancy": "tcs",
  "tcs ltd": "tcs",
  "infosys bpo": "infosys",
  "wipro technologies": "wipro",
  "flipkart internet": "flipkart",
  "flipkart internet pvt ltd": "flipkart",
};

const roles = [
  "Software Engineer",
  "Product Manager",
  "Data Analyst",
  "ML Engineer",
  "Backend Engineer",
  "Frontend Engineer",
];

const locations = [
  "Bengaluru",
  "Mumbai",
  "Hyderabad",
  "Pune",
  "Delhi",
  "San Francisco",
  "London",
];

const levelCycle: Level[] = [
  Level.L3,
  Level.SDE_I,
  Level.L4,
  Level.SDE_II,
  Level.L5,
  Level.SDE_III,
  Level.L6,
  Level.IC4,
  Level.IC5,
  Level.STAFF,
  Level.PRINCIPAL,
];

const levelExperience: Record<Level, number> = {
  [Level.L3]: 1,
  [Level.SDE_I]: 2,
  [Level.L4]: 3,
  [Level.SDE_II]: 4,
  [Level.L5]: 6,
  [Level.SDE_III]: 7,
  [Level.L6]: 9,
  [Level.IC4]: 10,
  [Level.IC5]: 12,
  [Level.STAFF]: 13,
  [Level.PRINCIPAL]: 16,
};

const baseInrPaise: Record<Level, bigint> = {
  [Level.L3]: 180_00_000n,
  [Level.SDE_I]: 220_00_000n,
  [Level.L4]: 300_00_000n,
  [Level.SDE_II]: 360_00_000n,
  [Level.L5]: 450_00_000n,
  [Level.SDE_III]: 520_00_000n,
  [Level.L6]: 600_00_000n,
  [Level.IC4]: 700_00_000n,
  [Level.IC5]: 820_00_000n,
  [Level.STAFF]: 900_00_000n,
  [Level.PRINCIPAL]: 1_150_00_000n,
};

const baseUsdCents: Record<Level, bigint> = {
  [Level.L3]: 120_00_00n,
  [Level.SDE_I]: 140_00_00n,
  [Level.L4]: 165_00_00n,
  [Level.SDE_II]: 185_00_00n,
  [Level.L5]: 220_00_00n,
  [Level.SDE_III]: 250_00_00n,
  [Level.L6]: 280_00_00n,
  [Level.IC4]: 320_00_00n,
  [Level.IC5]: 360_00_00n,
  [Level.STAFF]: 420_00_00n,
  [Level.PRINCIPAL]: 520_00_00n,
};

const baseGbpPence: Record<Level, bigint> = {
  [Level.L3]: 70_00_00n,
  [Level.SDE_I]: 82_00_00n,
  [Level.L4]: 95_00_00n,
  [Level.SDE_II]: 110_00_00n,
  [Level.L5]: 130_00_00n,
  [Level.SDE_III]: 150_00_00n,
  [Level.L6]: 175_00_00n,
  [Level.IC4]: 200_00_00n,
  [Level.IC5]: 230_00_00n,
  [Level.STAFF]: 260_00_00n,
  [Level.PRINCIPAL]: 320_00_00n,
};

const companyMultiplier: Record<string, number> = {
  google: 1.18,
  amazon: 1.12,
  meta: 1.2,
  microsoft: 1.08,
  flipkart: 0.95,
  meesho: 0.92,
  nvidia: 1.15,
  tcs: 0.55,
  infosys: 0.52,
  wipro: 0.5,
  razorpay: 1.0,
  zepto: 0.98,
};

function normalizeCompanyName(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b(private limited|pvt ltd|pvt|limited|ltd|llc|inc|corp|corporation|co|technologies|technology|india|com)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (aliasMap[cleaned]) {
    return aliasMap[cleaned];
  }

  return cleaned;
}

function companySlug(normalizedName: string): string {
  return slugify(normalizedName, { lower: true, strict: true, trim: true });
}

function scoreForSource(source: Source): string {
  if (source === Source.CONTRIBUTOR) return "0.940";
  if (source === Source.SCRAPED) return "0.660";
  return "0.740";
}

function scale(base: bigint, factor: number): bigint {
  return BigInt(Math.round(Number(base) * factor));
}

function pickBase(level: Level, currency: Currency): bigint {
  if (currency === Currency.USD) return baseUsdCents[level];
  if (currency === Currency.GBP) return baseGbpPence[level];
  return baseInrPaise[level];
}

function pickCurrency(location: string): Currency {
  if (location === "San Francisco") return Currency.USD;
  if (location === "London") return Currency.GBP;
  return Currency.INR;
}

async function main() {
  await prisma.salary.deleteMany();
  await prisma.company.deleteMany();

  const records: Array<{
    companyRaw: string;
    role: string;
    level: Level;
    location: string;
    currency: Currency;
    experienceYears: number;
    baseSalary: bigint;
    bonus: bigint;
    stock: bigint;
    source: Source;
    confidenceScore: string;
    isVerified: boolean;
    submittedAt: Date;
  }> = [];

  const canonicalCompanies = Object.keys(companyCatalog);
  for (let companyIdx = 0; companyIdx < canonicalCompanies.length; companyIdx++) {
    const canonical = canonicalCompanies[companyIdx];
    const companyMeta = companyCatalog[canonical];

    for (let i = 0; i < 6; i++) {
      const level = levelCycle[(companyIdx + i) % levelCycle.length];
      const location = locations[(companyIdx * 2 + i) % locations.length];
      const currency = pickCurrency(location);
      const source = [Source.CONTRIBUTOR, Source.SCRAPED, Source.AI_INFERRED][
        (companyIdx + i) % 3
      ];

      const rawVariant =
        companyMeta.variants[(companyIdx + i) % companyMeta.variants.length] ??
        companyMeta.display;

      const base = scale(
        pickBase(level, currency),
        companyMultiplier[canonical] ?? 1,
      );
      const bonus = scale(base, 0.12 + (i % 3) * 0.03);
      const stock = scale(base, 0.18 + (i % 2) * 0.05);

      records.push({
        companyRaw: rawVariant,
        role: roles[(companyIdx + i) % roles.length],
        level,
        location,
        currency,
        experienceYears: levelExperience[level],
        baseSalary: base,
        bonus,
        stock,
        source,
        confidenceScore: scoreForSource(source),
        isVerified: (companyIdx + i) % 4 === 0,
        submittedAt: new Date(Date.now() - (companyIdx * 6 + i) * 86_400_000),
      });
    }
  }

  // Required edge cases
  records.push({
    companyRaw: "GOOGLE",
    role: "Software Engineer",
    level: Level.L4,
    location: "Bengaluru",
    currency: Currency.INR,
    experienceYears: 4,
    baseSalary: 420_00_000n,
    bonus: 0n,
    stock: 95_00_000n,
    source: Source.CONTRIBUTOR,
    confidenceScore: "0.970",
    isVerified: true,
    submittedAt: new Date(),
  });

  records.push({
    companyRaw: "google",
    role: "Backend Engineer",
    level: Level.SDE_II,
    location: "Hyderabad",
    currency: Currency.INR,
    experienceYears: 5,
    baseSalary: 360_00_000n,
    bonus: 65_00_000n,
    stock: 0n,
    source: Source.CONTRIBUTOR,
    confidenceScore: "0.950",
    isVerified: true,
    submittedAt: new Date(Date.now() - 2 * 86_400_000),
  });

  records.push({
    companyRaw: "NVIDIA",
    role: "ML Engineer",
    level: Level.STAFF,
    location: "San Francisco",
    currency: Currency.USD,
    experienceYears: 13,
    baseSalary: 460_00_00n,
    bonus: 75_00_00n,
    stock: 420_00_00n,
    source: Source.CONTRIBUTOR,
    confidenceScore: "0.980",
    isVerified: true,
    submittedAt: new Date(Date.now() - 3 * 86_400_000),
  });

  records.push({
    companyRaw: "TCS Ltd.",
    role: "Principal Engineer",
    level: Level.PRINCIPAL,
    location: "Mumbai",
    currency: Currency.INR,
    experienceYears: 17,
    baseSalary: 180_00_000n,
    bonus: 20_00_000n,
    stock: 8_00_000n,
    source: Source.SCRAPED,
    confidenceScore: "0.680",
    isVerified: false,
    submittedAt: new Date(Date.now() - 7 * 86_400_000),
  });

  for (const record of records) {
    const normalizedName = normalizeCompanyName(record.companyRaw);
    const catalog = companyCatalog[normalizedName];
    const displayName = catalog?.display ?? record.companyRaw.trim();

    const company = await prisma.company.upsert({
      where: { normalizedName },
      update: {
        name: displayName,
        slug: companySlug(normalizedName),
        industry: catalog?.industry ?? "unknown",
        headquarters: catalog?.headquarters ?? "unknown",
      },
      create: {
        name: displayName,
        slug: companySlug(normalizedName),
        normalizedName,
        industry: catalog?.industry ?? "unknown",
        headquarters: catalog?.headquarters ?? "unknown",
      },
    });

    const totalCompensation =
      record.baseSalary + (record.bonus ?? 0n) + (record.stock ?? 0n);

    await prisma.salary.create({
      data: {
        companyId: company.id,
        role: record.role,
        level: record.level,
        location: record.location,
        currency: record.currency,
        experienceYears: record.experienceYears,
        baseSalary: record.baseSalary,
        bonus: record.bonus,
        stock: record.stock,
        totalCompensation,
        source: record.source,
        confidenceScore: record.confidenceScore,
        isVerified: record.isVerified,
        submittedAt: record.submittedAt,
      },
    });
  }

  const companyCount = await prisma.company.count();
  const salaryCount = await prisma.salary.count();
  console.log(`Seed complete: ${companyCount} companies, ${salaryCount} salary records.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

