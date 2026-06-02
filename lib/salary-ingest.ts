import { Currency, Level, type Prisma } from "@prisma/client";
import slugify from "slugify";

const levelValues = new Set(Object.values(Level));
const currencyValues = new Set(Object.values(Currency));

const companyAliases: Record<string, string> = {
  "google india": "google",
  google: "google",
  "amazon web services": "amazon",
  "amazon com": "amazon",
  "amazon.com": "amazon",
  "facebook meta": "meta",
  "meta platforms": "meta",
  "tata consultancy services": "tcs",
  "tata consultancy": "tcs",
  "tcs ltd": "tcs",
  "infosys bpo": "infosys",
  "wipro technologies": "wipro",
  "flipkart internet": "flipkart",
  "flipkart internet pvt ltd": "flipkart",
};

const companyDisplayNames: Record<string, string> = {
  amazon: "Amazon",
  flipkart: "Flipkart",
  google: "Google",
  infosys: "Infosys",
  meesho: "Meesho",
  meta: "Meta",
  microsoft: "Microsoft",
  nvidia: "NVIDIA",
  razorpay: "Razorpay",
  tcs: "Tata Consultancy Services",
  wipro: "Wipro",
  zepto: "Zepto",
};

type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; response: { error: true; field: string; message: string } };

type IngestSalaryInput = {
  company: string;
  role: string;
  level: Level;
  location: string;
  currency: Currency;
  experience_years: number;
  base_salary: bigint;
  bonus: bigint;
  stock: bigint;
  source: "CONTRIBUTOR" | "SCRAPED" | "AI_INFERRED";
  confidence_score: string;
};

type SalariesQueryInput = {
  company?: string;
  role?: string;
  level?: Level;
  location?: string;
  currency?: Currency;
  sort: "total_comp_desc" | "total_comp_asc" | "date_desc";
  page: number;
  limit: number;
};

function validationError(field: string, message: string) {
  return {
    success: false as const,
    response: {
      error: true as const,
      field,
      message,
    },
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseIntegerField(
  body: Record<string, unknown>,
  field: string,
  { required = true, min }: { required?: boolean; min?: number } = {},
): ValidationResult<number> {
  const value = body[field];

  if (value === undefined || value === null) {
    if (!required) {
      return { success: true, data: 0 };
    }

    return validationError(field, `${field} is required`);
  }

  if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value)) {
    return validationError(field, `${field} must be an integer`);
  }

  if (min !== undefined && value < min) {
    return validationError(field, `${field} must be greater than ${min - 1}`);
  }

  return { success: true, data: value };
}

function parsePositiveInt(value: string | null, fallback: number): number | null {
  if (value === null || value.trim() === "") {
    return fallback;
  }

  if (!/^\d+$/.test(value)) {
    return null;
  }

  return Number(value);
}

