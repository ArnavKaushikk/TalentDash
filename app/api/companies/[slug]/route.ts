import { NextResponse } from "next/server";

import { getCompanyBySlug } from "@/lib/services/company.service";
import { calculateMedian } from "@/lib/utils/median";
import { getLevelDistribution } from "@/lib/utils/level-distribution";

export async function GET(
  request: Request,
  context: {
    params: Promise<{
      slug: string;
    }>;
  }
) {
  const { slug } = await context.params;

  const company = await getCompanyBySlug(slug);

  if (!company) {
    return NextResponse.json(
      {
        error: true,
        message: "Company not found",
      },
      {
        status: 404,
      }
    );
  }

  const salaryValues = company.salaries.map(
    salary => Number(salary.totalCompensation)
  );

  const medianTotalCompensation =
    calculateMedian(salaryValues);

  const levelDistribution =
    getLevelDistribution(
      company.salaries.map(s => s.level)
    );

  return NextResponse.json(
  JSON.parse(
    JSON.stringify(
      {
        company: {
          id: company.id,
          name: company.name,
          slug: company.slug,
          industry: company.industry,
          headquarters: company.headquarters,
          foundedYear: company.foundedYear,
          headcountRange: company.headcountRange,
        },
        median_total_compensation:
          medianTotalCompensation,
        level_distribution:
          levelDistribution,
        salaries: company.salaries,
      },
      (_, value) =>
        typeof value === "bigint"
          ? value.toString()
          : value
    )
  )
);
}