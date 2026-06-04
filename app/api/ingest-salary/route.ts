import { NextResponse } from "next/server";

import {
  buildCompanyDisplayName,
  buildCompanySlug,
  normalizeCompanyName,
  serializeSalaryRecord,
  validateIngestSalaryBody,
} from "@/lib/salary-ingest";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods":
        "POST, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type",
    },
  });
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: true,
        field: "body",
        message: "Request body must be valid JSON",
      },
      { status: 400 },
    );
  }

  const parsed = validateIngestSalaryBody(body);
  if (!parsed.success) {
    return NextResponse.json(parsed.response, { status: 400 });
  }

  const payload = parsed.data;
  const normalizedCompany = normalizeCompanyName(payload.company);

  if (!normalizedCompany) {
    return NextResponse.json(
      {
        error: true,
        field: "company",
        message: "company could not be normalized",
      },
      { status: 400 },
    );
  }

  const company = await prisma.company.upsert({
    where: {
      normalizedName: normalizedCompany,
    },
    update: {
      name: buildCompanyDisplayName(payload.company, normalizedCompany),
      slug: buildCompanySlug(normalizedCompany),
    },
    create: {
      name: buildCompanyDisplayName(payload.company, normalizedCompany),
      slug: buildCompanySlug(normalizedCompany),
      normalizedName: normalizedCompany,
    },
  });

  const minBaseSalary = (payload.base_salary * 90n) / 100n;
  const maxBaseSalary = (payload.base_salary * 110n) / 100n;
  const duplicateCutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);

  const duplicate = await prisma.salary.findFirst({
    where: {
      companyId: company.id,
      role: payload.role,
      level: payload.level,
      location: payload.location,
      submittedAt: {
        gte: duplicateCutoff,
      },
      baseSalary: {
        gte: minBaseSalary,
        lte: maxBaseSalary,
      },
    },
  });

  if (duplicate) {
    return NextResponse.json(
      {
        error: true,
        message:
          "A similar salary record already exists for this company, role, level, and location within the last 48 hours.",
      },
      { status: 409 },
    );
  }

  const totalCompensation = payload.base_salary + payload.bonus + payload.stock;

  const created = await prisma.salary.create({
    data: {
      companyId: company.id,
      role: payload.role,
      level: payload.level,
      location: payload.location,
      currency: payload.currency,
      experienceYears: payload.experience_years,
      baseSalary: payload.base_salary,
      bonus: payload.bonus,
      stock: payload.stock,
      totalCompensation,
      source: payload.source,
      confidenceScore: payload.confidence_score,
      isVerified: false,
    },
    include: {
      company: true,
    },
  });

  return NextResponse.json(serializeSalaryRecord(created), { status: 201 });
}