export function normalizeCompanyName(company: string): string {
  const cleaned = company
    .toLowerCase()
    .trim()
    .replace(/[^\w\s.]/g, " ")
    .replace(
      /\b(private limited|pvt ltd|pvt|limited|ltd|llc|inc|corp|corporation|co|technologies|technology|india)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.com$/g, "")
    .replace(/\./g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return companyAliases[cleaned] ?? cleaned;
}

export function buildCompanySlug(normalizedCompany: string): string {
  return slugify(normalizedCompany, { lower: true, strict: true, trim: true });
}

export function buildCompanyDisplayName(rawCompany: string, normalizedCompany: string): string {
  const mappedDisplay = companyDisplayNames[normalizedCompany];

  if (mappedDisplay) {
    return mappedDisplay;
  }

  const trimmed = rawCompany.trim().replace(/\s+/g, " ");
  if (!trimmed) {
    return normalizedCompany;
  }

  return trimmed
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function validateIngestSalaryBody(body: unknown): ValidationResult<IngestSalaryInput> {
  if (!isPlainObject(body)) {
    return validationError("body", "Request body must be a JSON object");
  }

  if (typeof body.company !== "string" || body.company.trim() === "") {
    return validationError("company", "company is required");
  }

  if (typeof body.role !== "string" || body.role.trim() === "") {
    return validationError("role", "role is required");
  }

  if (typeof body.level !== "string" || !levelValues.has(body.level as Level)) {
    return validationError(
      "level",
      `Level must be one of: ${Object.values(Level).join(", ")}`,
    );
  }

  if (typeof body.location !== "string" || body.location.trim() === "") {
    return validationError("location", "location is required");
  }

  if (typeof body.currency !== "string" || !currencyValues.has(body.currency as Currency)) {
    return validationError(
      "currency",
      `currency must be one of: ${Object.values(Currency).join(", ")}`,
    );
  }

  const experienceYears = parseIntegerField(body, "experience_years", { min: 1 });
  if (!experienceYears.success) {
    return experienceYears;
  }

  if (experienceYears.data >= 51) {
    return validationError("experience_years", "experience_years must be between 1 and 50");
  }

  const baseSalary = parseIntegerField(body, "base_salary", { min: 1 });
  if (!baseSalary.success) {
    return baseSalary;
  }

  const bonus = parseIntegerField(body, "bonus", { required: false, min: 0 });
  if (!bonus.success) {
    return bonus;
  }

  const stock = parseIntegerField(body, "stock", { required: false, min: 0 });
  if (!stock.success) {
    return stock;
  }

  if (
    typeof body.source !== "string" ||
    !["CONTRIBUTOR", "SCRAPED", "AI_INFERRED"].includes(body.source)
  ) {
    return validationError(
      "source",
      "source must be one of: CONTRIBUTOR, SCRAPED, AI_INFERRED",
    );
  }

  if (typeof body.confidence_score !== "number" || !Number.isFinite(body.confidence_score)) {
    return validationError("confidence_score", "confidence_score must be a number");
  }

  if (body.confidence_score < 0 || body.confidence_score > 1) {
    return validationError(
      "confidence_score",
      "confidence_score must be between 0.0 and 1.0",
    );
  }

  return {
    success: true,
    data: {
      company: body.company.trim().replace(/\s+/g, " "),
      role: body.role.trim().replace(/\s+/g, " "),
      level: body.level as Level,
      location: body.location.trim().replace(/\s+/g, " "),
      currency: body.currency as Currency,
      experience_years: experienceYears.data,
      base_salary: BigInt(baseSalary.data),
      bonus: BigInt(bonus.data),
      stock: BigInt(stock.data),
      source: body.source as "CONTRIBUTOR" | "SCRAPED" | "AI_INFERRED",
      confidence_score: body.confidence_score.toFixed(3),
    },
  };
}

export function validateSalariesQuery(searchParams: URLSearchParams): ValidationResult<SalariesQueryInput> {
  const company = searchParams.get("company")?.trim() || undefined;
  const role = searchParams.get("role")?.trim() || undefined;
  const location = searchParams.get("location")?.trim() || undefined;

  const level = searchParams.get("level");
  if (level && !levelValues.has(level as Level)) {
    return validationError("level", `level must be one of: ${Object.values(Level).join(", ")}`);
  }

  const currency = searchParams.get("currency");
  if (currency && !currencyValues.has(currency as Currency)) {
    return validationError(
      "currency",
      `currency must be one of: ${Object.values(Currency).join(", ")}`,
    );
  }

  const sort = (searchParams.get("sort") ?? "total_comp_desc") as SalariesQueryInput["sort"];
  if (!["total_comp_desc", "total_comp_asc", "date_desc"].includes(sort)) {
    return validationError(
      "sort",
      "sort must be one of: total_comp_desc, total_comp_asc, date_desc",
    );
  }

  const page = parsePositiveInt(searchParams.get("page"), 1);
  if (page === null || page < 1) {
    return validationError("page", "page must be a positive integer");
  }

  const rawLimit = parsePositiveInt(searchParams.get("limit"), 25);
  if (rawLimit === null || rawLimit < 1) {
    return validationError("limit", "limit must be a positive integer");
  }

  return {
    success: true,
    data: {
      company,
      role,
      level: (level as Level | null) ?? undefined,
      location,
      currency: (currency as Currency | null) ?? undefined,
      sort,
      page,
      limit: Math.min(rawLimit, 100),
    },
  };
}

export function buildSalariesWhereClause(query: SalariesQueryInput): Prisma.SalaryWhereInput {
  const where: Prisma.SalaryWhereInput = {};

  if (query.company) {
    where.company = {
      normalizedName: {
        contains: normalizeCompanyName(query.company),
        mode: "insensitive",
      },
    };
  }

  if (query.role) {
    where.role = {
      contains: query.role,
      mode: "insensitive",
    };
  }

  if (query.level) {
    where.level = query.level;
  }

  if (query.location) {
    where.location = {
      contains: query.location,
      mode: "insensitive",
    };
  }

  if (query.currency) {
    where.currency = query.currency;
  }

  return where;
}

export function buildSalariesOrderBy(
  sort: SalariesQueryInput["sort"],
): Prisma.SalaryOrderByWithRelationInput[] {
  if (sort === "total_comp_asc") {
    return [{ totalCompensation: "asc" }, { submittedAt: "desc" }];
  }

  if (sort === "date_desc") {
    return [{ submittedAt: "desc" }, { totalCompensation: "desc" }];
  }

  return [{ totalCompensation: "desc" }, { submittedAt: "desc" }];
}

export function serializeSalaryRecord(
  salary: Prisma.SalaryGetPayload<{ include: { company: true } }>,
) {
  return {
    id: salary.id,
    company_id: salary.companyId,
    company: salary.company.name,
    company_slug: salary.company.slug,
    company_normalized_name: salary.company.normalizedName,
    role: salary.role,
    level: salary.level,
    location: salary.location,
    currency: salary.currency,
    experience_years: salary.experienceYears,
    base_salary: Number(salary.baseSalary),
    bonus: Number(salary.bonus),
    stock: Number(salary.stock),
    total_compensation: Number(salary.totalCompensation),
    source: salary.source,
    confidence_score: Number(salary.confidenceScore),
    is_verified: salary.isVerified,
    submitted_at: salary.submittedAt.toISOString(),
  };
}
